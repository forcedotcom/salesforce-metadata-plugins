/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow Metadata Types
 *
 * The structural Salesforce Flow metadata types are sourced from the official
 * `@salesforce/types` package (re-exported below). The remaining types in this
 * file are visualization-specific (React Flow nodes/edges, the parser's working
 * `ParsedFlow`, and the plugin's `FlowMetadata` output) and have no equivalent
 * in `@salesforce/types`, so they stay local.
 */

// Re-export the official Salesforce Flow metadata types so the rest of the
// plugin continues to import structural types from this single module.
export type {
  Flow,
  FlowStart,
  FlowConnector,
  FlowScheduledPath,
  FlowAssignment,
  FlowAssignmentItem,
  FlowDecision,
  FlowRule,
  FlowCondition,
  FlowRecordLookup,
  FlowRecordCreate,
  FlowRecordUpdate,
  FlowRecordDelete,
  FlowRecordFilter,
  FlowInputFieldAssignment,
  FlowActionCall,
  FlowActionCallInputParameter,
  FlowActionCallOutputParameter,
  FlowScreen,
  FlowScreenField,
  FlowSubflow,
  FlowSubflowInputAssignment,
  FlowLoop,
  FlowWait,
  FlowWaitEvent,
  FlowStep,
  FlowApexPluginCall,
  FlowCollectionProcessor,
  FlowTransform,
  FlowRecordRollback,
  FlowCustomError,
  FlowCustomErrorMessage,
  FlowOrchestratedStage,
  FlowStageStep,
  FlowElementReferenceOrValue,
  FlowVariable,
  FlowFormula,
  FlowConstant,
  FlowTextTemplate,
  FlowChoice,
  FlowDynamicChoiceSet,
  FlowStage,
} from '@salesforce/types/metadata';

// Structural types referenced by the local visualization types below
// (`FlowResources` and `ParsedFlow`) must also be imported into module scope —
// a re-export alone does not bind them as local names.
import type {
  FlowStart,
  FlowAssignment,
  FlowDecision,
  FlowRecordLookup,
  FlowRecordCreate,
  FlowRecordUpdate,
  FlowRecordDelete,
  FlowActionCall,
  FlowScreen,
  FlowSubflow,
  FlowLoop,
  FlowWait,
  FlowStep,
  FlowApexPluginCall,
  FlowCollectionProcessor,
  FlowTransform,
  FlowRecordRollback,
  FlowCustomError,
  FlowOrchestratedStage,
  FlowVariable,
  FlowFormula,
  FlowConstant,
  FlowTextTemplate,
  FlowChoice,
  FlowDynamicChoiceSet,
  FlowStage,
} from '@salesforce/types/metadata';

/**
 * React Flow node data for visualization
 */
export interface FlowNodeData {
  label: string;
  type: string;
  elementSubtype: string;
  description?: string;
  details?: Record<string, any>;
  icon?: string;
  /** Whether this node is collapsed (for future expand/collapse support) */
  isCollapsed?: boolean;
  /** Group ID this node belongs to (for future grouping support) */
  groupId?: string;
}

/**
 * React Flow node for visualization
 */
export interface ReactFlowNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: FlowNodeData;
}

/**
 * React Flow edge for visualization
 */
export interface ReactFlowEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  type?: string;
  animated?: boolean;
  sourceHandle?: string;
  markerEnd?: {
    type: string;
    color?: string;
  };
  style?: Record<string, any>;
}

/**
 * Flow Resources (non-node elements)
 */
export interface FlowResources {
  variables?: FlowVariable[];
  formulas?: FlowFormula[];
  constants?: FlowConstant[];
  textTemplates?: FlowTextTemplate[];
  choices?: FlowChoice[];
  dynamicChoiceSets?: FlowDynamicChoiceSet[];
  stages?: FlowStage[];
}

/**
 * Flow Properties (flow-level metadata)
 */
export interface FlowProperties {
  label?: string;
  description?: string;
  processType?: string;
  apiVersion?: number;
  /** Record-triggered flow settings */
  triggerType?: string;
  recordTriggerType?: string;
  triggerObject?: string;
  /** Other flow settings */
  runInMode?: string;
  interviewLabel?: string;
  startElementReference?: string;
}

/**
 * Parsed Flow structure ready for visualization
 */
export interface FlowMetadata {
  /** Original file path */
  filePath: string;
  /** Flow API name */
  name: string;
  /** Flow display label */
  label?: string;
  /** Flow description */
  description?: string;
  /** Flow process type (AutoLaunchedFlow, Flow, etc.) */
  processType?: string;
  /** API version */
  apiVersion?: number;
  /** React Flow nodes for canvas rendering */
  nodes: ReactFlowNode[];
  /** React Flow edges for canvas rendering */
  edges: ReactFlowEdge[];
  /** Flow resources (variables, formulas, constants, etc.) */
  resources: FlowResources;
  /** Flow properties (flow-level metadata) */
  properties: FlowProperties;
  /** Additional metadata */
  metadata: {
    /** Node count */
    nodeCount: number;
    /** Transition count */
    transitionCount: number;
    /** Parse timestamp */
    parsedAt: string;
  };
}

/**
 * Visualization node used throughout the diagram pipeline.
 *
 * This is intentionally distinct from `@salesforce/types`' `FlowNode`: the
 * parser guarantees a stable `name` (used as the node-map key) and `label`,
 * positions every node, and synthesizes START/END marker nodes that are not
 * real Flow metadata. `elementSubtype` is a plain string here because the
 * parser overloads it with visualization markers ('FlowStart', 'End') that are
 * outside the official `FlowElementSubtype` enum.
 */
export interface FlowNode {
  name?: string;
  label?: string;
  locationX: number;
  locationY: number;
  elementSubtype?: string;
  description?: string;
}

/**
 * Transition between two nodes (for diagram generation)
 */
export interface Transition {
  from: string;
  to: string;
  fault: boolean;
  label?: string;
}

/**
 * Parsed Flow structure used internally by the parser
 */
export interface ParsedFlow {
  label?: string;
  fullName?: string;
  processType?: string;
  description?: string;
  apiVersion?: number;
  start?: FlowStart;
  assignments?: FlowAssignment[];
  decisions?: FlowDecision[];
  recordLookups?: FlowRecordLookup[];
  recordCreates?: FlowRecordCreate[];
  recordUpdates?: FlowRecordUpdate[];
  recordDeletes?: FlowRecordDelete[];
  actionCalls?: FlowActionCall[];
  screens?: FlowScreen[];
  subflows?: FlowSubflow[];
  loops?: FlowLoop[];
  waits?: FlowWait[];
  steps?: FlowStep[];
  apexPluginCalls?: FlowApexPluginCall[];
  collectionProcessors?: FlowCollectionProcessor[];
  transforms?: FlowTransform[];
  recordRollbacks?: FlowRecordRollback[];
  customErrors?: FlowCustomError[];
  orchestratedStages?: FlowOrchestratedStage[];
  variables?: FlowVariable[];
  formulas?: FlowFormula[];
  constants?: FlowConstant[];
  textTemplates?: FlowTextTemplate[];
  choices?: FlowChoice[];
  dynamicChoiceSets?: FlowDynamicChoiceSet[];
  stages?: FlowStage[];
  transitions?: Transition[];
  nameToNode?: Map<string, FlowNode>;
}
