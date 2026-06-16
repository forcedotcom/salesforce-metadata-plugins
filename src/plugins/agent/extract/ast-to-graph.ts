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
import type { AgentScriptAST } from './ast-utils.js';

export type GraphNodeType = 'meta' | 'start-agent' | 'subagent' | 'junction';

export interface GraphNodeData extends Record<string, unknown> {
  nodeType: GraphNodeType;
  label: string;
  subtitle?: string;
  description?: string;
  /** Number of `actions` declared on a subagent block. */
  actionsCount?: number;
  /**
   * Source-level keyword used for this block (`start_agent` / `subagent` /
   * `topic`). The UI uses it to keep deprecated v65 scripts labeled "Topic"
   * while v66 scripts stay "Sub Agent". `start_agent` is unchanged across
   * versions, so the start node is always labeled "Start Agent".
   */
  sourceKeyword?: string;
}

export type GraphNode = Node<GraphNodeData>;
export type GraphEdge = Edge;

/**
 * Duck-type for the named-collection container the parser emits for
 * `start_agent` / `subagent` / `topic` blocks (a `CollectionBlockNode`,
 * iterable as `[name, block]` with `has`/`get`/`keys`).
 */
type NamedMapLike<V> = {
  has(key: string): boolean;
  get(key: string): V | undefined;
  keys(): IterableIterator<string>;
  [Symbol.iterator](): IterableIterator<[string, V]>;
};

function isNamedMapLike<V = unknown>(value: unknown): value is NamedMapLike<V> {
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

function readStringField(block: unknown, key: string): string | undefined {
  if (!block || typeof block !== 'object') {
    return undefined;
  }
  const field = (block as Record<string, unknown>)[key] as { value?: unknown } | undefined;
  if (!field || typeof field !== 'object') {
    return undefined;
  }
  const value = field.value;
  if (typeof value === 'string') {
    return value.trim();
  }
  return undefined;
}

function readBlockDescription(block: Record<string, unknown>): string | undefined {
  return readStringField(block, 'description');
}

function readBlockLabel(block: Record<string, unknown>, fallback: string): string {
  const label = readStringField(block, 'label');
  return label && label.length > 0 ? label : fallback;
}

/**
 * Count entries in the `actions` collection on a subagent block. Handles the
 * parser's named-collection node as well as array / plain-object shapes (the
 * latter come from test fixtures).
 */
function readActionsCount(block: Record<string, unknown>): number | undefined {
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
  const reasoning = block.reasoning as Record<string, unknown> | undefined;
  return reasoning ? countOf(reasoning.actions) : undefined;
}

interface MetaHeader {
  label: string;
  subtitle?: string;
  description?: string;
}

/**
 * Pull header fields for the meta box from the `config:` block.
 *   - title    ← agent_label (else developer_name, else file basename)
 *   - subtitle ← agent_type
 *   - description ← description
 */
function readMetaHeader(ast: AgentScriptAST, fallback: string): MetaHeader {
  const config = (ast as { config?: unknown }).config;
  if (!config || typeof config !== 'object') {
    return { label: fallback };
  }
  const agentLabel = readStringField(config, 'agent_label');
  const developerName = readStringField(config, 'developer_name');
  const agentType = readStringField(config, 'agent_type');
  const description = readStringField(config, 'description');
  return {
    label: agentLabel ?? developerName ?? fallback,
    subtitle: agentType,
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

  const fileLabel =
    typeof (ast as { __sourceName?: unknown }).__sourceName === 'string'
      ? ((ast as { __sourceName?: string }).__sourceName as string)
      : 'Agent';

  const header = readMetaHeader(ast, fileLabel);

  const metaId = 'meta';
  nodes.push({
    id: metaId,
    type: 'meta',
    position: { x: 0, y: 0 },
    data: {
      nodeType: 'meta',
      label: header.label,
      subtitle: header.subtitle,
      description: header.description,
    },
  });

  // Start agent — pick the first entry. The `start_agent` keyword is unchanged
  // across API versions (unlike `topic` → `subagent`, it was never renamed).
  const startAgent = (ast as { start_agent?: unknown }).start_agent;
  let startNodeId: string | undefined;
  if (isNamedMapLike<Record<string, unknown>>(startAgent)) {
    for (const [name, block] of startAgent) {
      const id = `start-agent-${name}`;
      nodes.push({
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
      });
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
  const subagentSources: Array<{ collection: unknown; keyword: 'subagent' | 'topic' }> = [
    { collection: (ast as { subagent?: unknown }).subagent, keyword: 'subagent' },
    { collection: (ast as { topic?: unknown }).topic, keyword: 'topic' },
  ];
  for (const { collection, keyword } of subagentSources) {
    if (!isNamedMapLike<Record<string, unknown>>(collection)) {
      continue;
    }
    for (const [name, block] of collection) {
      const id = `subagent-${name}`;
      nodes.push({
        id,
        type: 'subagent',
        position: { x: 0, y: 0 },
        data: {
          nodeType: 'subagent',
          label: readBlockLabel(block, String(name)),
          subtitle: 'Subagent',
          description: readBlockDescription(block),
          actionsCount: readActionsCount(block),
          sourceKeyword: keyword,
        },
      });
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
