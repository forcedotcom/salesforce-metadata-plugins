/**
 * Copyright (c) 2026, Salesforce, Inc.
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
  /** Agent-level `system.instructions` text (indentation-preserved). */
  systemInstructions?: string;
  /** `system.messages.welcome` string. */
  welcomeMessage?: string;
  /** `system.messages.error` string. */
  errorMessage?: string;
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

/** A single declared input/output of an action, surfaced in the detail panel. */
export interface ActionParam {
  name: string;
  /** Data type as written in the source (`string`, `object`, ...). */
  type?: string;
  /** Optional label override; falls back to the param name when rendering. */
  label?: string;
}

/** Full per-action detail extracted for the subagent detail panel. */
export interface ActionDetail {
  name: string;
  label?: string;
  description?: string;
  target?: string;
  inputs: ActionParam[];
  outputs: ActionParam[];
}

/** Reasoning block extracted as plain JSON for the detail panel. */
export interface ReasoningDetail {
  instructions?: string;
  /** Action names referenced in the reasoning block (rendered as pills). */
  actionRefs: string[];
  /**
   * Full action definitions declared INLINE under `reasoning.actions:`. These
   * are separate from the subagent's top-level `actions:` (the ACTIONS card)
   * and drive the "ACTIONS AVAILABLE FOR REASONING" pills' icon resolution.
   */
  actions: ActionDetail[];
}

export interface SubagentNodeData extends Record<string, unknown> {
  nodeType: 'subagent';
  /** API name (key) of the subagent block in the `.agent` source. */
  apiName: string;
  label: string;
  description?: string;
  /** Number of `actions` declared on this subagent block. */
  actionsCount?: number;
  /**
   * Top-level `variables:` declared types, keyed by variable name (no `@`
   * prefix). Used by the reasoning renderer to pick a type-specific icon
   * for `@variables.X` chips.
   */
  variableTypes?: Record<string, string>;
  /**
   * Source-level keyword the block came from. `subagent` is the v66 keyword;
   * `topic` is the deprecated v65 keyword. The UI uses this to label
   * v65-era nodes as "Topic" while v66 stays "Sub Agent".
   */
  sourceKeyword: 'subagent' | 'topic';
  /** Subagent-level `system.instructions` template text. */
  systemInstructions?: string;
  /** `before_reasoning:` template text — runs before each reasoning step. */
  beforeReasoning?: string;
  /** `after_reasoning:` template text — runs after each reasoning step. */
  afterReasoning?: string;
  /** Full reasoning block — populated when the subagent declares one. */
  reasoning?: ReasoningDetail;
  /** Full action definitions, ordered by appearance in the source. */
  actions: ActionDetail[];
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
  // Count only the subagent's own top-level `actions:` block — the same source
  // the detail panel's ACTIONS card renders from.
  return countOf(block.actions);
}

/**
 * Read a typed param node (the per-entry value inside `inputs:` / `outputs:`).
 * Handles three AST shapes the parser may emit:
 *   - `Identifier` (e.g. `string`)        → `{ __kind: 'Identifier', name: 'string' }`
 *   - `SubscriptExpression` (`list[string]`) → `{ __kind: 'SubscriptExpression', object, index }`
 *   - `MemberExpression` (`a.b`)          → `{ __kind: 'MemberExpression', object, property }`
 * Legacy `{ value: 'string' }` shape is still accepted.
 */
function readParamType(entry: AstBlock | undefined): string | undefined {
  const t = entry?.type;
  const text = stringifyTypeNode(t);
  return text && text.length ? text : undefined;
}

