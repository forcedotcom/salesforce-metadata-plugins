/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { sendToHost } from '@salesforce/metadata-core-sdk';
import {
  actionButtonText,
  actionOutcome,
  isBusy,
  parseActionStatus,
  sendViewAction,
  subscribeActionStatus,
  viewActionMessage,
} from '../ui/viewActions';
import { DevOpsCenterView } from '../ui/components/DevOpsCenterView';
import { STATUS_MOVES } from '../ui/components/WorkItemBoard';
import { makeViewData, makeWorkItem } from './testUtils';

jest.mock('@salesforce/metadata-core-sdk', () => ({ sendToHost: jest.fn(() => true) }));
const sendMock = sendToHost as jest.Mock;

describe('view action messages', () => {
  it('carries the request id and params', () => {
    expect(viewActionMessage('refreshView', { view: 'pipeline' }, 'r1')).toStrictEqual({
      type: 'PLUGIN_ACTION',
      pluginId: 'devopscenter',
      action: 'refreshView',
      requestId: 'r1',
      params: { view: 'pipeline' },
    });
  });

  it('returns a fresh request id per send, or null without a channel', () => {
    const a = sendViewAction('refreshView', {});
    const b = sendViewAction('refreshView', {});
    expect(a).not.toBe(b);
    sendMock.mockReturnValueOnce(false);
    expect(sendViewAction('refreshView', {})).toBeNull();
  });
});

describe('parseActionStatus', () => {
  it('accepts a host status and trims a long message', () => {
    expect(
      parseActionStatus({
        type: 'PLUGIN_ACTION_STATUS',
        requestId: 'r1',
        state: 'failed',
        message: 'x'.repeat(400),
      })
    ).toEqual({ requestId: 'r1', state: 'failed', message: 'x'.repeat(300) });
  });

  it.each([
    null,
    'text',
    { type: 'OTHER', requestId: 'r1', state: 'pending' },
    { type: 'PLUGIN_ACTION_STATUS', state: 'pending' },
    { type: 'PLUGIN_ACTION_STATUS', requestId: 'r1', state: 'sent' },
    { type: 'PLUGIN_ACTION_STATUS', requestId: 'r1', state: 'idle' },
  ])('rejects %p', (data) => {
    expect(parseActionStatus(data)).toBeNull();
  });
});

describe('subscribeActionStatus', () => {
  const original = (globalThis as { window?: unknown }).window;
  let handler: ((event: unknown) => void) | undefined;
  const parent = {};

  beforeEach(() => {
    (globalThis as { window?: unknown }).window = {
      parent,
      addEventListener: jest.fn((_t: string, h: (event: unknown) => void) => (handler = h)),
      removeEventListener: jest.fn(),
    };
  });

  afterEach(() => {
    (globalThis as { window?: unknown }).window = original;
  });

  it('delivers statuses from the host page only, and detaches when the last listener leaves', () => {
    const listener = jest.fn();
    const off = subscribeActionStatus(listener);
    const status = { type: 'PLUGIN_ACTION_STATUS', requestId: 'r1', state: 'pending' };
    handler?.({ source: {}, data: status });
    expect(listener).not.toHaveBeenCalled();
    handler?.({ source: parent, data: status });
    expect(listener).toHaveBeenCalledWith({ requestId: 'r1', state: 'pending' });
    off();
    expect(
      (window as unknown as { removeEventListener: jest.Mock }).removeEventListener
    ).toHaveBeenCalled();
  });
});

describe('button text and outcome', () => {
  it('shows the state while busy, the text otherwise', () => {
    expect(isBusy('pending')).toBe(true);
    expect(isBusy('failed')).toBe(false);
    expect(actionButtonText('running', 'Refresh')).toBe('Working…');
    expect(actionButtonText('failed', 'Refresh')).toBe('Refresh');
  });

  it('describes an ended action with its message', () => {
    expect(actionOutcome('pending')).toBeNull();
    expect(actionOutcome('succeeded')).toBe('Done');
    expect(actionOutcome('failed', 'No access')).toBe('Failed: No access');
  });
});

describe('view action buttons on the pages', () => {
  it('offers Refresh and status moves on the board', () => {
    const html = renderToStaticMarkup(
      React.createElement(DevOpsCenterView, {
        data: makeViewData({
          workItems: [
            makeWorkItem({ id: 'a1', name: 'WI-000001', status: 'NEW' }),
            makeWorkItem({ id: 'a2', name: 'WI-000002', status: 'IN_PROGRESS' }),
            makeWorkItem({ id: 'a3', name: 'WI-000003', status: 'READY_TO_PROMOTE' }),
            makeWorkItem({ id: 'a4', name: 'WI-000004', status: 'PROMOTED' }),
          ],
        }),
      })
    );
    expect(html).toContain('class="devopscenter-refresh"');
    expect(html).toContain('aria-label="Move WI-000001 to In Progress"');
    expect(html).toContain('aria-label="Move WI-000002 to Ready to Promote"');
    expect(html).toContain('aria-label="Move WI-000003 to In Progress"');
    expect(html).not.toContain('Move WI-000004');
  });

  it('only moves work items to the two statuses the CLI allows', () => {
    const targets = new Set(
      Object.values(STATUS_MOVES).flatMap((moves) => moves.map((m) => m.toStatus))
    );
    expect([...targets].sort()).toEqual(['IN_PROGRESS', 'READY_TO_PROMOTE']);
  });
});
