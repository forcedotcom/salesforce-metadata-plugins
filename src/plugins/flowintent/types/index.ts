/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Re-exports for the vendored IntentFlow contract. Consumers in this package
 * should import from `./types` (or a relative path to it) rather than reach
 * into the individual files, so a future re-publish of the contract package
 * can flip this barrel back to a single `export * from '@salesforce/...';` in
 * one place.
 */

export {
  FLOW_INTENT_PLUGIN_ID,
  FLOW_TYPES,
  INTENT_NODE_TYPES,
  EDGE_KINDS,
  type FlowType,
  type EdgeKind,
  type IntentNodeType,
  type IntentFlowNode,
  type IntentFlowEdge,
  type IntentFlowGroup,
  type IntentFlow,
  type FlowIntentEmptyStateData,
  type FlowIntentViewData,
  isFlowIntentEmptyStateData,
} from './IntentFlow.js';

export {
  validateIntentFlow,
  isIntentFlow,
  assertIntentFlow,
  IntentFlowValidationFailure,
  type IntentFlowValidationError,
  type IntentFlowValidationResult,
} from './validateIntentFlow.js';
export {
  analyzeIntentFlowGraph,
  hasDirectedPath,
  type IntentFlowGraphAnalysis,
  type IntentFlowGraphEdge,
} from './analyzeIntentFlowGraph.js';