function stringifyTypeNode(node: unknown): string | undefined {
  if (node === null || node === undefined) {
    return undefined;
  }
  if (typeof node === 'string') {
    return node.trim() || undefined;
  }
  if (typeof node !== 'object') {
    return undefined;
  }
  const n = node as {
    __kind?: string;
    name?: unknown;
    value?: unknown;
    object?: unknown;
    index?: unknown;
    property?: unknown;
  };
  if (n.__kind === 'SubscriptExpression') {
    const obj = stringifyTypeNode(n.object) ?? '';
    const idx = stringifyTypeNode(n.index) ?? '';
    return `${obj}[${idx}]`;
  }
  if (n.__kind === 'MemberExpression') {
    const obj = stringifyTypeNode(n.object) ?? '';
    const prop = stringifyTypeNode(n.property) ?? '';
    return prop ? `${obj}.${prop}` : obj;
  }
  if (typeof n.name === 'string' && n.name.trim()) {
    return n.name.trim();
  }
  if (typeof n.value === 'string' && n.value.trim()) {
    return n.value.trim();
  }
  return undefined;
}

function readParams(collection: unknown): ActionParam[] {
  if (!isNamedMapLike<AstBlock>(collection)) {
    return [];
  }
  const out: ActionParam[] = [];
  for (const [name, entry] of collection) {
    out.push({
      name: String(name),
      type: readParamType(entry),
      label: readStringField(entry, 'label'),
    });
  }
  return out;
}

/**
 * Pull every action declared on a `NamedMap` (a subagent's top-level
 * `actions:`, or a `reasoning.actions:` sub-block) into a plain array. The
 * parser preserves source order via its `NamedMap` iterator.
 */
function readActionDetails(actions: unknown): ActionDetail[] {
  if (!isNamedMapLike<AstBlock>(actions)) {
    return [];
  }
  const out: ActionDetail[] = [];
  for (const [name, entry] of actions) {
    out.push({
      name: String(name),
      label: readStringField(entry, 'label'),
      description: readStringField(entry, 'description'),
      target: readStringField(entry, 'target') ?? readShorthandTarget(entry),
      inputs: readParams(entry.inputs),
      outputs: readParams(entry.outputs),
    });
  }
  return out;
}

/**
 * Read the shorthand "header target" form `action_name: @utils.X` (and
 * `: @actions.X`) where the action's value appears on the same line as its
 * key rather than as a child `target:` field. The parser surfaces this on
 * the action's parent `mapping_element` CST node as a sibling child of type
 * `expression_with_to` whose text is the `@...` token.
 */
function readShorthandTarget(entry: AstBlock): string | undefined {
  const cst = (entry as { __cst?: { node?: unknown } }).__cst;
  const node = cst?.node as { parent?: unknown } | undefined;
  const parent = node?.parent as { children?: unknown } | undefined;
  const children = parent?.children;
  if (!Array.isArray(children)) {
    return undefined;
  }
  for (const c of children) {
    if (c && typeof c === 'object') {
      const ch = c as { type?: unknown; text?: unknown };
      if (ch.type === 'expression_with_to' && typeof ch.text === 'string') {
        const text = ch.text.trim();
        return text.length > 0 ? text : undefined;
      }
    }
  }
  return undefined;
}

/**
 * Pull the reasoning block's instructions text + referenced action names.
 *
 * Instructions are stored as a YAML template (`instructions.statements[]`
 * with `.parts[]` text fragments) when written as a `|`-block, or as a
 * plain `{ value: string }` leaf when written inline.
 *
 * The parser flattens `|`-block text and strips indentation, so when source
 * lines are available we re-slice them from the original document using
 * the CST range. The reasoning UI depends on indentation to detect nested
 * `If` bodies, so without this rebuild every block ends up at depth zero.
 */
function readReasoning(
  block: AstBlock,
  sourceLines?: readonly string[]
): ReasoningDetail | undefined {
  const reasoning = block.reasoning as AstBlock | undefined;
  if (!reasoning) {
    return undefined;
  }
  const instructions = readInstructions(reasoning.instructions, sourceLines);
  const actions = readActionDetails(reasoning.actions);
  const actionRefs = actions.map((a) => a.name);
  if (!instructions && actionRefs.length === 0) {
    return undefined;
  }
  return { instructions, actionRefs, actions };
}

interface CstRange {
  start: { line: number; character: number };
  end: { line: number; character: number };
}

