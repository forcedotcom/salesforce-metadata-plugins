/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow data types.
 *
 * Two families live here:
 *  - The **parser** types (`FlowModel`, `FlowNode`, `FlowEdge`, …) — the shape
 *    `FlowParser` produces from `.flow-meta.xml`. `FlowModel` is the plugin's
 *    `TData`.
 *  - The **view** types (`FlowModelView`, `FlowNodeView`, …) — the shape the
 *    renderer consumes. They mirror the parser types but relax several fields to
 *    optional so the renderer can also accept synthetic/derived models (e.g. the
 *    collapsed-group summary node uses the extra `'group'` kind).
 *
 * A single `FlowNodeKind` (which includes the renderer-only `'group'` value)
 * serves both families.
 */

/**
 * Canonical node kinds for a Salesforce Flow, mirroring the element palette
 * shown in Flow Builder. `start` and `end` are synthetic bookends the parser
 * always injects so the graph reads top-to-bottom like the real canvas.
 * `group` is a renderer-only synthetic kind: a collapsed 264 canvas group
 * rendered as a single summary card.
 */
export type FlowNodeKind =
  | 'start'
  | 'end'
  | 'screen'
  | 'action'
  | 'apexAction'
  | 'apexPluginCall'
  | 'emailAction'
  | 'externalCallout'
  | 'routeWork'
  | 'addScreenPop'
  | 'addSkillRequirement'
  | 'checkAvailability'
  | 'setScreenProperty'
  | 'assignment'
  | 'addPromptInstructions'
  | 'decision'
  | 'loop'
  | 'recordCreate'
  | 'recordLookup'
  | 'recordUpdate'
  | 'recordDelete'
  | 'recordRollback'
  | 'subflow'
  | 'wait'
  | 'collectionProcessor'
  | 'collectionSort'
  | 'transform'
  | 'customError'
  | 'stage'
  | 'interactiveStep'
  | 'managedContentStep'
  /** Synthetic node: a collapsed 264 canvas group rendered as a summary card. */
  | 'group';

/* --------------------------- Parser model types --------------------------- */

/**
 * A step inside a Flow Orchestrator stage (`<stageSteps>`). Rendered as a row
 * on the stage container card. The `stepSubtype` drives the row icon (interactive
 * vs background step) and the assignee/action-name context surfaces on hover.
 */
export interface FlowStageStep {
  /** API name (`<name>`). */
  name: string;
  /** Display label; falls back to `name` when the XML label is absent. */
  label: string;
  /** Referenced action (`<actionName>`) — the automated call the step invokes. */
  actionName?: string;
  /** Raw `<actionType>` (e.g. `stepInteractive`, `stepBackground`). */
  actionType?: string;
  /** Raw `<stepSubtype>` (e.g. `interactiveStep`, `backgroundStep`) — drives the row icon. */
  stepSubtype?: string;
}

/** One label/value pair inside a detail group (e.g. "Object" → "Account"). */
export interface FlowDetailRow {
  label: string;
  value: string;
}

/**
 * A titled group of detail rows for an element (e.g. "Filters", "Assignments",
 * "Input Parameters"). The renderer shows these behind progressive disclosure
 * so the card stays compact but every configured detail is reachable. `note`
 * carries a graceful fallback message for shapes we can't fully destructure
 * (e.g. complex Transform mappings).
 */
export interface FlowDetailGroup {
  title: string;
  rows?: FlowDetailRow[];
  note?: string;
}

