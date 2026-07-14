/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * SelectionGraph projection for the agent plugin (vibe-edit).
 *
 * The host already builds the overview graph with stable, unique node ids
 * (`subagent-<name>`), so the projection is a thin map: every subagent/topic
 * node becomes one `SelectableNode`. Reusing the graph node id verbatim as the
 * `SelectableNode.id` guarantees it matches the `data-mv-id` the node component
 * renders (the C4 determinism requirement) — no separate id derivation needed.
 *
 * The parser calls this (via `getSelectableNodes`) and the webview calls the
 * same function for `useVibeEdit`, so both sides agree by construction.
 */

import type { SelectableNode } from '@salesforce/metadata-core-sdk';
import type { SubagentGraphNode } from './extract/ast-to-graph.js';
import type { AgentScriptData } from './types/AgentScriptData.js';

/** Strip the graph-node id prefix to recover the source block name. */
export function subagentApiName(nodeId: string): string {
  return nodeId.replace(/^subagent-/, '');
}

/**
 * Project the overview graph's subagent/topic nodes into selectable nodes.
 * Only subagents are selectable — meta and junction nodes are chrome/layout,
 * and start-agent is a routing marker with no editable body.
 */
export function agentSelectableNodes(data: AgentScriptData): SelectableNode[] {
  return data.graph.nodes
    .filter((n): n is SubagentGraphNode => n.data.nodeType === 'subagent')
    .map((n) => ({
      id: n.id,
      type: n.data.sourceKeyword,
      apiName: subagentApiName(n.id),
      attributes: {
        label: n.data.label,
        sourceKeyword: n.data.sourceKeyword,
        actionsCount: n.data.actionsCount ?? 0,
      },
      filePath: data.filePath,
    }));
}