function readCstRange(node: unknown): CstRange | undefined {
  if (!node || typeof node !== 'object') {
    return undefined;
  }
  const cst = (node as { __cst?: { range?: unknown } }).__cst;
  const range = cst?.range as Partial<CstRange> | undefined;
  if (!range?.start || !range.end) {
    return undefined;
  }
  if (
    typeof range.start.line !== 'number' ||
    typeof range.start.character !== 'number' ||
    typeof range.end.line !== 'number' ||
    typeof range.end.character !== 'number'
  ) {
    return undefined;
  }
  return range as CstRange;
}

/**
 * Re-slice an instructions block's contents directly out of the source.
 *
 * Two source forms feed this:
 *   - `instructions: |` — the CST range covers the `instructions: |` keyword
 *     line through the final content line, so the body starts at
 *     `start.line + 1`.
 *   - `instructions: ->` — the CST range starts at the first *statement*
 *     line (the keyword line sits one row above), so the body starts at
 *     `start.line`.
 *
 * We disambiguate by looking at the first line of the range: if it matches
 * the `instructions:` keyword header, skip it; otherwise include it.
 *
 * We strip the common leading indent (the block's base column) and join
 * with `\n` so downstream parsers see the original layout.
 */
function rebuildInstructionsFromSource(
  field: unknown,
  sourceLines: readonly string[]
): string | undefined {
  const range = readCstRange(field);
  if (!range || range.end.line < range.start.line) {
    return undefined;
  }
  const firstLine = sourceLines[range.start.line] ?? '';
  // Any `<key>:` line — the CST range for a `|`-block field points at the
  // key line itself, so drop it whether we're reading `instructions:`,
  // `welcome:`, `error:`, or any other block-scalar field.
  const startsOnKeywordLine = /^\s*[A-Za-z_][A-Za-z0-9_]*\s*:/.test(firstLine);
  const sliceStart = startsOnKeywordLine ? range.start.line + 1 : range.start.line;
  const slice = sourceLines.slice(sliceStart, range.end.line + 1);
  if (slice.length === 0) {
    return undefined;
  }
  // Trim the last line at the end character — for a `|`-block this is the
  // final non-whitespace column, so trailing whitespace is already absent.
  // Compute the base indent BEFORE trimming the last line so we don't drop
  // characters when range.end.character < baseIndent.
  const lastIdx = slice.length - 1;
  const indents = slice
    .filter((l) => l.trim().length > 0)
    .map((l) => l.match(/^ */)?.[0].length ?? 0);
  const baseIndent = indents.length > 0 ? indents.reduce((a, b) => (a < b ? a : b)) : 0;
  slice[lastIdx] = slice[lastIdx].slice(0, range.end.character);
  // Strip at most `baseIndent` leading spaces, but never past the line's own
  // leading whitespace — a line shorter than baseIndent keeps its content.
  const dedented = slice
    .map((l) => {
      const leading = l.match(/^ */)?.[0].length ?? 0;
      return l.slice(Math.min(leading, baseIndent));
    })
    .join('\n');
  // Drop a stray YAML block-scalar indicator (`|`, `>`, `|-`, `|+`, `->`) that
  // sometimes leaks through as the first line of the rebuilt instructions.
  const withoutLeadingIndicator = dedented.replace(/^\s*(?:\|[+-]?|>[+-]?|->)\s*\n/, '');
  // Agentscript prose commonly uses `| ` as a per-line prefix carried over
  // from YAML literal blocks. Strip a leading `|` (with optional trailing
  // space/tab) on every line — the marker is purely stylistic and has no
  // place in the rendered instructions.
  const finalText = stripLeadingLinePipe(withoutLeadingIndicator).replace(/\s+$/, '');
  return finalText.length > 0 ? finalText : undefined;
}

/**
 * Strip a leading `|` (with optional trailing space/tab) from every line.
 * `|` carries no semantic meaning inside the rebuilt instructions; it is a
 * YAML-block stylistic carryover that should not surface in the UI.
 */