export interface FlowNode {
  /** API name (`<name>`); synthetic nodes use `FLOW_START` / `FLOW_END`. */
  id: string;
  kind: FlowNodeKind;
  /** Human label (`<label>`) falling back to the API name. */
  label: string;
  /** Short type word shown on the node chrome, e.g. "Get Records". */
  typeLabel: string;
  /**
   * Raw-style metadata type word shown as the node subtitle in the designer
   * view (e.g. "ActionCall", "RecordCreate", "Screen", "FlowStart").
   */
  metaTypeLabel: string;
  /** Optional one-line detail (object queried, subflow name, etc.). */
  detail?: string;
  description?: string;
  /**
   * Full, structured element configuration grouped for progressive disclosure.
   * Empty for synthetic Start/End nodes.
   */
  details: FlowDetailGroup[];
  /**
   * True when the element's label looks auto-generated (missing, equal to the
   * API name, or the API name is just a humanized echo of the label).
   */
  autoLabel: boolean;
  /**
   * Designer coordinates from the Flow XML (`<locationX>`/`<locationY>`), when
   * present. Undefined for autolaunched flows authored without the free-form
   * designer (the renderer falls back to auto layout).
   */
  locationX?: number;
  locationY?: number;
  /**
   * Group this element belongs to (`<group>`/groupType, gated `ALC_GENERIC_GROUP`,
   * GA 264). Undefined when the element is ungrouped. The exact metadata tag is
   * still in flux upstream, so the parser reads it defensively.
   */
  groupId?: string;
  /**
   * For Flow Orchestrator stage nodes (`kind: 'stage'`): the ordered list of
   * steps this stage contains. Populated only when the source `<stages>` element
   * carried `<stageSteps>` children — plain orchestrator stages authored as
   * resources have no steps and remain absent from the canvas.
   */
  steps?: FlowStageStep[];
}

export interface FlowEdge {
  from: string;
  to: string;
  /** Branch label — decision outcome name, loop branch, fault path, etc. */
  label?: string;
  /** True for the decision default outcome / loop "after last" branch. */
  isDefault?: boolean;
  /** True for fault connectors (`<faultConnector>`). */
  isFault?: boolean;
  /**
   * Flow Builder's Auto-Layout Canvas "Go To" reference: a connector whose
   * `<isGoTo>` is `true` jumps to an already-placed element instead of pulling
   * it into this branch's subtree. The renderer draws it as an inline
   * `→ Target` text arrow at the source's exit slot, and layout excludes it
   * from parent selection so the target stays where its structural parent
   * placed it.
   */
  isGoTo?: boolean;
}

export interface FlowVariable {
  name: string;
  dataType: string;
  isCollection: boolean;
  isInput: boolean;
  isOutput: boolean;
}

/**
 * Flow Builder's Toolbox groups resources into categories that don't map 1:1
 * to XML tags — variables are sub-grouped by their datatype shape, and some
 * entries (automatic element outputs, decision outcomes) are *synthesized* from
 * other elements rather than declared as standalone resources. We mirror that
 * taxonomy so the panel can reproduce the Toolbox.
 */
export type FlowResourceCategory =
  | 'apexVariable' // <variables> with an Apex dataType (Apex-Defined Variables)
  | 'collectionVariable' // <variables> with isCollection=true
  | 'recordVariable' // <variables> bound to an SObject (Record Single/Collection)
  | 'variable' // primitive <variables>
  | 'constant'
  | 'formula'
  | 'choice'
  | 'textTemplate'
  | 'stage'
  | 'actionOutput' // auto-stored output of an action/subflow (storeOutputAutomatically)
  | 'recordOutput' // auto-stored output of a Get/Create/Update Records element
  | 'decisionOutcome'; // each decision rule is a referenceable outcome resource

export interface FlowResource {
  name: string;
  category: FlowResourceCategory;
  /** Type/shape hint (e.g. "Text", "Account", apex class name). */
  dataType?: string;
  /** Secondary line (e.g. "from Create Contact", "Boolean"). */
  detail?: string;
}

/** A `<formulas>` resource — surfaced in the designer's Resources/Formulas list. */
export interface FlowFormula {
  name: string;
  dataType?: string;
  expression?: string;
}

/** A `<constants>` resource. */
export interface FlowConstant {
  name: string;
  dataType?: string;
  value?: string;
}

/** A `<choices>` / `<dynamicChoiceSets>` resource (screen picklist sources). */
export interface FlowChoice {
  name: string;
  dataType?: string;
  /** 'choice' for static `<choices>`, 'dynamic' for record-backed sets. */
  kind: 'choice' | 'dynamic';
}

/** A `<textTemplates>` / `<stages>` resource, kept generic for the panel. */
export interface FlowNamedResource {
  name: string;
  detail?: string;
}

/**
 * The flow's Start element configuration. Flow Builder shows this on-canvas.
 * `triggerType`/`object`/`recordTriggerType` are only set for record/schedule-
 * triggered flows.
 */
