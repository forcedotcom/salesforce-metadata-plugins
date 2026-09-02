/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * IntentFlow — the typed contract for FlowJam intent charts.
 *
 * Authoritative structured data emitted at the source (the agent's
 * `sfdc_flow__preview_intent` tool call) and **never** parsed back out of
 * Mermaid.
 *
 * The producer and consumer currently carry separate pilot-era shapes:
 *   - the Flow Jam host (`salesforcedx-vscode-flow-jam`) receives it as
 *     `PreviewIntentArgs` from the tool call and hands it to the visualizer
 *     in-memory via `sf.metadata.viz.showVisualizerData`;
 *   - the "Flow Intent" visualizer plugin (this package) validates that typed
 *     payload and renders a read-only diagram.
 *
 * The producer intentionally emits a narrower subset (for example, it does not
 * currently author groups), while this consumer enforces additional runtime
 * constraints such as non-empty strings and reference uniqueness. The gated
 * pilot accepts that boundary; a publishable shared contract is a mandatory GA
 * exit criterion. The `./index` barrel is the single future migration point.
 *
 * Tracking: @W-23729683@
 */

/**
 * Plugin id for the `salesforce-metadata-plugins` FlowIntent visualizer plugin.
 * Consumed by `FlowIntentVisualizer`'s metadata `id` and by the flow-jam host
 * when invoking `sf.metadata.viz.showVisualizerData`. The host currently keeps
 * its own literal and each repository pins the expected value in a local test;
 * those tests protect this identifier only, not the full payload contract.
 */
export const FLOW_INTENT_PLUGIN_ID = 'flowintent';

/** Salesforce Flow type — categorises how a Flow is triggered / executed. */
export type FlowType = 'Screen' | 'AutoLaunched' | 'RecordTriggered' | 'Scheduled';

/** Runtime list of valid {@link FlowType} values (single source of truth for the validator + schema). */
export const FLOW_TYPES = [
  'Screen',
  'AutoLaunched',
  'RecordTriggered',
  'Scheduled',
] as const satisfies readonly FlowType[];

/** Visual node type — drives the diagram shape (stadium, rectangle, diamond, hexagon). */
export type IntentNodeType = 'start' | 'process' | 'decision' | 'loop' | 'end';

/**
 * Runtime list of valid `IntentNodeType` values. Shares one source of truth
 * with the type union above.
 */
export const INTENT_NODE_TYPES = [
  'start',
  'process',
  'decision',
  'loop',
  'end',
] as const satisfies readonly IntentNodeType[];

/**
 * How one node connects to the next. Absent `kind` is treated as `"sequence"`.
 * - `sequence`  — plain next-step flow.
 * - `branch`    — a decision outcome; usually carries a `label` (e.g. "Yes"/"No").
 * - `loop-back` — return from a collection body to its earlier ancestor `loop` node.
 * - `fault`     — a downstream error/fault path.
 *
 * Sequence, branch, and fault edges form an acyclic forward graph. Collection
 * loop-backs are the only edges permitted to travel to an earlier depth.
 */
export type EdgeKind = 'sequence' | 'branch' | 'loop-back' | 'fault';

/** Runtime list of valid {@link EdgeKind} values (single source of truth for the validator + schema). */
export const EDGE_KINDS = [
  'sequence',
  'branch',
  'loop-back',
  'fault',
] as const satisfies readonly EdgeKind[];

/** A single node in the flow. */
export interface IntentFlowNode {
  /** Stable identifier, unique within the flow. Referenced by edges and groups. */
  id: string;
  /** Human-readable node label. */
  label: string;
  /** Visual node type — drives the diagram shape. */
  type: IntentNodeType;
  /** Optional natural-language description of what this node intends to accomplish. */
  intent?: string;
}

/** A directed connection between two nodes. */
export interface IntentFlowEdge {
  /** Source node `id`. Must reference an existing node. */
  from: string;
  /** Target node `id`. Must reference an existing node. */
  to: string;
  /** Optional edge label (e.g. a branch condition like "Yes"/"No"). */
  label?: string;
  /** Optional edge classification; defaults to `"sequence"` when omitted. */
  kind?: EdgeKind;
}

/**
 * An explicit grouping of nodes. Makes the grouping rule machine-enforceable
 * instead of implied by layout.
 */
export interface IntentFlowGroup {
  /** Stable identifier, unique within the flow. */
  id: string;
  /** Human-readable description of what the group represents. */
  description: string;
  /** `id`s of member nodes. Each must reference an existing node. */
  memberNodeIds: string[];
}

/**
 * The FlowJam intent chart contract.
 *
 * Nodes **and** edges are typed data. The shape matches what the flow-jam host
 * emits as `PreviewIntentArgs` from the `sfdc_flow__preview_intent` tool call,
 * so the in-memory payload handed to the visualizer is a direct serialization
 * of that tool call.
 */
export interface IntentFlow {
  /** Human-readable diagram title (the Flow's label). */
  flowLabel: string;
  /** Brief description of the entire flow, suitable as alt text. */
  flowDescription?: string;
  /** Which kind of Salesforce Flow this represents. */
  flowType?: FlowType;
  /**
   * Bulleted, plain-English summary of the flow's overall intent (2–6 short
   * bullets). Independent of any per-node metadata; the visualizer can render
   * this alongside the diagram for users who prefer text over the graph.
   */
  intentSummary?: string[];
  /** Flow nodes, in flow order. */
  nodes: IntentFlowNode[];
  /** Directed connections between nodes. */
  edges: IntentFlowEdge[];
  /** Optional node groupings. */
  groups?: IntentFlowGroup[];
}

/**
 * Plugin-owned view state shown before a chat has produced an intent graph.
 * This is deliberately separate from {@link IntentFlow}: an actual flow must
 * still contain a valid, non-empty graph.
 */
export interface FlowIntentEmptyStateData {
  viewState: 'empty';
}

/** Data the FlowIntent plugin can render without changing the IntentFlow contract. */
export type FlowIntentViewData = IntentFlow | FlowIntentEmptyStateData;

/**
 * Recognizes only the exact, inert empty-state sentinel. Avoid reading through
 * accessors/proxies and reject arrays, unusual prototypes, symbols, and extra
 * keys so the sentinel cannot become a second loosely-validated payload shape.
 */
export function isFlowIntentEmptyStateData(value: unknown): value is FlowIntentEmptyStateData {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  try {
    const prototype = Reflect.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      return false;
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length !== 1 || keys[0] !== 'viewState') {
      return false;
    }
    const descriptor = Object.getOwnPropertyDescriptor(value, 'viewState');
    return (
      descriptor !== undefined &&
      descriptor.enumerable === true &&
      'value' in descriptor &&
      descriptor.value === 'empty'
    );
  } catch {
    return false;
  }
}
