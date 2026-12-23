/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DEFAULT_ERROR_MESSAGE,
  DevOpsCenterView,
  EMPTY_STATE_MESSAGE,
  LOADING_MESSAGE,
  NO_WORK_ITEMS_MESSAGE,
  STALE_DATA_NOTE,
} from '../ui/components/DevOpsCenterView';
import type { DevOpsCenterViewData } from '../types';
import { loadSample, makeViewData, makeWorkItem } from './testUtils';

const LIVE_REGION = '<p class="visually-hidden" aria-live="polite" aria-atomic="true">';
const BOARD =
  '<div class="devopscenter-board" role="region" aria-label="Work item board" tabindex="0">';
const CARD = '<li class="devopscenter-card">';

function render(data: DevOpsCenterViewData): string {
  return renderToStaticMarkup(React.createElement(DevOpsCenterView, { data }));
}

function count(html: string, fragment: string): number {
  return html.split(fragment).length - 1;
}

function nothingYet(overrides: Partial<DevOpsCenterViewData>): DevOpsCenterViewData {
  return makeViewData({ projects: [], pipelines: [], stages: [], workItems: [], ...overrides });
}

describe('DevOpsCenterView', () => {
  describe('ready', () => {
    it('renders a board with a column per status and a card per work item', () => {
      const html = render(loadSample());

      expect(html).toContain('<h1 id="devopscenter-title" class="mv-header-title">Work Items</h1>');
      expect(count(html, BOARD)).toBe(1);
      expect(count(html, '<h2 ')).toBe(6);
      // The Merge Conflict work item has no column.
      expect(count(html, CARD)).toBe(7);
    });

    it('labels each column with its count, spoken as words', () => {
      const html = render(loadSample());

      expect(html).toContain(
        '<h2 id="devopscenter-column-PROMOTED" class="devopscenter-column-title">' +
          '<span>Promoted</span>' +
          '<span class="devopscenter-column-count" aria-hidden="true">2</span>' +
          '<span class="visually-hidden">, 2 work items</span></h2>'
      );
      expect(html).toContain(
        '<ul class="devopscenter-cards" aria-labelledby="devopscenter-column-PROMOTED">'
      );
    });

    it('leaves the card list out of an empty column', () => {
      const html = render(makeViewData());

      expect(count(html, '<h2 ')).toBe(6);
      expect(count(html, '<ul ')).toBe(1);
    });

    it('shows the name, the subject and the status move on each card', () => {
      const html = render(
        makeViewData({
          workItems: [
            makeWorkItem({ name: 'WI-000042', subject: 'Fix login', assigneeName: 'Sam' }),
          ],
        })
      );

      expect(html).toContain(
        `${CARD}<h3 class="devopscenter-card-name">WI-000042</h3>` +
          '<p class="devopscenter-card-subject" title="Fix login">Fix login</p>' +
          '<div class="devopscenter-card-actions"><button type="button" class="devopscenter-card-action" ' +
          'aria-label="Move WI-000042 to Ready to Promote" data-state="idle">Ready to Promote</button>'
      );
      expect(html).not.toContain('Sam');
    });

    it('marks a missing subject', () => {
      const html = render(makeViewData({ workItems: [makeWorkItem({ subject: '' })] }));

      expect(html).toContain(
        '<p class="devopscenter-card-subject mv-text-secondary">No subject</p>'
      );
    });

    it('escapes text from the payload', () => {
      const html = render(
        makeViewData({ workItems: [makeWorkItem({ subject: '<img src=x onerror=alert(1)>' })] })
      );

      expect(html).not.toContain('<img');
      expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    });

    it('counts the cards against everything sent, and notes the ones off the board', () => {
      const html = render(loadSample());

      expect(html).toContain('<p class="mv-header-subtitle">7 of 8 Work Items');
      expect(html).toContain(`${LIVE_REGION}7 of 8 work items.</p>`);
      expect(html).toContain(
        '<p class="devopscenter-note mv-text-secondary">' +
          '1 work item isn’t on the board: Merge Conflict (1).</p>'
      );
    });

    it('says Showing All when every work item has a card', () => {
      const html = render(makeViewData());

      expect(html).toContain('<p class="mv-header-subtitle">1 Work Item • Showing All');
      expect(html).toContain(`${LIVE_REGION}1 work item.</p>`);
      expect(html).not.toContain('devopscenter-note');
    });

    it('uses the host’s total when it sent only some work items', () => {
      expect(render(makeViewData({ totalWorkItemCount: 627 }))).toContain(
        '<p class="mv-header-subtitle">1 of 627 Work Items'
      );
    });

    it('shows when the data was fetched', () => {
      const html = render(loadSample());

      expect(html).toMatch(/<time datetime="2026-10-05T10:00:00.000Z">/i);
      expect(html).not.toContain('Refreshing');
    });

    it('says so when there are no work items', () => {
      const html = render(nothingYet({ viewState: 'ready' }));

      expect(html).toContain(NO_WORK_ITEMS_MESSAGE);
      expect(html).toContain('0 Work Items • Showing All');
      expect(html).not.toContain(BOARD);
    });
  });

  describe('empty', () => {
    it('shows and announces the empty message without a board', () => {
      const html = render(nothingYet({ viewState: 'empty' }));

      expect(count(html, EMPTY_STATE_MESSAGE)).toBe(2);
      expect(html).not.toContain(BOARD);
    });
  });

  describe('loading', () => {
    it('shows a busy message when there is nothing to show yet', () => {
      const html = render(nothingYet({ viewState: 'loading' }));

      expect(html).toContain(`${LIVE_REGION}${LOADING_MESSAGE}</p>`);
      expect(html).toContain('aria-busy="true"');
      expect(html).toContain('<span class="mv-spinner" aria-hidden="true"></span>');
      expect(html).not.toContain(BOARD);
    });

    it('keeps the last snapshot on screen while refreshing', () => {
      const html = render({ ...loadSample(), viewState: 'loading' });

      expect(count(html, BOARD)).toBe(1);
      expect(html).toContain('Refreshing…');
      expect(html).not.toContain(LOADING_MESSAGE);
    });
  });

  describe('error', () => {
    it('shows an alert when there is nothing to show', () => {
      const html = render(
        nothingYet({
          viewState: 'error',
          error: { code: 'NOT_ENABLED', message: 'DevOps Center is not enabled in this org.' },
        })
      );

      expect(html).toContain('<p role="alert">DevOps Center is not enabled in this org.</p>');
      // The alert announces itself, so the live region stays quiet.
      expect(html).toContain(`${LIVE_REGION}</p>`);
      expect(html).not.toContain(BOARD);
    });

    it('falls back to a default message', () => {
      expect(render(nothingYet({ viewState: 'error' }))).toContain(
        `<p role="alert">${DEFAULT_ERROR_MESSAGE}</p>`
      );
    });

    it('keeps the last snapshot and shows a banner when a refresh fails', () => {
      const html = render({
        ...loadSample(),
        viewState: 'error',
        error: { code: 'QUERY_FAILED', message: 'Could not reach the org.' },
      });

      expect(html).toContain(
        `<p class="devopscenter-banner" role="alert">Could not reach the org. ${STALE_DATA_NOTE}</p>`
      );
      expect(count(html, BOARD)).toBe(1);
    });
  });
});
