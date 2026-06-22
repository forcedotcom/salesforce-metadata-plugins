/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * AST → Graph Data Transformer
 *
 * Produces a minimal three-tier overview:
 *   [Meta box]      — agent label + description (from `config:`)
 *        ↓
 *   [Start Agent]   — label, description
 *        ↓
 *   [Subagent boxes] — label, description, action count
 */

import type { Node, Edge } from '@xyflow/react';
import type { AgentScriptAST, AstBlock, AstNamedMap } from './ast-utils.js';

export type GraphNodeType = 'meta' | 'start-agent' | 'subagent' | 'junction';

/**
 * Per-variant data shapes. React Flow requires `NodeData extends
 * Record<string, unknown>`, so each variant extends `Record<string,
 * unknown>` directly — but only its declared fields appear in the
 * discriminated union, so typos are compile errors at the construction
 * and consumption sites.
 */
export interface MetaNodeData extends Record<string, unknown> {
  nodeType: 'meta';
  label: string;
  /** Static "Agent" label is rendered by the component; carries description. */
  description?: string;
}

export interface StartAgentNodeData extends Record<string, unknown> {
  nodeType: 'start-agent';
  label: string;
  /** Block name (e.g. `Router`); rendered as the small subtitle line. */
  subtitle?: string;
  description?: string;
  /** `start_agent` is unchanged across API versions. */
  sourceKeyword: 'start_agent';
}

export interface SubagentNodeData extends Record<string, unknown> {
  nodeType: 'subagent';
  label: string;
  description?: string;
  /** Number of `actions` declared on this subagent block. */
  actionsCount?: number;
  /**
   * Source-level keyword the block came from. `subagent` is the v66 keyword;
   * `topic` is the deprecated v65 keyword. The UI uses this to label
   * v65-era nodes as "Topic" while v66 stays "Sub Agent".
   */
  sourceKeyword: 'subagent' | 'topic';
}

export interface JunctionNodeData extends Record<string, unknown> {
  nodeType: 'junction';
  /** Always empty — junctions render no visible text. */
  label: '';
}

export type GraphNodeData = MetaNodeData | StartAgentNodeData | SubagentNodeData | JunctionNodeData;

/**
 * Variant-typed React Flow nodes. Pinning the second `Node<>` generic to the
 * matching `nodeType` literal couples the React Flow `type` field to the
 * discriminant, so `{ type: 'meta', data: { nodeType: 'subagent', ... } }`
 * is a compile error.
 */
export type MetaGraphNode = Node<MetaNodeData, 'meta'>;
export type StartAgentGraphNode = Node<StartAgentNodeData, 'start-agent'>;
export type SubagentGraphNode = Node<SubagentNodeData, 'subagent'>;
export type JunctionGraphNode = Node<JunctionNodeData, 'junction'>;

export type GraphNode = MetaGraphNode | StartAgentGraphNode | SubagentGraphNode | JunctionGraphNode;

export type GraphEdge = Edge;

function isNamedMapLike<V = AstBlock>(value: unknown): value is AstNamedMap<V> {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const v = value as Record<string | symbol, unknown>;
  return (
    typeof v.keys === 'function' &&
    typeof v.has === 'function' &&
    typeof v[Symbol.iterator] === 'function'
  );
}

function readStringField(block: AstBlock | undefined, key: string): string | undefined {
  if (!block) {
    return undefined;
  }
  const field = block[key] as { value?: unknown } | undefined;
  if (!field || typeof field !== 'object') {
    return undefined;
  }
  const value = field.value;
  if (typeof value === 'string') {
    return value.trim();
  }
  return undefined;
}

function readBlockDescription(block: AstBlock): string | undefined {
  return readStringField(block, 'description');
}

function readBlockLabel(block: AstBlock, fallback: string): string {
  const label = readStringField(block, 'label');
  return label && label.length > 0 ? label : fallback;
}

/**
 * Count entries in the `actions` collection on a subagent block. Handles the
 * parser's named-collection node as well as array / plain-object shapes (the
 * latter come from test fixtures).
 */
