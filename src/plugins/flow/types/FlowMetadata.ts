/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow Metadata Types
 *
 * TypeScript definitions for Salesforce Flow metadata XML structure.
 * Adapted from flow-lens to focus on visualization requirements.
 */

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
 * Base flow node with common properties
 */
export interface FlowNode {
  name: string;
  label: string;
  locationX: number;
  locationY: number;
  elementSubtype: string;
  description?: string;
}

/**
 * Flow connector - links between nodes
 */
export interface FlowConnector {
  targetReference: string;
  isGoTo?: boolean;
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
 * Flow Start node
 */
export interface FlowStart extends FlowNode {
  connector?: FlowConnector;
  scheduledPaths?: FlowScheduledPath[];
  filters?: FlowRecordFilter[];
  object?: string;
  recordTriggerType?: string;
  triggerType?: string;
}

/**
 * Flow Assignment node
 */
export interface FlowAssignment extends FlowNode {
  assignmentItems?: FlowAssignmentItem[];
  connector?: FlowConnector;
}

export interface FlowAssignmentItem {
  assignToReference: string;
  operator: string;
  value: FlowElementReferenceOrValue;
}

/**
 * Flow Decision node
 */
export interface FlowDecision extends FlowNode {
  defaultConnector?: FlowConnector;
  defaultConnectorLabel?: string;
  rules?: FlowRule[];
}

export interface FlowRule {
  name: string;
  label: string;
  conditionLogic?: string;
  conditions?: FlowCondition[];
  connector?: FlowConnector;
}

export interface FlowCondition {
  leftValueReference: string;
  operator: string;
  rightValue: FlowElementReferenceOrValue;
}

/**
 * Flow Record Lookup node
 */
export interface FlowRecordLookup extends FlowNode {
  connector?: FlowConnector;
  faultConnector?: FlowConnector;
  object: string;
  filters?: FlowRecordFilter[];
  filterLogic?: string;
  queriedFields?: string[];
  getFirstRecordOnly?: boolean;
  limit?: number;
  storeOutputAutomatically?: boolean;
}

export interface FlowRecordFilter {
  field: string;
  operator: string;
  value: FlowElementReferenceOrValue;
}

/**
 * Flow Record Create node
 */
export interface FlowRecordCreate extends FlowNode {
  connector?: FlowConnector;
  faultConnector?: FlowConnector;
  object: string;
  inputAssignments?: FlowInputFieldAssignment[];
  inputReference?: string;
  assignRecordIdToReference?: string;
}

/**
 * Flow Record Update node
 */
export interface FlowRecordUpdate extends FlowNode {
  connector?: FlowConnector;
  faultConnector?: FlowConnector;
  object: string;
  filters?: FlowRecordFilter[];
  inputAssignments?: FlowInputFieldAssignment[];
  inputReference?: string;
}

/**
 * Flow Record Delete node
 */
export interface FlowRecordDelete extends FlowNode {
  connector?: FlowConnector;
  faultConnector?: FlowConnector;
  object?: string;
  inputReference?: string;
  filters?: FlowRecordFilter[];
}

export interface FlowInputFieldAssignment {
  field: string;
  value: FlowElementReferenceOrValue;
}

/**
 * Flow Action Call node
 */
export interface FlowActionCall extends FlowNode {
  actionName: string;
  actionType: string;
  connector?: FlowConnector;
  faultConnector?: FlowConnector;
  inputParameters?: FlowActionCallInputParameter[];
  outputParameters?: FlowActionCallOutputParameter[];
}

export interface FlowActionCallInputParameter {
  name: string;
  value: FlowElementReferenceOrValue;
}

export interface FlowActionCallOutputParameter {
  assignToReference: string;
  name: string;
}

/**
 * Flow Screen node
 */
export interface FlowScreen extends FlowNode {
  connector?: FlowConnector;
  fields?: FlowScreenField[];
  helpText?: string;
}

export interface FlowScreenField {
  name: string;
  fieldType: string;
  fieldText?: string;
}

/**
 * Flow Subflow node
 */
export interface FlowSubflow extends FlowNode {
  connector?: FlowConnector;
  flowName: string;
  inputAssignments?: FlowSubflowInputAssignment[];
}

export interface FlowSubflowInputAssignment {
  name: string;
  value: FlowElementReferenceOrValue;
}

/**
 * Flow Loop node
 */
export interface FlowLoop extends FlowNode {
  connector?: FlowConnector;
  nextValueConnector?: FlowConnector;
  noMoreValuesConnector?: FlowConnector;
  collectionReference?: string;
  iterationOrder?: string;
}

/**
 * Flow Wait node
 */
export interface FlowWait extends FlowNode {
  defaultConnector?: FlowConnector;
  defaultConnectorLabel?: string;
  faultConnector?: FlowConnector;
  waitEvents?: FlowWaitEvent[];
}

export interface FlowWaitEvent {
  name: string;
  label: string;
  connector?: FlowConnector;
  eventType: string;
}

/**
 * Flow Step node
 */
export interface FlowStep extends FlowNode {
  connectors?: FlowConnector[];
}

/**
 * Flow Apex Plugin Call node
 */
export interface FlowApexPluginCall extends FlowNode {
  apexClass: string;
  connector?: FlowConnector;
  faultConnector?: FlowConnector;
}

/**
 * Flow Collection Processor node
 */
export interface FlowCollectionProcessor extends FlowNode {
  connector?: FlowConnector;
  collectionProcessorType: string;
  collectionReference: string;
}

/**
 * Flow Transform node
 */
export interface FlowTransform extends FlowNode {
  connector?: FlowConnector | FlowConnector[];
  dataType: string;
}

/**
 * Flow Record Rollback node
 */
export interface FlowRecordRollback extends FlowNode {
  connector: FlowConnector;
}

/**
 * Flow Custom Error node
 */
export interface FlowCustomError extends FlowNode {
  connector: FlowConnector;
  customErrorMessages?: FlowCustomErrorMessage[];
}

export interface FlowCustomErrorMessage {
  errorMessage: string;
  isFieldError: boolean;
}

/**
 * Flow Orchestrated Stage node
 */
export interface FlowOrchestratedStage extends FlowNode {
  connector?: FlowConnector;
  stageSteps?: FlowStageStep[];
}

export interface FlowStageStep {
  actionName: string;
  actionType: string;
  label: string;
}

/**
 * Flow Scheduled Path
 */
export interface FlowScheduledPath {
  name: string;
  connector: FlowConnector;
  label: string;
  pathType?: string;
  offsetNumber?: string;
  offsetUnit?: string;
  timeSource?: string;
}

/**
 * Flow Element Reference or Value
 */
export interface FlowElementReferenceOrValue {
  stringValue?: string;
  elementReference?: string;
  booleanValue?: string;
  numberValue?: string;
  dateValue?: string;
  dateTimeValue?: string;
  formulaExpression?: string;
}

/**
 * Flow Variable
 */
export interface FlowVariable {
  name: string;
  dataType: string;
  isCollection?: boolean;
  isInput?: boolean;
  isOutput?: boolean;
  objectType?: string;
  value?: FlowElementReferenceOrValue;
}

/**
 * Flow Formula
 */
export interface FlowFormula {
  name: string;
  dataType: string;
  expression: string;
  scale?: number;
}

/**
 * Flow Constant
 */
export interface FlowConstant {
  name: string;
  dataType: string;
  value: FlowElementReferenceOrValue;
}

/**
 * Flow Text Template
 */
export interface FlowTextTemplate {
  name: string;
  text: string;
  isViewedAsPlainText?: boolean;
}

/**
 * Flow Choice
 */
export interface FlowChoice {
  name: string;
  choiceText: string;
  dataType: string;
  value?: FlowElementReferenceOrValue;
}

/**
 * Flow Dynamic Choice Set
 */
export interface FlowDynamicChoiceSet {
  name: string;
  dataType: string;
  displayField?: string;
  object?: string;
  picklistField?: string;
  picklistObject?: string;
  sortField?: string;
  sortOrder?: string;
}

/**
 * Flow Stage (for Path flows)
 */
export interface FlowStage {
  name: string;
  label: string;
  isActive: boolean;
  stageOrder: number;
}

/**
 * Root Flow definition from XML
 */
export interface Flow {
  label?: string;
  fullName?: string;
  processType?: string;
  description?: string;
  apiVersion?: number;
  runInMode?: string;
  interviewLabel?: string;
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
