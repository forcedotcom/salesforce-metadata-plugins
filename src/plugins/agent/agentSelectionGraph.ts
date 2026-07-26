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
import type { ActionDetail, ActionParam, SubagentGraphNode } from './extract/ast-to-graph.js';
import type { AgentScriptData } from './types/AgentScriptData.js';

/** Strip the graph-node id prefix to recover the source block name. */
export function subagentApiName(nodeId: string): string {
  return nodeId.replace(/^subagent-/, '');
}

// --- L2 (detail overlay) selectable-node ids ---
// The detail overlay shows one subagent at a time, so ids only need to be
// unique within that subagent. Each id maps 1:1 to the `data-mv-id` the
// corresponding card renders, so selection resolves by pure lookup.

/** The subagent header card (its label / description / system instructions). */
export function subagentDetailNodeId(apiName: string): string {
  return `subagent-detail-${apiName}`;
}
/** The subagent's description paragraph, on its own so it can be edited alone. */
export function subagentDescriptionNodeId(): string {
  return 'subagent-description';
}
/** The subagent's system-instructions block, selectable on its own. */
export function subagentSystemNodeId(): string {
  return 'subagent-system-instructions';
}
/** A reasoning block card. `which` distinguishes the three reasoning slots. */
export function reasoningNodeId(which: 'reasoning' | 'before' | 'after'): string {
  return `reasoning-${which}`;
}

// --- Pure-label heading selectables ---
// Section headings and card titles carry no child data of their own, but the
// user can still select one to tell the agent "edit this label / this section".
// Each becomes a standalone `heading` node whose apiName is the visible text.

/** Keys for the card / section headings that live once per subagent. */
export type HeadingKey =
  | 'subagent-role'
  | 'reasoning'
  | 'before-reasoning'
  | 'after-reasoning'
  | 'actions'
  | 'reasoning-actions';

/** A card / section heading rendered once per subagent (e.g. ACTIONS, REASONING). */
export function headingNodeId(key: HeadingKey): string {
  return `heading-${key}`;
}

/** A heading inside a single action's L3 detail (title, name, INPUTS, OUTPUTS). */
export function actionHeadingNodeId(
  actionName: string,
  key: 'title' | 'name' | 'inputs' | 'outputs'
): string {
  return `action-${actionName}-heading-${key}`;
}
/** An individual action pill. */
export function actionNodeId(actionName: string): string {
  return `action-${actionName}`;
}
/** The TARGET row inside an action's L3 detail. */
export function actionTargetNodeId(actionName: string): string {
  return `action-${actionName}-target`;
}
/**
 * A single INPUT / OUTPUT param inside an action's L3 detail. Namespaced by
 * action + direction because a param name can repeat across inputs/outputs and
 * across actions.
 */
export function actionParamNodeId(
  actionName: string,
  direction: 'input' | 'output',
  paramName: string
): string {
  return `action-${actionName}-${direction}-${paramName}`;
}

/**
 * Project everything editable inside a subagent's detail overlay into selectable
 * nodes: the subagent itself (its description/instructions), its reasoning
 * blocks (main / before / after), and each of its actions. The user can select
 * any of these to send to the agent for editing. Ids match the `data-mv-id`
 * each card renders; `parentId` links children to the subagent so the spatial
 * context carries the owning subagent's name.
 */
