/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

// View actions: a button asks the host to do something through chat. The
// plugin sends PLUGIN_ACTION {requestId, action, params}; the host replies with
// PLUGIN_ACTION_STATUS {requestId, state}, first `pending` (or `rejected`), then
// the state the skill recorded in the view doc. A host that predates statuses
// never replies, so a sent button falls back to idle after a moment.

import React, { useEffect, useRef, useState } from 'react';
import { sendToHost, type WebviewMessage } from '@salesforce/metadata-core-sdk';
import { DEVOPS_CENTER_PLUGIN_ID } from '../types';

export const MSG_PLUGIN_ACTION_STATUS = 'PLUGIN_ACTION_STATUS';

/** How long a sent button waits for the host's first reply before it resets. */
export const SENT_FEEDBACK_MS = 2000;
/** How long a success stays on the button. */
export const SUCCEEDED_FEEDBACK_MS = 4000;

export type ViewActionKind = 'promoteStage' | 'refreshView' | 'setWorkItemStatus';

export type ViewActionState =
  | 'idle'
  | 'sent'
  | 'pending'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'rejected'
  | 'cancelled';

export const VIEW_ACTION_LABELS: Record<Exclude<ViewActionState, 'idle'>, string> = {
  sent: 'Sent to chat',
  pending: 'Waiting for chat…',
  running: 'Working…',
  succeeded: 'Done',
  failed: 'Failed',
  rejected: 'Couldn’t send to chat',
  cancelled: 'Cancelled',
};

const HOST_STATES = new Set<ViewActionState>([
  'pending',
  'running',
  'succeeded',
  'failed',
  'rejected',
  'cancelled',
]);
const MAX_MESSAGE_LENGTH = 300;

export interface ViewActionStatus {
  requestId: string;
  state: ViewActionState;
  message?: string;
}

export function isBusy(state: ViewActionState): boolean {
  return state === 'sent' || state === 'pending' || state === 'running';
}

let counter = 0;
export function newRequestId(): string {
  counter += 1;
  return `r${Date.now().toString(36)}${counter.toString(36)}`;
}

export function viewActionMessage(
  action: ViewActionKind,
  params: Record<string, unknown>,
  requestId: string
): Record<string, unknown> {
  return { type: 'PLUGIN_ACTION', pluginId: DEVOPS_CENTER_PLUGIN_ID, action, requestId, params };
}

/**
 * Posts the action to the host page and returns its request id, or null when
 * no channel exists. `sendToHost`'s signature only admits the SDK's own message
 * types, so the flat PLUGIN_ACTION shape needs a cast.
 */
export function sendViewAction(
  action: ViewActionKind,
  params: Record<string, unknown>
): string | null {
  const requestId = newRequestId();
  const ok = sendToHost(viewActionMessage(action, params, requestId) as unknown as WebviewMessage);
  return ok ? requestId : null;
}

/** A host status reply, or null for anything else. */
export function parseActionStatus(data: unknown): ViewActionStatus | null {
  if (typeof data !== 'object' || data === null) return null;
  const m = data as Record<string, unknown>;
  if (m.type !== MSG_PLUGIN_ACTION_STATUS || typeof m.requestId !== 'string') return null;
  if (typeof m.state !== 'string' || !HOST_STATES.has(m.state as ViewActionState)) return null;
  return {
    requestId: m.requestId,
    state: m.state as ViewActionState,
    ...(typeof m.message === 'string' && m.message
      ? { message: m.message.slice(0, MAX_MESSAGE_LENGTH) }
      : {}),
  };
}

type Listener = (status: ViewActionStatus) => void;
const listeners = new Set<Listener>();
let windowListener: ((event: MessageEvent) => void) | null = null;

/** One window listener for all buttons; only the host page may send statuses. */
export function subscribeActionStatus(listener: Listener): () => void {
  listeners.add(listener);
  if (!windowListener && typeof window !== 'undefined') {
    windowListener = (event: MessageEvent) => {
      if (event.source !== window.parent) return;
      const status = parseActionStatus(event.data);
      if (status) listeners.forEach((l) => l(status));
    };
    window.addEventListener('message', windowListener);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && windowListener) {
      window.removeEventListener('message', windowListener);
      windowListener = null;
    }
  };
}

interface ActionSnapshot {
  requestId: string | null;
  state: ViewActionState;
  message?: string;
}

const IDLE: ActionSnapshot = { requestId: null, state: 'idle' };

/** One button's action: send it, then follow the host's replies for it. */
export function useViewAction(): {
  state: ViewActionState;
  message?: string;
  run: (action: ViewActionKind, params: Record<string, unknown>) => void;
} {
  const [snapshot, setSnapshot] = useState<ActionSnapshot>(IDLE);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () =>
      subscribeActionStatus((status) =>
        setSnapshot((s) =>
          s.requestId === status.requestId
            ? { requestId: s.requestId, state: status.state, message: status.message }
            : s
        )
      ),
    []
  );
  useEffect(() => {
    if (snapshot.state !== 'succeeded') return undefined;
    const t = setTimeout(() => setSnapshot(IDLE), SUCCEEDED_FEEDBACK_MS);
    return () => clearTimeout(t);
  }, [snapshot.state]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const run = (action: ViewActionKind, params: Record<string, unknown>): void => {
    if (isBusy(snapshot.state)) return;
    const requestId = sendViewAction(action, params);
    if (!requestId) {
      setSnapshot({ requestId: null, state: 'rejected' });
      return;
    }
    setSnapshot({ requestId, state: 'sent' });
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => setSnapshot((s) => (s.requestId === requestId && s.state === 'sent' ? IDLE : s)),
      SENT_FEEDBACK_MS
    );
  };
  return { state: snapshot.state, message: snapshot.message, run };
}

/** What a button reads: its own text when idle or done, else the action's state. */
export function actionButtonText(state: ViewActionState, text: string): string {
  return isBusy(state) ? VIEW_ACTION_LABELS[state as Exclude<ViewActionState, 'idle'>] : text;
}

/** A line under the button after the action ended, or null. */
export function actionOutcome(state: ViewActionState, message?: string): string | null {
  if (
    state !== 'succeeded' &&
    state !== 'failed' &&
    state !== 'rejected' &&
    state !== 'cancelled'
  ) {
    return null;
  }
  return message ? `${VIEW_ACTION_LABELS[state]}: ${message}` : VIEW_ACTION_LABELS[state];
}

/** A button that runs one view action and shows its state. */
export function ViewActionButton({
  action,
  params,
  text,
  ariaLabel,
  className,
  suffix,
}: {
  action: ViewActionKind;
  params: Record<string, unknown>;
  text: string;
  ariaLabel: string;
  className: string;
  suffix?: React.ReactNode;
}): React.ReactElement {
  const { state, message, run } = useViewAction();
  const busy = isBusy(state);
  const outcome = actionOutcome(state, message);
  return React.createElement(
    React.Fragment,
    null,
    React.createElement(
      'button',
      {
        type: 'button',
        className,
        'aria-label': ariaLabel,
        'aria-busy': busy || undefined,
        disabled: busy,
        'data-state': state,
        onClick: () => run(action, params),
      },
      actionButtonText(state, text),
      busy ? null : suffix
    ),
    outcome
      ? React.createElement(
          'span',
          { className: `devopscenter-action-outcome devopscenter-action-${state}`, title: message },
          outcome
        )
      : null,
    React.createElement(
      'span',
      { className: 'visually-hidden', role: 'status' },
      state === 'idle' ? '' : VIEW_ACTION_LABELS[state]
    )
  );
}
