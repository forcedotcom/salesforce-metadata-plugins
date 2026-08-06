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
  subagentDescriptionNodeId,
  subagentSystemNodeId,
  reasoningNodeId,
  headingNodeId,
  reasoningActionNodeId,
  actionNodeId,
  actionTargetNodeId,
  actionParamNodeId,
  actionHeadingNodeId,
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
        data: {
          nodeType: 'meta',
          label: 'Service Agent',
          description: 'Delivers personalized customer interactions.',
        },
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
          apiName: 'CaseManagement',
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
          apiName: 'OffTopic',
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
  const byId = new Map(nodes.map((n) => [n.id, n]));

  it('emits a selectable for the meta tile, the start-agent, and every subagent/topic (ignores junction)', () => {
    // The overview projection emits the parent tiles PLUS their editable
    // children (titles, the meta rows, the "N Actions" chip); only junction
    // layout nodes are excluded.
    expect(byId.has('meta')).toBe(true);
    expect(byId.has('start-agent-Router')).toBe(true);
    expect(byId.has('subagent-CaseManagement')).toBe(true);
    expect(byId.has('subagent-OffTopic')).toBe(true);
    expect(nodes.some((n) => n.id.startsWith('junction'))).toBe(false);
  });

  it('reuses the graph node id verbatim for each tile (host id === rendered data-mv-id)', () => {
    // The crux of determinism: SubagentNode renders data-mv-id={id} where id is
    // the same `subagent-<name>` graph id this projection emits, so the generic
    // engine resolves selection by pure lookup.
    expect(byId.get('subagent-CaseManagement')?.apiName).toBe('CaseManagement');
    expect(byId.get('subagent-OffTopic')?.apiName).toBe('OffTopic');
  });

  it('carries the source keyword as the tile type (subagent vs topic; agent for meta)', () => {
    expect(byId.get('meta')?.type).toBe('agent');
    expect(byId.get('start-agent-Router')?.type).toBe('start-agent');
    expect(byId.get('subagent-CaseManagement')?.type).toBe('subagent');
    expect(byId.get('subagent-OffTopic')?.type).toBe('topic');
  });

  it('attributes every node to the single .agent source file', () => {
    expect(nodes.every((n) => n.filePath === DATA.filePath)).toBe(true);
  });

  it('surfaces label + actionsCount in attributes for the subagent tile', () => {
    expect(byId.get('subagent-CaseManagement')?.attributes).toMatchObject({
      label: 'Case Management',
      sourceKeyword: 'subagent',
      actionsCount: 5,
    });
  });

  it('emits selectable children: the meta / start-agent / subagent titles and the meta description', () => {
    // Each tile's title label is independently selectable (a pure-label heading).
    expect(byId.get('meta-title')?.type).toBe('heading');
    expect(byId.get('start-agent-Router-title')?.type).toBe('heading');
    expect(byId.get('subagent-CaseManagement-title')?.type).toBe('heading');
    // The agent's inline description is independently selectable on L1.
    expect(byId.get('meta-description')?.type).toBe('description');
    expect(byId.get('meta-description')?.apiName).toBe('Service Agent.description');
  });

  it('does NOT emit the "N Actions" chip as selectable on L1 (actions are L2-only)', () => {
    // The overview chip is a pure count affordance; actions become selectable
    // only in the L2 detail overlay (agentDetailSelectableNodes).
    expect(byId.has('subagent-CaseManagement-actions')).toBe(false);
    expect(byId.has('subagent-OffTopic-actions')).toBe(false);
    expect(nodes.some((n) => n.type === 'actions-pill')).toBe(false);
  });

  it('parents every child node to its owning tile for spatial context', () => {
    expect(byId.get('meta-title')?.parentId).toBe('meta');
    expect(byId.get('meta-description')?.parentId).toBe('meta');
    expect(byId.get('start-agent-Router-title')?.parentId).toBe('start-agent-Router');
    expect(byId.get('subagent-CaseManagement-title')?.parentId).toBe('subagent-CaseManagement');
  });

  it('subagentApiName strips the id prefix', () => {
    expect(subagentApiName('subagent-CaseManagement')).toBe('CaseManagement');
  });
});