export function agentDetailSelectableNodes(
  subagent: {
    apiName: string;
    label: string;
    sourceKeyword: string;
    description?: string;
    systemInstructions?: string;
    reasoning?: { instructions?: string; actionRefs?: string[] } | undefined;
    beforeReasoning?: string;
    afterReasoning?: string;
    actions?: ReadonlyArray<ActionDetail>;
  },
  filePath?: string
): SelectableNode[] {
  const label = subagent.label;
  const subId = subagentDetailNodeId(subagent.apiName);
  const nodes: SelectableNode[] = [];

  // A pure-label heading / title. Carries the visible text as apiName so the
  // agent knows which label the user picked; parented to the subagent for
  // spatial context. `parent` overrides the default (subId) when the heading
  // belongs to a specific action's L3 detail.
  const heading = (
    id: string,
    text: string,
    extra?: Record<string, unknown>,
    parent: string = subId
  ): SelectableNode => ({
    id,
    type: 'heading',
    apiName: text,
    parentId: parent,
    attributes: { subagent: label, ...(extra ?? {}) },
    filePath,
  });

  // The subagent itself — selecting it targets its description / instructions.
  nodes.push({
    id: subId,
    type: subagent.sourceKeyword === 'topic' ? 'topic' : 'subagent',
    apiName: label,
    attributes: {
      ...(subagent.description ? { description: subagent.description } : {}),
      hasSystemInstructions: Boolean(subagent.systemInstructions),
    },
    filePath,
  });

  // Header card: title heading + role subheading are individually selectable.
  nodes.push(heading(headingNodeId('subagent-role'), label, { role: 'title' }));

  // The description paragraph and system-instructions block, each editable alone.
  if (subagent.description) {
    nodes.push({
      id: subagentDescriptionNodeId(),
      type: 'description',
      apiName: `${label}.description`,
      parentId: subId,
      attributes: { subagent: label, description: subagent.description },
      filePath,
    });
  }
  if (subagent.systemInstructions) {
    nodes.push({
      id: subagentSystemNodeId(),
      type: 'system-instructions',
      apiName: `${label}.system_instructions`,
      parentId: subId,
      attributes: { subagent: label },
      filePath,
    });
  }

  // Section headings that exist once per subagent (only when their card renders).
  if ((subagent.actions?.length ?? 0) > 0) {
    nodes.push(heading(headingNodeId('actions'), 'ACTIONS'));
  }
  if (subagent.beforeReasoning) {
    nodes.push(heading(headingNodeId('before-reasoning'), 'BEFORE REASONING'));
  }
  if (subagent.reasoning?.instructions) {
    nodes.push(heading(headingNodeId('reasoning'), 'REASONING'));
  }
  if (subagent.afterReasoning) {
    nodes.push(heading(headingNodeId('after-reasoning'), 'AFTER REASONING'));
  }
  if ((subagent.reasoning?.actionRefs?.length ?? 0) > 0) {
    nodes.push(heading(headingNodeId('reasoning-actions'), 'ACTIONS AVAILABLE FOR REASONING'));
  }

  // Reasoning blocks (only the ones that exist).
  const reasoningNode = (
    which: 'reasoning' | 'before' | 'after',
    apiSuffix: string
  ): SelectableNode => ({
    id: reasoningNodeId(which),
    type: 'reasoning',
    apiName: `${label}.${apiSuffix}`,
    parentId: subId,
    attributes: { subagent: label, slot: apiSuffix },
    filePath,
  });
  if (subagent.reasoning?.instructions) {
    nodes.push(reasoningNode('reasoning', 'reasoning'));
  }
  if (subagent.beforeReasoning) {
    nodes.push(reasoningNode('before', 'before_reasoning'));
  }
  if (subagent.afterReasoning) {
    nodes.push(reasoningNode('after', 'after_reasoning'));
  }

  // Each action, plus its granular parts (target + each input/output param) so
  // the user can vibe-edit at any level: the whole action, or just one field.
  for (const a of subagent.actions ?? []) {
    const actId = actionNodeId(a.name);
    nodes.push({
      id: actId,
      type: 'action',
      apiName: a.name,
      parentId: subId,
      attributes: {
        label: a.label ?? a.name,
        subagent: label,
        ...(a.target ? { target: a.target } : {}),
      },
      filePath,
    });

    // L3 detail headings — the action title, its api-name row, and the
    // INPUTS / OUTPUTS section labels. These only render once the action's
    // detail card is open, but the engine re-tags DOM on open via its
    // MutationObserver, so listing them up-front is safe.
    nodes.push(
      heading(actionHeadingNodeId(a.name, 'title'), a.label ?? a.name, { action: a.name }, actId)
    );
    nodes.push(heading(actionHeadingNodeId(a.name, 'name'), a.name, { action: a.name }, actId));
    if ((a.inputs?.length ?? 0) > 0) {
      nodes.push(
        heading(actionHeadingNodeId(a.name, 'inputs'), 'INPUTS', { action: a.name }, actId)
      );
    }
    if ((a.outputs?.length ?? 0) > 0) {
      nodes.push(
        heading(actionHeadingNodeId(a.name, 'outputs'), 'OUTPUTS', { action: a.name }, actId)
      );
    }

    // TARGET row.
    if (a.target) {
      nodes.push({
        id: actionTargetNodeId(a.name),
        type: 'action-target',
        apiName: `${a.name}.target`,
        parentId: actId,
        attributes: { action: a.name, subagent: label, target: a.target },
        filePath,
      });
    }

    // INPUT / OUTPUT params.
    const paramNode = (p: ActionParam, direction: 'input' | 'output'): SelectableNode => ({
      id: actionParamNodeId(a.name, direction, p.name),
      type: direction === 'input' ? 'action-input' : 'action-output',
      apiName: `${a.name}.${direction}.${p.name}`,
      parentId: actId,
      attributes: {
        param: p.name,
        direction,
        action: a.name,
        subagent: label,
        ...(p.type ? { dataType: p.type } : {}),
        ...(p.label ? { label: p.label } : {}),
      },
      filePath,
    });
    for (const p of a.inputs ?? []) {
      nodes.push(paramNode(p, 'input'));
    }
    for (const p of a.outputs ?? []) {
      nodes.push(paramNode(p, 'output'));
    }
  }

  return nodes;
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
