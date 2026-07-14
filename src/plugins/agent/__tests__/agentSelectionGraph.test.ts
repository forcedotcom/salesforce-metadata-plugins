/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { agentSelectableNodes, subagentApiName } from '../agentSelectionGraph.js';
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