export interface FlowStartConfig {
  triggerType?: string;
  object?: string;
  recordTriggerType?: string;
  schedule?: { frequency?: string; startDate?: string; startTime?: string };
  filterLogic?: string;
  filters: FlowDetailRow[];
}

/**
 * A canvas group (`ALC_GENERIC_GROUP`, GA 264). `memberIds` lists the elements
 * it contains so the renderer can draw the stacked container + summary count.
 */
export interface FlowGroup {
  id: string;
  label: string;
  groupType?: string;
  memberIds: string[];
}

export interface FlowModel {
  flowName: string;
  label: string;
  processType?: string;
  status?: string;
  description?: string;
  apiVersion?: string;
  /** `<interviewLabel>` — shown in the designer's Flow Properties panel. */
  interviewLabel?: string;
  /**
   * `CanvasMode` from `<processMetadataValues>` — `AUTO_LAYOUT_CANVAS` or
   * `FREE_FORM_CANVAS`.
   */
  canvasMode?: 'AUTO_LAYOUT_CANVAS' | 'FREE_FORM_CANVAS';
  start: FlowStartConfig;
  nodes: FlowNode[];
  edges: FlowEdge[];
  variables: FlowVariable[];
  formulas: FlowFormula[];
  constants: FlowConstant[];
  choices: FlowChoice[];
  textTemplates: FlowNamedResource[];
  stages: FlowNamedResource[];
  /**
   * The full Toolbox resource list, categorized the way Flow Builder presents
   * it — including synthesized entries (element auto-outputs, decision
   * outcomes) that aren't standalone XML resources.
   */
  resources: FlowResource[];
  groups: FlowGroup[];
  /**
   * True when at least one element carried `<locationX>`/`<locationY>` coords,
   * meaning the flow can be drawn in its authored ("Original") layout.
   */
  hasDesignerCoordinates: boolean;
  /** Exact `.flow-meta.xml` contents consumed by the reusable canvas translator. */
  sourceXml: string;
  sourcePath: string;
  metadata: {
    nodeCount: number;
    edgeCount: number;
    decisionCount: number;
  };
}

/* ----------------------------- View model types ---------------------------- */

/**
 * View types mirror the parser types with two exceptions:
 *  - `FlowNodeView` carries an extra `groupConnections` field populated when
 *    the collapse transform synthesizes a `kind: 'group'` summary node.
 *  - `FlowEdgeView` carries `isFaultStub` set by the collapse transform when a
 *    fault path is collapsed.
 *
 * The remaining view types are structurally identical to their parser twins;
 * they are aliased so downstream code can keep its historical import names
 * without maintaining two parallel families that drift.
 */

export type FlowDetailRowView = FlowDetailRow;
export type FlowDetailGroupView = FlowDetailGroup;
export type FlowVariableView = FlowVariable;
export type FlowFormulaView = FlowFormula;
export type FlowConstantView = FlowConstant;
export type FlowChoiceView = FlowChoice;
export type FlowNamedResourceView = FlowNamedResource;
export type FlowStartConfigView = FlowStartConfig;
export type FlowGroupView = FlowGroup;
export type FlowResourceCategoryView = FlowResourceCategory;
export type FlowResourceView = FlowResource;

export type FlowNodeView = FlowNode & {
  /**
   * For a synthetic collapsed-group summary node (`kind: 'group'`): how many
   * connections cross the group boundary. Drives the "N incoming, M outgoing
   * connections" line on the collapsed container. Never set on real elements.
   */
  groupConnections?: { incoming: number; outgoing: number };
};

export type FlowEdgeView = FlowEdge & {
  /**
   * View-only flag set by the collapse transform when a fault path is collapsed:
   * the fault edge is retained (so its "Fault" badge stays on the canvas as a
   * short dashed stub off the source), but its target and downstream subtree are
   * hidden. Never emitted by the parser — purely a render marker.
   */
  isFaultStub?: boolean;
};

export type FlowModelView = Omit<FlowModel, 'nodes' | 'edges'> & {
  nodes: FlowNodeView[];
  edges: FlowEdgeView[];
};
