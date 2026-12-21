/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DevOpsCenterView,
  EMPTY_STATE_MESSAGE,
  PIPELINE_LOADING_MESSAGE,
  STALE_DATA_NOTE,
} from '../ui/components/DevOpsCenterView';
import { DevOpsCenterParser } from '../DevOpsCenterParser';
import { validateDevOpsCenterViewData } from '../types';
import type { DevOpsCenterViewData } from '../types';
import { loadPipelineSample } from './testUtils';

const LIVE_REGION = '<p class="visually-hidden" aria-live="polite" aria-atomic="true">';
const STAGE = '<li class="devopscenter-stage">';

function render(data: DevOpsCenterViewData): string {
  return renderToStaticMarkup(React.createElement(DevOpsCenterView, { data }));
}

function count(html: string, fragment: string): number {
  return html.split(fragment).length - 1;
}

function bare(viewState: DevOpsCenterViewData['viewState']): DevOpsCenterViewData {
  return {
    schemaVersion: 1,
    viewState,
    fetchedAt: '2026-11-13T10:00:00.000Z',
    view: 'pipeline',
    projects: [],
    pipelines: [],
    stages: [],
    environments: [],
    workItems: [],
  };
}

describe('pipeline payloads', () => {
  it('parse with their details, copied', async () => {
    const raw = loadPipelineSample();
    const data = await new DevOpsCenterParser().parseContent(raw);

    expect(data.view).toBe('pipeline');
    expect(data.pipelineView).toEqual(raw.pipelineView);
    expect(data.pipelineView).not.toBe(raw.pipelineView);
    expect(data.pipelineView?.latestPromotions[0].workItemIds).not.toBe(
      raw.pipelineView?.latestPromotions[0].workItemIds
    );
    expect(validateDevOpsCenterViewData(raw).warnings).toEqual([]);
  });

  it('keep null repository and tests', async () => {
    const raw = loadPipelineSample();
    raw.pipelineView = { ...raw.pipelineView!, repository: null, stageTests: null };

    const data = await new DevOpsCenterParser().parseContent(raw);

    expect(data.pipelineView?.repository).toBeNull();
    expect(data.pipelineView?.stageTests).toBeNull();
  });

  it.each<[string, (raw: Record<string, unknown>) => void]>([
    ['an unknown view', (raw) => (raw.view = 'kanban')],
    ['a ready pipeline view without details', (raw) => delete raw.pipelineView],
    ['details that are not an object', (raw) => (raw.pipelineView = [])],
    [
      'a negative development environment count',
      (raw) => ((raw.pipelineView as Record<string, unknown>).developmentEnvironmentCount = -1),
    ],
    [
      'a repository that is not an object',
      (raw) => ((raw.pipelineView as Record<string, unknown>).repository = 'acme/portal'),
    ],
    [
      'stage tests with a fractional count',
      (raw) =>
        ((raw.pipelineView as Record<string, unknown>).stageTests = [
          { stageId: '1QV000000000011GAA', testSuiteCount: 1.5, lastExecutionStatus: null },
        ]),
    ],
    [
      'latest promotions that are missing',
      (raw) => delete (raw.pipelineView as Record<string, unknown>).latestPromotions,
    ],
  ])('reject %s', async (_label, change) => {
    const raw = loadPipelineSample() as unknown as Record<string, unknown>;
    change(raw);

    await expect(new DevOpsCenterParser().parseContent(raw)).rejects.toThrow(
      'Invalid DevOps Center payload.'
    );
  });

  it('warn about references to records that were not sent', () => {
    const raw = loadPipelineSample();
    raw.pipelineView = {
      ...raw.pipelineView!,
      pipelineId: 'unknown-pipeline',
      stageTests: [{ stageId: 'unknown-stage', testSuiteCount: 1, lastExecutionStatus: 'Passed' }],
    };

    const result = validateDevOpsCenterViewData(raw);

    expect(result.valid).toBe(true);
    expect(result.warnings.map((warning) => warning.path)).toEqual([
      'pipelineView.pipelineId',
      'pipelineView.stageTests[0].stageId',
    ]);
  });

  it('may leave the details out of a bare loading state', () => {
    expect(validateDevOpsCenterViewData(bare('loading')).valid).toBe(true);
  });
});