describe('agentDetailSelectableNodes (L2 — everything editable is selectable)', () => {
  const subagent = {
    apiName: 'CaseManagement',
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

  it('emits subagent, its headings/description/system, reasoning slots, actions, and each action’s target/params/headings', () => {
    expect(nodes.map((n) => n.id)).toEqual([
      subagentDetailNodeId('CaseManagement'),
      headingNodeId('subagent-role'),
      subagentDescriptionNodeId(),
      subagentSystemNodeId(),
      headingNodeId('actions'),
      headingNodeId('before-reasoning'),
      headingNodeId('reasoning'),
      headingNodeId('after-reasoning'),
      reasoningNodeId('reasoning'),
      reasoningNodeId('before'),
      reasoningNodeId('after'),
      actionNodeId('CreateCase'),
      actionHeadingNodeId('CreateCase', 'title'),
      actionHeadingNodeId('CreateCase', 'name'),
      actionHeadingNodeId('CreateCase', 'inputs'),
      actionHeadingNodeId('CreateCase', 'outputs'),
      actionTargetNodeId('CreateCase'),
      actionParamNodeId('CreateCase', 'input', 'Subject'),
      actionParamNodeId('CreateCase', 'output', 'CaseId'),
      actionNodeId('CloseCase'),
      actionHeadingNodeId('CloseCase', 'title'),
      actionHeadingNodeId('CloseCase', 'name'),
    ]);
  });

  it('types pure-label headings, description, and system-instructions distinctly', () => {
    const byId = new Map(nodes.map((n) => [n.id, n.type]));
    expect(byId.get(headingNodeId('subagent-role'))).toBe('heading');
    expect(byId.get(headingNodeId('actions'))).toBe('heading');
    expect(byId.get(actionHeadingNodeId('CreateCase', 'inputs'))).toBe('heading');
    expect(byId.get(subagentDescriptionNodeId())).toBe('description');
    expect(byId.get(subagentSystemNodeId())).toBe('system-instructions');
  });

  it('carries the visible heading text as apiName so the agent knows the label', () => {
    const byId = new Map(nodes.map((n) => [n.id, n.apiName]));
    expect(byId.get(headingNodeId('actions'))).toBe('ACTIONS');
    expect(byId.get(headingNodeId('reasoning'))).toBe('REASONING');
    expect(byId.get(actionHeadingNodeId('CreateCase', 'inputs'))).toBe('INPUTS');
    expect(byId.get(actionHeadingNodeId('CreateCase', 'outputs'))).toBe('OUTPUTS');
  });

  it('parents action headings to their action, and card headings to the subagent', () => {
    const subId = subagentDetailNodeId('CaseManagement');
    const actId = actionNodeId('CreateCase');
    expect(nodes.find((n) => n.id === headingNodeId('actions'))?.parentId).toBe(subId);
    expect(nodes.find((n) => n.id === actionHeadingNodeId('CreateCase', 'inputs'))?.parentId).toBe(
      actId
    );
  });

  it('types each node so the agent knows what it is editing', () => {
    const byId = new Map(nodes.map((n) => [n.id, n.type]));
    expect(byId.get(subagentDetailNodeId('CaseManagement'))).toBe('subagent');
    expect(byId.get(reasoningNodeId('reasoning'))).toBe('reasoning');
    expect(byId.get(actionNodeId('CreateCase'))).toBe('action');
    expect(byId.get(actionTargetNodeId('CreateCase'))).toBe('action-target');
    expect(byId.get(actionParamNodeId('CreateCase', 'input', 'Subject'))).toBe('action-input');
    expect(byId.get(actionParamNodeId('CreateCase', 'output', 'CaseId'))).toBe('action-output');
  });

  it('links children to their parent (subagent, then action) for spatial context', () => {
    const subId = subagentDetailNodeId('CaseManagement');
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

  it('omits reasoning slots / description / system / section headings that are absent', () => {
    const minimal = agentDetailSelectableNodes(
      { apiName: 'Bare', label: 'Bare', sourceKeyword: 'subagent' } as never,
      FILE
    );
    // Only the subagent itself and its always-present title heading remain.
    expect(minimal.map((n) => n.id)).toEqual([
      subagentDetailNodeId('Bare'),
      headingNodeId('subagent-role'),
    ]);
  });

  it('for reasoning with actionRefs but no instructions, emits ONLY the reasoning-actions nodes (no instructions heading/slot)', () => {
    // readReasoning (ast-to-graph.ts) keeps a reasoning block that has action
    // refs even when instructions are empty, so this state is reachable. The
    // graph must NOT emit the instructions-editing targets here — the REASONING
    // heading node and reasoningNodeId('reasoning') are gated on
    // `reasoning?.instructions`. The ReasoningCard DOM mirrors this gate
    // (ReasoningCard.tsx), so an actionRefs-only card stamps no orphan
    // data-mv-id for those two elements.
    const nodesNoInstr = agentDetailSelectableNodes(
      {
        apiName: 'RefsOnly',
        label: 'Refs Only',
        sourceKeyword: 'subagent',
        reasoning: { instructions: '', actionRefs: ['escalate'], actions: [] },
      } as never,
      FILE
    );
    const ids = nodesNoInstr.map((n) => n.id);
    // The instructions-gated targets are absent...
    expect(ids).not.toContain(headingNodeId('reasoning'));
    expect(ids).not.toContain(reasoningNodeId('reasoning'));
    // ...while the actionRefs-gated ones are present (both sides gate these on
    // actionRefs.length, so they are NOT part of the mismatch).
    expect(ids).toContain(headingNodeId('reasoning-actions'));
    expect(ids).toContain(reasoningActionNodeId('escalate'));
  });
});