function readActionsCount(block: AstBlock): number | undefined {
  const countOf = (actions: unknown): number | undefined => {
    if (!actions || typeof actions !== 'object') {
      return undefined;
    }
    if (isNamedMapLike(actions)) {
      return Array.from(actions).length;
    }
    if (Array.isArray(actions)) {
      return actions.length;
    }
    const keys = Object.keys(actions as Record<string, unknown>).filter((k) => !k.startsWith('__'));
    return keys.length > 0 ? keys.length : undefined;
  };
  // Prefer the subagent's own `actions:` block; fall back to
  // `reasoning.actions`, the alternate location where a block may declare its
  // action list inside the reasoning block.
  const direct = countOf(block.actions);
  if (direct !== undefined) {
    return direct;
  }
  const reasoning = block.reasoning as AstBlock | undefined;
  return reasoning ? countOf(reasoning.actions) : undefined;
}

interface MetaHeader {
  label: string;
  description?: string;
}

/**
 * Pull header fields for the meta box from the `config:` block.
 *   - title    ← agent_label (else developer_name, else file basename)
 *   - description ← description
 *
 * (`agent_type` was previously surfaced as a subtitle but the meta node now
 * always renders the static "Agent" label, so it isn't read here.)
 */
function readMetaHeader(ast: AgentScriptAST, fallback: string): MetaHeader {
  const { config } = ast;
  if (!config) {
    return { label: fallback };
  }
  const agentLabel = readStringField(config, 'agent_label');
  const developerName = readStringField(config, 'developer_name');
  const description = readStringField(config, 'description');
  return {
    label: agentLabel ?? developerName ?? fallback,
    description,
  };
}

/**
 * Build the high-level overview graph: meta → start_agent → subagents.
 */
export function astToOverviewGraph(ast: AgentScriptAST): {
  nodes: GraphNode[];
  edges: GraphEdge[];
} {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  const fileLabel = typeof ast.__sourceName === 'string' ? ast.__sourceName : 'Agent';

  const header = readMetaHeader(ast, fileLabel);

  const metaId = 'meta';
  const metaNode: MetaGraphNode = {
    id: metaId,
    type: 'meta',
    position: { x: 0, y: 0 },
    data: {
      nodeType: 'meta',
      label: header.label,
      description: header.description,
    },
  };
  nodes.push(metaNode);

  // Start agent — pick the first entry. The `start_agent` keyword is unchanged
  // across API versions (unlike `topic` → `subagent`, it was never renamed).
  let startNodeId: string | undefined;
  if (isNamedMapLike(ast.start_agent)) {
    for (const [name, block] of ast.start_agent) {
      const id = `start-agent-${name}`;
      const startNode: StartAgentGraphNode = {
        id,
        type: 'start-agent',
        position: { x: 0, y: 0 },
        data: {
          nodeType: 'start-agent',
          label: readBlockLabel(block, 'Start Agent'),
          subtitle: String(name),
          description: readBlockDescription(block),
          sourceKeyword: 'start_agent',
        },
      };
      nodes.push(startNode);
      edges.push({
        id: `e-${metaId}-${id}`,
        source: metaId,
        target: id,
        type: 'default',
      });
      startNodeId = id;
      break;
    }
  }

  // Subagents fan out from the start node (or meta if none). v66 scripts use
  // the `subagent` key; deprecated v65 scripts use `topic`. They are distinct
  // top-level collections, so the source keyword is whichever key the block
  // came from. A script could mix both during migration — render all of them.
  const fanSource = startNodeId ?? metaId;
  const subagentSources: Array<{
    collection: AstNamedMap | undefined;
    keyword: SubagentNodeData['sourceKeyword'];
  }> = [
    { collection: ast.subagent, keyword: 'subagent' },
    { collection: ast.topic, keyword: 'topic' },
  ];
  for (const { collection, keyword } of subagentSources) {
    if (!isNamedMapLike(collection)) {
      continue;
    }
    for (const [name, block] of collection) {
      const id = `subagent-${name}`;
      const subNode: SubagentGraphNode = {
        id,
        type: 'subagent',
        position: { x: 0, y: 0 },
        data: {
          nodeType: 'subagent',
          label: readBlockLabel(block, String(name)),
          description: readBlockDescription(block),
          actionsCount: readActionsCount(block),
          sourceKeyword: keyword,
        },
      };
      nodes.push(subNode);
      edges.push({
        id: `e-${fanSource}-${id}`,
        source: fanSource,
        target: id,
        type: 'default',
      });
    }
  }

  return { nodes, edges };
}