describe('DevOpsCenterView with view: pipeline', () => {
  it('renders the header, the summary strip and the tabs', () => {
    const html = render(loadPipelineSample());

    expect(html).toContain('<p class="devopscenter-eyebrow">Pipeline</p>');
    expect(html).toContain(
      '<h1 id="devopscenter-title" class="mv-header-title">Demo Pipeline</h1>'
    );
    expect(html).toContain(
      '<div class="devopscenter-summary-field"><dt>Repository</dt>' +
        '<dd>github.com/satyam-chouksey_sfemu/Demo_Pipeline</dd></div>'
    );
    expect(html).toContain(
      '<div class="devopscenter-summary-field"><dt>Agentforce Vibes Org</dt>' +
        '<dd class="mv-text-secondary">Not Set</dd></div>'
    );
    expect(html).toContain(
      '<button type="button" role="tab" class="devopscenter-tab" aria-selected="true" tabindex="0">' +
        'Pipeline Stages</button>'
    );
    expect(count(html, 'aria-disabled="true"')).toBe(2);
    expect(html).toContain(`${LIVE_REGION}Demo Pipeline, 3 stages.</p>`);
    expect(html).not.toContain('devopscenter-board');
  });

  it('renders a column per stage after the approved column', () => {
    const html = render(loadPipelineSample());

    expect(count(html, STAGE)).toBe(4);
    expect(html).toContain(
      '<h2 id="devopscenter-stage-0" class="devopscenter-stage-name">Approved Work Items</h2>'
    );
    expect(html).toContain('<p class="devopscenter-stage-detail">0 Development Environments</p>');
    expect(html).toContain('<p class="devopscenter-stage-detail">integration</p>');
    expect(count(html, 'No test plan assigned')).toBe(3);
    expect(html).toContain('<p class="devopscenter-stage-section">Latest Promotions</p>');
    expect(html).toMatch(/<p class="devopscenter-bundle-label">Promoted: [^<]+<\/p>/);
  });

  it('shows an enabled Promote button on every lane that can promote', () => {
    const html = render(loadPipelineSample());

    // Approved -> UAT, UAT -> Staging, Staging -> Production; none on Production.
    expect(count(html, 'class="devopscenter-stage-promote"')).toBe(3);
    expect(html).not.toContain('disabled=""');
    expect(html).toContain('aria-label="Promote from Approved work items to UAT"');
    expect(html).toContain('aria-label="Promote from UAT to Staging"');
    expect(html).toContain('aria-label="Promote from Staging to Production"');
    expect(html).toContain('Promote to Production<span aria-hidden="true"> →</span>');
  });

  it('says so when a stage has no work items', () => {
    const data = loadPipelineSample();
    data.workItems = [];
    data.pipelineView = { ...data.pipelineView!, latestPromotions: [] };

    const html = render(data);

    expect(html).toContain('<p class="devopscenter-stage-empty">No Work Items in UAT</p>');
    expect(html).toContain('<p class="devopscenter-stage-empty">No Work Items in Production</p>');
    // Like core, an empty approved column has no button; the stages keep theirs.
    expect(count(html, 'class="devopscenter-stage-promote"')).toBe(2);
  });

  it('escapes text from the payload', () => {
    const data = loadPipelineSample();
    data.pipelines[0].name = '<img src=x onerror=alert(1)>';

    const html = render(data);

    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('shows the empty, loading and error states', () => {
    expect(count(render(bare('empty')), EMPTY_STATE_MESSAGE)).toBe(2);
    expect(render(bare('loading'))).toContain(`${LIVE_REGION}${PIPELINE_LOADING_MESSAGE}</p>`);
    expect(
      render({ ...bare('error'), error: { code: 'QUERY_FAILED', message: 'No hub.' } })
    ).toContain('<p role="alert">No hub.</p>');
  });

  it('keeps the last snapshot while refreshing or after a failed refresh', () => {
    expect(render({ ...loadPipelineSample(), viewState: 'loading' })).toContain('Refreshing…');
    const html = render({
      ...loadPipelineSample(),
      viewState: 'error',
      error: { code: 'QUERY_FAILED', message: 'Could not reach the org.' },
    });

    expect(html).toContain(
      `<p class="devopscenter-banner" role="alert">Could not reach the org. ${STALE_DATA_NOTE}</p>`
    );
    expect(count(html, STAGE)).toBe(4);
  });
});
