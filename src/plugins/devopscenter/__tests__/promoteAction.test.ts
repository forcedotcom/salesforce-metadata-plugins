/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { sendToHost } from '@salesforce/metadata-core-sdk';
import { buildPipelineView } from '../ui/pipelineView';
import { PipelinePage, PROMOTE_SENT_LABEL } from '../ui/components/PipelinePage';
import { PROMOTE_SENT_FEEDBACK_MS, promoteStageMessage } from '../ui/promoteAction';
import { loadPipelineSample } from './testUtils';

jest.mock('@salesforce/metadata-core-sdk', () => ({ sendToHost: jest.fn(() => true) }));

const sendMock = sendToHost as jest.Mock;

type Node = React.ReactElement<Record<string, unknown>>;

/** Expands function components (hooks stubbed below) and returns every element matching `match`. */
function findAll(node: unknown, match: (el: Node) => boolean, out: Node[] = []): Node[] {
  if (Array.isArray(node)) {
    node.forEach((child) => findAll(child, match, out));
  } else if (React.isValidElement(node)) {
    const el = node as Node;
    if (match(el)) {
      out.push(el);
    }
    if (typeof el.type === 'function') {
      findAll((el.type as (p: unknown) => unknown)(el.props), match, out);
    } else {
      findAll(el.props.children, match, out);
    }
  }
  return out;
}

const isPromote = (el: Node): boolean =>
  el.type === 'button' && el.props.className === 'devopscenter-stage-promote';

function tree(): unknown {
  const pipeline = buildPipelineView(loadPipelineSample())!;
  return React.createElement(PipelinePage, { pipeline, status: null, banner: null });
}

describe('Promote button', () => {
  let snapshot: { requestId: string | null; state: string; message?: string };
  const setSnapshot = jest.fn((next: unknown) => {
    snapshot =
      typeof next === 'function'
        ? (next as (s: typeof snapshot) => typeof snapshot)(snapshot)
        : (next as typeof snapshot);
  });

  beforeEach(() => {
    jest.useFakeTimers();
    sendMock.mockClear();
    setSnapshot.mockClear();
    snapshot = { requestId: null, state: 'idle' };
    jest
      .spyOn(React, 'useState')
      .mockImplementation((() => [snapshot, setSnapshot]) as unknown as typeof React.useState);
    jest.spyOn(React, 'useRef').mockImplementation((() => ({ current: undefined })) as never);
    jest.spyOn(React, 'useEffect').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('renders only where a next stage exists, never on the last stage', () => {
    const labels = findAll(tree(), isPromote).map((el) => el.props['aria-label']);

    expect(labels).toEqual([
      'Promote from Approved work items to UAT',
      'Promote from UAT to Staging',
      'Promote from Staging to Production',
    ]);
  });

  it('sends exactly the PLUGIN_ACTION contract for a stage, with a request id', () => {
    const [, uat] = findAll(tree(), isPromote);

    (uat.props.onClick as () => void)();

    const pipeline = loadPipelineSample().pipelines[0];
    const stages = loadPipelineSample().stages;
    const uatStage = stages.find((s) => s.name === 'UAT')!;
    const staging = stages.find((s) => s.id === uatStage.nextStageId)!;
    expect(sendMock).toHaveBeenCalledTimes(1);
    const message = sendMock.mock.calls[0][0];
    expect(message).toStrictEqual({
      type: 'PLUGIN_ACTION',
      pluginId: 'devopscenter',
      action: 'promoteStage',
      requestId: expect.stringMatching(/^r[0-9a-z]+$/),
      params: {
        pipelineId: pipeline.id,
        pipelineName: pipeline.name,
        sourceStageId: uatStage.id,
        sourceStageName: 'UAT',
        targetStageId: staging.id,
        targetStageName: staging.name,
      },
    });
  });

  it('sends a null source for the approved lane, targeting the first stage', () => {
    const [approved] = findAll(tree(), isPromote);

    (approved.props.onClick as () => void)();

    const message = sendMock.mock.calls[0][0];
    expect(message.params).toMatchObject({
      sourceStageId: null,
      sourceStageName: 'Approved work items',
      targetStageName: 'UAT',
    });
    expect(Object.keys(message.params).sort()).toEqual([
      'pipelineId',
      'pipelineName',
      'sourceStageId',
      'sourceStageName',
      'targetStageId',
      'targetStageName',
    ]);
  });

  it('shows "Sent to chat" and disables itself, then resets when the host never replies', () => {
    const [, uat] = findAll(tree(), isPromote);
    (uat.props.onClick as () => void)();

    expect(snapshot.state).toBe('sent');
    const [sentUat] = findAll(tree(), isPromote).slice(1);
    expect(sentUat.props.disabled).toBe(true);
    expect(PROMOTE_SENT_LABEL).toBe('Sent to chat');
    jest.advanceTimersByTime(PROMOTE_SENT_FEEDBACK_MS);
    expect(snapshot.state).toBe('idle');
    expect(PROMOTE_SENT_FEEDBACK_MS).toBe(2000);
  });

  it('stays in the host state after a reply, past the sent window', () => {
    const [, uat] = findAll(tree(), isPromote);
    (uat.props.onClick as () => void)();
    snapshot = { ...snapshot, state: 'running' };
    jest.advanceTimersByTime(PROMOTE_SENT_FEEDBACK_MS);
    expect(snapshot.state).toBe('running');
  });

  it('does not send a second time while busy', () => {
    snapshot = { requestId: 'r1', state: 'pending' };
    const [, uat] = findAll(tree(), isPromote);

    (uat.props.onClick as () => void)();

    expect(sendMock).not.toHaveBeenCalled();
  });

  it('shows rejected when there is no host channel', () => {
    sendMock.mockReturnValueOnce(false);
    const [, uat] = findAll(tree(), isPromote);
    (uat.props.onClick as () => void)();
    expect(snapshot.state).toBe('rejected');
  });
});

describe('promoteStageMessage', () => {
  it('drops any field outside the contract', () => {
    const message = promoteStageMessage({
      pipelineId: 'p',
      pipelineName: 'P',
      sourceStageId: null,
      sourceStageName: 'Approved work items',
      targetStageId: 't',
      targetStageName: 'T',
      extra: 'free text',
    } as never);

    expect(message.params).not.toHaveProperty('extra');
  });
});