function stripLeadingLinePipe(text: string): string {
  return text
    .split('\n')
    .map((l) => l.replace(/^(\s*)\|[ \t]?/, '$1'))
    .join('\n');
}

function readInstructions(field: unknown, sourceLines?: readonly string[]): string | undefined {
  if (!field || typeof field !== 'object') {
    return undefined;
  }
  const direct = (field as { value?: unknown }).value;
  if (typeof direct === 'string') {
    const trimmed = direct.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  // Preferred path: pull indented content back from the source.
  if (sourceLines && sourceLines.length > 0) {
    const rebuilt = rebuildInstructionsFromSource(field, sourceLines);
    if (rebuilt) {
      return rebuilt;
    }
  }
  // Fallback (no source available, or CST range missing): flatten the
  // template fragments. Indentation is lost — the renderer's structural
  // parser still recognizes top-level `If` / headers / lists, but nested
  // bodies collapse to siblings.
  //
  // The parser can emit two shapes here: a `ProcedureValue` wrapping
  // `statements[].parts[]` (older/nested contexts), or a flat `Template`
  // that exposes `parts[]` directly (the shape used for
  // `reasoning.instructions` in this dialect). Handle both.
  const f = field as { parts?: unknown[]; statements?: unknown[] };
  const partsArrays: unknown[][] = [];
  if (Array.isArray(f.parts)) {
    partsArrays.push(f.parts);
  } else if (Array.isArray(f.statements)) {
    for (const stmt of f.statements) {
      if (stmt && typeof stmt === 'object') {
        const parts = (stmt as { parts?: unknown[] }).parts;
        if (Array.isArray(parts)) {
          partsArrays.push(parts);
        }
      }
    }
  } else {
    return undefined;
  }
  const fragments: string[] = [];
  for (const parts of partsArrays) {
    for (const part of parts) {
      const value = (part as { value?: unknown }).value;
      if (typeof value === 'string') {
        fragments.push(value);
      }
    }
  }
  const joined = fragments.join('').trim();
  return joined.length > 0 ? joined : undefined;
}

/**
 * Read declared top-level variable types from `variables:`. Each entry may
 * be a typed-declaration block or a leaf with a type string; we accept any
 * shape that yields a string identifier (`string`, `number`, `boolean`,
 * `list[object]`, etc.).
 */
function readVariableTypes(ast: AgentScriptAST): Record<string, string> | undefined {
  const variables = ast.variables;
  if (!isNamedMapLike<AstBlock>(variables)) {
    return undefined;
  }
  // Prototype-safe map: variable names come from user input and could
  // collide with `__proto__`, `constructor`, etc. — a plain object literal
  // would expose those slots and risk prototype pollution downstream.
  const out = Object.create(null) as Record<string, string>;
  for (const [name, entry] of variables) {
    const t = readParamType(entry);
    if (t) {
      out[String(name)] = t;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

interface MetaHeader {
  label: string;
  description?: string;
  systemInstructions?: string;
  welcomeMessage?: string;
  errorMessage?: string;
}

/**
 * Read a `messages.<key>` field. Handles both plain string leaves
 * (`welcome: "Hi"`) and `|`-block Template values (`welcome: |\n  Hi …`).
 * For templates, delegates to `readInstructions` so multi-line YAML blocks
 * are rebuilt from the source with indentation preserved.
 */
function readMessage(
  block: AstBlock | undefined,
  key: string,
  sourceLines: readonly string[] | undefined
): string | undefined {
  const direct = readStringField(block, key);
  if (direct !== undefined) {
    return direct;
  }
  const field = block?.[key];
  if (field && typeof field === 'object') {
    return readInstructions(field, sourceLines);
  }
  return undefined;
}

/**
 * Read the top-level `system:` block. The `instructions` field is a
 * `|`-template (same flattening problem as reasoning.instructions) so we go
 * through `readInstructions` to recover indentation from the source when
 * available. `messages.welcome` and `messages.error` are plain string leaves.
 */
function readSystemBlock(
  ast: AgentScriptAST,
  sourceLines: readonly string[] | undefined
): Pick<MetaHeader, 'systemInstructions' | 'welcomeMessage' | 'errorMessage'> {
  const system = ast.system;
  if (!system || typeof system !== 'object') {
    return {};
  }
  const systemInstructions = readInstructions(system.instructions, sourceLines);
  const messages = system.messages as AstBlock | undefined;
  const welcomeMessage = readMessage(messages, 'welcome', sourceLines);
  const errorMessage = readMessage(messages, 'error', sourceLines);
  return { systemInstructions, welcomeMessage, errorMessage };
}

/**
 * Pull header fields for the meta box from the `config:` block.
 *   - title    ← agent_label (else agent_name, else developer_name, else file basename)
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
  const agentName = readStringField(config, 'agent_name');
  const developerName = readStringField(config, 'developer_name');
  const description = readStringField(config, 'description');
  return {
    label: agentLabel ?? agentName ?? developerName ?? fallback,
    description,
  };
}

/**
 * Build the high-level overview graph: meta → start_agent → subagents.
 *
 * `source` is the original `.agent` text. When provided, we use it to
 * re-derive indentation for `|`-block reasoning instructions — the parser
 * flattens those to column zero, which breaks the indentation-sensitive
 * reasoning UI. The graph builder works without it; downstream renderers
 * just see un-nested instruction lines.
 */
export function astToOverviewGraph(
  ast: AgentScriptAST,
  source?: string
): {
  nodes: GraphNode[];
  edges: GraphEdge[];
} {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const sourceLines = typeof source === 'string' ? source.split(/\r?\n/) : undefined;

  const fileLabel = typeof ast.__sourceName === 'string' ? ast.__sourceName : 'Agent';

  const header = readMetaHeader(ast, fileLabel);
  const systemBlock = readSystemBlock(ast, sourceLines);
  const variableTypes = readVariableTypes(ast);

  const metaId = 'meta';
  const metaNode: MetaGraphNode = {
    id: metaId,
    type: 'meta',
    position: { x: 0, y: 0 },
    data: {
      nodeType: 'meta',
      label: header.label,
      description: header.description,
      systemInstructions: systemBlock.systemInstructions,
      welcomeMessage: systemBlock.welcomeMessage,
      errorMessage: systemBlock.errorMessage,
    },
  };
  nodes.push(metaNode);

  // Start agent — pick the first entry. The `start_agent` keyword is unchanged
  // across API versions (unlike `topic` → `subagent`, it was never renamed).
  let startNodeId: string | undefined;
  if (isNamedMapLike(ast.start_agent)) {
    const first = ast.start_agent.keys().next();
    if (!first.done) {
      const name = first.value;
      const block = ast.start_agent.get(name) as AstBlock;
      const id = `start-agent-${name}`;
      const startNode: StartAgentGraphNode = {
        id,
        type: 'start-agent',
        position: { x: 0, y: 0 },
        data: {
          nodeType: 'start-agent',
          label: readBlockLabel(block, String(name)),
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
      const subagentSystem = block.system as AstBlock | undefined;
      const systemInstructions = subagentSystem
        ? readInstructions(subagentSystem.instructions, sourceLines)
        : undefined;
      const beforeReasoning = readInstructions(block.before_reasoning, sourceLines);
      const afterReasoning = readInstructions(block.after_reasoning, sourceLines);
      const subNode: SubagentGraphNode = {
        id,
        type: 'subagent',
        position: { x: 0, y: 0 },
        data: {
          nodeType: 'subagent',
          apiName: String(name),
          label: readBlockLabel(block, String(name)),
          description: readBlockDescription(block),
          actionsCount: readActionsCount(block),
          sourceKeyword: keyword,
          systemInstructions,
          beforeReasoning,
          afterReasoning,
          reasoning: readReasoning(block, sourceLines),
          actions: readActionDetails(block.actions),
          variableTypes,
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
