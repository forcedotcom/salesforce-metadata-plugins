/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — devopscenter render, payload-guard, bootstrap, live update.
 *
 * devopscenter is payload-only, like flowintent: the host sends DevOps Center
 * records with `context.kind: 'payload'`. Render: the valid payload draws the
 * work item board, and the `view: "pipeline"` payload draws the pipeline page.
 * Guard: a payload with no `workItems` must surface the invalid-data error
 * block. It has no selectable nodes, so no vibe-edit suite. The shared suites
 * (./suites) cover the bootstrap and live-update paths.
 */
import { test, expect } from '@playwright/test';
import { type MockResponse } from '../helpers/host-contract.js';
import {
  DEVOPSCENTER_ROOT_CLASS,
  DEVOPSCENTER_SUCCESS,
  expectDevopscenterRendered,
} from '../../shared/assertions/devopscenter.js';
import { clone, loadPayload, openPlugin, payloadContext } from './support.js';
import { bootstrapSuite, guardSuite, liveUpdateSuite, type PluginCase } from './suites.js';

const PLUGIN = 'devopscenter';
const SUCCESS = DEVOPSCENTER_SUCCESS;
const ROOT_CLASS = DEVOPSCENTER_ROOT_CLASS;
const INVALID_MESSAGE = 'DevOps Center data has no work items';

async function payload(variant: string): Promise<MockResponse> {
  return {
    data: await loadPayload(`devopscenter.${variant}.json`),
    context: payloadContext(PLUGIN),
    fileId: `devopscenter:${variant}`,
  };
}

const validPayload = (): Promise<MockResponse> => payload('valid');

// Cards are sorted newest first, so the first card is the newest work item.
const devopscenter: PluginCase = {
  id: PLUGIN,
  name: 'DevOpsCenter',
  rootClass: ROOT_CLASS,
  kind: 'payload',
  success: SUCCESS,
  valid: validPayload,
  // Each card shows its work item's subject.
  relabel: (response, text) => {
    const next = clone(response);
    for (const item of (next.data as { workItems: { subject: string }[] }).workItems) {
      item.subject = text;
    }
    return next;
  },
  labelAt: `${SUCCESS} .devopscenter-card-subject`,
  invalid: { data: () => loadPayload('devopscenter.invalid.json'), message: INVALID_MESSAGE },
};

test(
  'devopscenter renders the work item board from a payload source',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(page, PLUGIN, await validPayload());
    await expectDevopscenterRendered(frame);
    await expect(frame.locator('#devopscenter-title')).toHaveText('Work Items');
    // Planned has no work item, so it has no column.
    const titles = frame.locator('.devopscenter-column-title');
    await expect(titles).toHaveCount(6);
    for (const title of [
      'New',
      'In Progress',
      'In Review',
      'Ready to Promote',
      'Promoted',
      'Closed',
    ]) {
      await expect(titles.filter({ hasText: title })).toHaveCount(1);
    }
    await expect(frame.locator('.devopscenter-note')).toContainText(
      'isn’t on the board: Merge Conflict (1).'
    );
    expect(errors).toEqual([]);
  }
);

test(
  'devopscenter renders the pipeline page for a pipeline view payload',
  { tag: '@render' },
  async ({ page }) => {
    const { frame, errors } = await openPlugin(page, PLUGIN, await payload('pipeline'));
    await expect(frame.locator('.devopscenter-eyebrow')).toHaveText('Pipeline');
    await expect(frame.locator('#devopscenter-title')).toHaveText('Demo Pipeline');
    // Approved Work Items, then one column per stage.
    const names = frame.locator('.devopscenter-stage-name');
    await expect(names).toHaveCount(4);
    await expect(names.first()).toHaveText('Approved Work Items');
    for (const stage of ['UAT', 'Staging', 'Production']) {
      await expect(names.filter({ hasText: new RegExp(`^${stage}$`) })).toHaveCount(1);
    }
    await expect(frame.locator(SUCCESS)).toHaveCount(0);
    await expect(frame.getByText('Invalid Data')).toHaveCount(0);
    expect(errors).toEqual([]);
  }
);

guardSuite(devopscenter);
bootstrapSuite(devopscenter);
liveUpdateSuite(devopscenter);
