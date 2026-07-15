/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  agentSelectableNodes,
  subagentApiName,
  agentDetailSelectableNodes,
  subagentDetailNodeId,
  reasoningNodeId,
  actionNodeId,
  actionTargetNodeId,
  actionParamNodeId,
} from '../agentSelectionGraph.js';
import type { AgentScriptData } from '../types/AgentScriptData.js';

const DATA = {
  filePath: 'force-app/main/default/AgentforceServiceAgent/AgentforceServiceAgent.agent',
  graph: {
    nodes: [
      {
        id: 'meta',
        type: 'meta',
        position: { x: 0, y: 0 },
        data: { nodeType: 'meta', label: 'Service Agent' },
      },
      {
        id: 'start-agent-Router',
        type: 'start-agent',
        position: { x: 0, y: 0 },
        data: { nodeType: 'start-agent', label: 'Agent Router' },
      },
      {
        id: 'subagent-CaseManagement',
        type: 'subagent',
        position: { x: 0, y: 0 },
        data: {
          nodeType: 'subagent',
          label: 'Case Management',
          sourceKeyword: 'subagent',
          actionsCount: 5,
          actions: [],
        },
      },
      {
        id: 'subagent-OffTopic',
        type: 'subagent',
        position: { x: 0, y: 0 },
        data: {
          nodeType: 'subagent',
          label: 'Off Topic',
          sourceKeyword: 'topic',
          actionsCount: 0,
          actions: [],
        },
      },
      {
        id: 'junction-1',
        type: 'junction',
        position: { x: 0, y: 0 },
        data: { nodeType: 'junction' },
      },
    ],
    edges: [],
  },
} as unknown as AgentScriptData;

describe('agentSelectableNodes (SelectionGraph / vibe-edit)', () => {
  const nodes = agentSelectableNodes(DATA);

  it('emits one selectable per subagent/topic node and ignores meta/start/junction', () => {
    expect(nodes.map((n) => n.apiName)).toEqual(['CaseManagement', 'OffTopic']);
  });

  it('reuses the graph node id verbatim (host id === rendered data-mv-id)', () => {
    // The crux of determinism: SubagentNode renders data-mv-id={id} where id is
    // the same `subagent-<name>` graph id this projection emits, so the generic
    // engine resolves selection by pure lookup.
    expect(nodes[0].id).toBe('subagent-CaseManagement');
    expect(nodes[1].id).toBe('subagent-OffTopic');
  });

  it('carries the source keyword as the type (subagent vs topic)', () => {
    expect(nodes[0].type).toBe('subagent');
    expect(nodes[1].type).toBe('topic');
  });

  it('attributes every node to the single .agent source file', () => {
    expect(nodes.every((n) => n.filePath === DATA.filePath)).toBe(true);
  });

  it('surfaces label + actionsCount in attributes for the agent', () => {
    expect(nodes[0].attributes).toMatchObject({
      label: 'Case Management',
      sourceKeyword: 'subagent',
      actionsCount: 5,
    });
  });

  it('subagentApiName strips the id prefix', () => {
    expect(subagentApiName('subagent-CaseManagement')).toBe('CaseManagement');
  });
});

describe('agentDetailSelectableNodes (L2 — everything editable is selectable)', () => {
  const subagent = {
    label: 'Case Management',
    sourceKeyword: 'subagent',
    description: 'Handles cases.',
    systemInstructions: 'Be helpful.',
    reasoning: { instructions: 'Think first.' },
    beforeReasoning: 'Prep.',
    afterReasoning: 'Wrap up.',
    actions: [
      {
        name: 'CreateCase',
        label: 'Create Case',
        target: '@flow.CreateCase',
        inputs: [{ name: 'Subject', type: 'string' }],
        outputs: [{ name: 'CaseId', type: 'id' }],
      },
      { name: 'CloseCase', label: 'Close Case', inputs: [], outputs: [] },
    ],
  };
  const FILE = 'x/y/Agent.agent';
  const nodes = agentDetailSelectableNodes(subagent as never, FILE);

  it('emits subagent, reasoning slots, actions, and each action’s target/params', () => {
    expect(nodes.map((n) => n.id)).toEqual([
      subagentDetailNodeId('Case Management'),
      reasoningNodeId('reasoning'),
      reasoningNodeId('before'),
      reasoningNodeId('after'),
      actionNodeId('CreateCase'),
      actionTargetNodeId('CreateCase'),
      actionParamNodeId('CreateCase', 'input', 'Subject'),
      actionParamNodeId('CreateCase', 'output', 'CaseId'),
      actionNodeId('CloseCase'),
    ]);
  });

  it('types each node so the agent knows what it is editing', () => {
    const byId = new Map(nodes.map((n) => [n.id, n.type]));
    expect(byId.get(subagentDetailNodeId('Case Management'))).toBe('subagent');
    expect(byId.get(reasoningNodeId('reasoning'))).toBe('reasoning');
    expect(byId.get(actionNodeId('CreateCase'))).toBe('action');
    expect(byId.get(actionTargetNodeId('CreateCase'))).toBe('action-target');
    expect(byId.get(actionParamNodeId('CreateCase', 'input', 'Subject'))).toBe('action-input');
    expect(byId.get(actionParamNodeId('CreateCase', 'output', 'CaseId'))).toBe('action-output');
  });

  it('links children to their parent (subagent, then action) for spatial context', () => {
    const subId = subagentDetailNodeId('Case Management');
    const actId = actionNodeId('CreateCase');
    // reasoning + top-level actions hang off the subagent
    expect(nodes.find((n) => n.id === reasoningNodeId('reasoning'))?.parentId).toBe(subId);
    expect(nodes.find((n) => n.id === actId)?.parentId).toBe(subId);
    // target + params hang off their action
    expect(nodes.find((n) => n.id === actionTargetNodeId('CreateCase'))?.parentId).toBe(actId);
    expect(
      nodes.find((n) => n.id === actionParamNodeId('CreateCase', 'input', 'Subject'))?.parentId
    ).toBe(actId);
  });

  it('carries the subagent description + file path for the edit handoff', () => {
    expect(nodes[0].attributes).toMatchObject({ description: 'Handles cases.' });
    expect(nodes.every((n) => n.filePath === FILE)).toBe(true);
  });

  it('omits reasoning slots that are absent', () => {
    const minimal = agentDetailSelectableNodes(
      { label: 'Bare', sourceKeyword: 'subagent' } as never,
      FILE
    );
    expect(minimal.map((n) => n.id)).toEqual([subagentDetailNodeId('Bare')]);
  });
});
