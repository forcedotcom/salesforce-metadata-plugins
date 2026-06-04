/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * ============================================================================
 * THIRD-PARTY SOURCE NOTICE — REQUIRED ACKNOWLEDGEMENT
 * ============================================================================
 *
 * This file contains source code derived from Google's "flow-lens" project:
 *   https://github.com/google/flow-lens
 *
 * The flow-lens project is licensed under the Apache License, Version 2.0:
 *   https://www.apache.org/licenses/LICENSE-2.0
 *   Copyright Google LLC.
 *
 * This file MUST NOT be used, copied, modified, redistributed, or otherwise
 * relied upon in its current state without explicit acknowledgement that it
 * incorporates source code from the flow-lens project, and without complying
 * with the terms of the Apache License 2.0 (including retaining this notice
 * and the upstream copyright/attribution). Downstream use is conditioned on
 * that acknowledgement.
 * ============================================================================
 */

/**
 * Flow Node Classifier
 *
 * Single source of truth for mapping a parsed `FlowNode` to its visualization
 * node-type string. These strings are a contract with the UI: `NODE_TYPE_CONFIG`
 * and `FlowNode.tsx` key icons, colors, and shapes off them, so the set of
 * possible return values must not change without updating those consumers.
 */

import { FlowNode } from '../types/FlowMetadata.js';

/**
 * Visualization node-type discriminators.
 */
export type FlowNodeType =
  | 'FlowStart'
  | 'End'
  | 'Assignment'
  | 'Decision'
  | 'CollectionProcessor'
  | 'CustomError'
  | 'ApexPluginCall'
  | 'ActionCall'
  | 'OrchestratedStage'
  | 'RecordUpdate'
  | 'RecordCreate'
  | 'RecordLookup'
  | 'RecordDelete'
  | 'Screen'
  | 'Subflow'
  | 'Loop'
  | 'Wait'
  | 'Transform'
  | 'Step'
  | 'RecordRollback'
  | 'Unknown'
  | string;

/**
 * Determine the visualization node type from a parsed Flow node.
 *
 * Detection is structural and ORDER-DEPENDENT — record operations in
 * particular are disambiguated by which combination of `object`,
 * `inputAssignments`, and `filters` is present, so the sequence of checks
 * below must be preserved.
 */
export function classifyFlowNode(node: FlowNode): FlowNodeType {
  const subtype = node.elementSubtype;
  const n = node as any;

  // Map element subtypes to simplified types
  if (subtype === 'FlowStart' || node.name === 'FLOW_START') {
    return 'FlowStart';
  }
  if (subtype === 'End' || node.name === 'END' || node.name?.startsWith('END_')) {
    return 'End';
  }

  // Check for specific node types (order matters for disambiguation)
  if (n.assignmentItems) {
    return 'Assignment';
  }
  if (n.rules) {
    return 'Decision';
  }
  if (n.collectionProcessorType) {
    return 'CollectionProcessor';
  }
  if (n.customErrorMessages) {
    return 'CustomError';
  }
  if (n.apexClass) {
    return 'ApexPluginCall';
  }
  if (n.actionName) {
    return 'ActionCall';
  }
  if (n.stageSteps) {
    return 'OrchestratedStage';
  }

  // Record operations - order matters for disambiguation
  if (n.object && n.inputAssignments && n.filters) {
    return 'RecordUpdate';
  }
  if (n.object && n.inputAssignments) {
    return 'RecordCreate';
  }
  if (n.object && n.filters) {
    return 'RecordLookup';
  }
  if (n.inputReference) {
    return 'RecordDelete';
  }

  // Check for other types
  if (n.fields) {
    return 'Screen';
  }
  if (n.flowName) {
    return 'Subflow';
  }
  if (n.nextValueConnector) {
    return 'Loop';
  }
  if (n.waitEvents) {
    return 'Wait';
  }
  if (n.dataType) {
    return 'Transform';
  }
  if (n.connectors && Array.isArray(n.connectors)) {
    return 'Step';
  }

  // Check if it's a record rollback by presence of connector only
  if (
    n.connector &&
    !Object.keys(node).some((k) =>
      [
        'assignmentItems',
        'rules',
        'fields',
        'flowName',
        'nextValueConnector',
        'waitEvents',
        'object',
      ].includes(k)
    )
  ) {
    return 'RecordRollback';
  }

  return subtype || 'Unknown';
}
