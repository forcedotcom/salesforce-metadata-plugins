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
 * Flow Node Details
 *
 * Per-node-type extraction of display details, keyed off the canonical
 * `classifyFlowNode` discriminator. Keying off the classifier (rather than an
 * ad-hoc structural if/else chain) keeps detection and formatting in agreement:
 * a node is formatted as exactly the type the rest of the pipeline renders it
 * as.
 *
 * NOTE: The detail/formatting logic is adapted from flow-lens (Apache 2.0). See
 * the THIRD-PARTY SOURCE NOTICE above.
 */

import {
  FlowNode,
  FlowRecordLookup,
  FlowRecordCreate,
  FlowRecordUpdate,
  FlowRecordDelete,
  FlowAssignment,
  FlowDecision,
  FlowActionCall,
  FlowScreen,
  FlowSubflow,
  FlowLoop,
  FlowCustomError,
  FlowOrchestratedStage,
  FlowStart,
  FlowTransform,
  FlowWait,
  FlowApexPluginCall,
  FlowCollectionProcessor,
} from '../types/FlowMetadata.js';
import { classifyFlowNode, FlowNodeType } from './flowNodeClassifier.js';
import { decodeHtmlEntities, valueToString } from './flowFormatting.js';

type DetailFormatter = (node: FlowNode) => Record<string, any>;

function flowStartDetails(node: FlowNode): Record<string, any> {
  const start = node as FlowStart;
  const lines: string[] = [];

  if (start.triggerType) {
    lines.push(`Trigger: ${start.triggerType}`);
  }
  if (start.recordTriggerType) {
    lines.push(`Record Trigger: ${start.recordTriggerType}`);
  }
  if (start.object) {
    lines.push(`Object: ${start.object}`);
  }
  if (start.filters && Array.isArray(start.filters) && start.filters.length > 0) {
    lines.push('Entry Conditions:');
    start.filters.forEach((filter, index) => {
      lines.push(`${index + 1}. ${filter.field} ${filter.operator} ${valueToString(filter.value)}`);
    });
  }
  if (
    start.scheduledPaths &&
    Array.isArray(start.scheduledPaths) &&
    start.scheduledPaths.length > 0
  ) {
    lines.push(`Scheduled Paths: ${start.scheduledPaths.length}`);
    start.scheduledPaths.forEach((path, index) => {
      lines.push(`${index + 1}. ${path.label} (${path.pathType || 'scheduled'})`);
    });
  }

  return { contentLines: lines };
}

function assignmentDetails(node: FlowNode): Record<string, any> {
  const assignment = node as FlowAssignment;
  if (!assignment.assignmentItems) {
    return {};
  }
  return {
    contentLines: assignment.assignmentItems.map((item) => {
      const operator = item.operator === 'Assign' ? '=' : item.operator;
      return `${item.assignToReference} ${operator} ${valueToString(item.value)}`;
    }),
  };
}

function decisionDetails(node: FlowNode): Record<string, any> {
  const decision = node as FlowDecision;
  if (!decision.rules) {
    return {};
  }
  const sections: Array<{ label: string; lines: string[] }> = [];
  for (const rule of decision.rules) {
    const conditions: string[] = [];
    if (rule.conditions) {
      let counter = 1;
      for (const condition of rule.conditions) {
        conditions.push(
          `${counter++}. ${condition.leftValueReference} ${condition.operator} ${valueToString(condition.rightValue)}`
        );
      }
      if (conditions.length > 1 && rule.conditionLogic) {
        conditions.push(`Logic: ${rule.conditionLogic}`);
      }
    }
    sections.push({ label: rule.label, lines: conditions });
  }
  return { sections };
}

function recordLookupDetails(node: FlowNode): Record<string, any> {
  const lookup = node as FlowRecordLookup;
  const lines: string[] = [];

  lines.push(`sObject: ${lookup.object}`);

  // Fields queried
  if (lookup.queriedFields && lookup.queriedFields.length > 0) {
    lines.push('Fields Queried:');
    lines.push(lookup.queriedFields.join(', '));
  } else {
    lines.push('Fields Queried: all');
  }

  // Filter logic and conditions
  lines.push(`Filter Logic: ${lookup.filterLogic || 'and'}`);
  if (lookup.filters && lookup.filters.length > 0) {
    lookup.filters.forEach((filter, index) => {
      lines.push(`${index + 1}. ${filter.field} ${filter.operator} ${valueToString(filter.value)}`);
    });
  }

  // Limit
  if (lookup.getFirstRecordOnly) {
    lines.push('Limit: First Record Only');
  } else if (lookup.limit) {
    lines.push(`Limit: ${lookup.limit}`);
  } else {
    lines.push('Limit: All Records');
  }

  return { contentLines: lines };
}

function recordUpdateDetails(node: FlowNode): Record<string, any> {
  const update = node as FlowRecordUpdate;
  const lines: string[] = [];

  const updateType = update.inputReference ? 'Reference Update' : 'Direct Update';
  const targetLabel = update.inputReference ? update.inputReference : `sObject: ${update.object}`;
  lines.push(`${updateType}: ${targetLabel}`);

  // Filter criteria
  if (update.filters && update.filters.length > 0) {
    lines.push('Filter Criteria:');
    update.filters.forEach((filter, index) => {
      lines.push(`${index + 1}. ${filter.field} ${filter.operator} ${valueToString(filter.value)}`);
    });
  }

  // Field updates
  if (update.inputAssignments && update.inputAssignments.length > 0) {
    lines.push('Field Updates:');
    update.inputAssignments.forEach((assignment) => {
      lines.push(`${assignment.field} = ${valueToString(assignment.value)}`);
    });
  }

  return { contentLines: lines };
}

function recordCreateDetails(node: FlowNode): Record<string, any> {
  const create = node as FlowRecordCreate;
  const lines: string[] = [];

  // Check if it's a reference-based create or field-based
  if (create.inputReference) {
    lines.push(`Create from Reference: ${create.inputReference}`);
    lines.push(`sObject: ${create.object}`);
  } else {
    lines.push(`sObject: ${create.object}`);
  }

  // Show field assignments
  if (
    create.inputAssignments &&
    Array.isArray(create.inputAssignments) &&
    create.inputAssignments.length > 0
  ) {
    lines.push('Field Assignments:');
    create.inputAssignments.forEach((assignment) => {
      lines.push(`${assignment.field} = ${valueToString(assignment.value)}`);
    });
  }

  // Show assigned record ID variable if present
  if (create.assignRecordIdToReference) {
    lines.push(`Assign ID to: ${create.assignRecordIdToReference}`);
  }

  return { contentLines: lines };
}

function recordDeleteDetails(node: FlowNode): Record<string, any> {
  const del = node as FlowRecordDelete;
  const lines: string[] = [];

  if (del.inputReference) {
    lines.push(`Delete Record: ${del.inputReference}`);
    if (del.object) {
      lines.push(`sObject: ${del.object}`);
    }
  } else if (del.object) {
    lines.push(`sObject: ${del.object}`);
  }

  // Show filter criteria if present
  if (del.filters && Array.isArray(del.filters) && del.filters.length > 0) {
    lines.push('Filter Criteria:');
    del.filters.forEach((filter, index) => {
      lines.push(`${index + 1}. ${filter.field} ${filter.operator} ${valueToString(filter.value)}`);
    });
  }

  return { contentLines: lines };
}

function customErrorDetails(node: FlowNode): Record<string, any> {
  const error = node as FlowCustomError;
  if (!error.customErrorMessages || error.customErrorMessages.length === 0) {
    return {};
  }
  return {
    contentLines: error.customErrorMessages.map((msg: any, index: number) => {
      const fieldInfo = msg.isFieldError ? ' (Field Error)' : '';
      const decodedMessage = decodeHtmlEntities(msg.errorMessage);
      return `${index + 1}. ${decodedMessage}${fieldInfo}`;
    }),
  };
}

function orchestratedStageDetails(node: FlowNode): Record<string, any> {
  const stage = node as FlowOrchestratedStage;
  if (!stage.stageSteps || stage.stageSteps.length === 0) {
    return {};
  }
  return {
    contentLines: stage.stageSteps.map(
      (step: any, index: number) => `${index + 1}. ${decodeHtmlEntities(step.label)}`
    ),
  };
}

function actionCallDetails(node: FlowNode): Record<string, any> {
  const action = node as FlowActionCall;
  return {
    actionName: action.actionName,
    actionType: action.actionType,
  };
}

function subflowDetails(node: FlowNode): Record<string, any> {
  const subflow = node as FlowSubflow;
  return { flowName: subflow.flowName };
}

function loopDetails(node: FlowNode): Record<string, any> {
  const loop = node as FlowLoop;
  const details: Record<string, any> = { collectionReference: loop.collectionReference };
  if (loop.iterationOrder) {
    details.iterationOrder = loop.iterationOrder;
  }
  return details;
}

function screenDetails(node: FlowNode): Record<string, any> {
  const screen = node as FlowScreen;
  const lines: string[] = [];

  if (screen.fields && Array.isArray(screen.fields)) {
    lines.push(`Fields: ${screen.fields.length}`);
    screen.fields.forEach((field, index) => {
      const fieldType = field.fieldType || 'Unknown';
      const fieldText = decodeHtmlEntities(field.fieldText || field.name || '');
      lines.push(`${index + 1}. ${fieldText} (${fieldType})`);
    });
  }
  if (screen.helpText) {
    lines.push(`Help: ${decodeHtmlEntities(screen.helpText)}`);
  }

  return lines.length > 0 ? { contentLines: lines } : {};
}

function transformDetails(node: FlowNode): Record<string, any> {
  const transform = node as FlowTransform;
  // Transform is complex - show basic info for now.
  // Future enhancement: show transformation mappings when available in metadata.
  return { contentLines: [`Data Type: ${transform.dataType}`] };
}

function waitDetails(node: FlowNode): Record<string, any> {
  const wait = node as FlowWait;
  const lines: string[] = [];

  if (wait.defaultConnectorLabel) {
    lines.push(`Default: ${wait.defaultConnectorLabel}`);
  }
  if (wait.waitEvents && Array.isArray(wait.waitEvents) && wait.waitEvents.length > 0) {
    lines.push('Wait Events:');
    wait.waitEvents.forEach((event, index) => {
      lines.push(`${index + 1}. ${event.label} (${event.eventType})`);
    });
  }

  return lines.length > 0 ? { contentLines: lines } : {};
}

function apexPluginCallDetails(node: FlowNode): Record<string, any> {
  const apexCall = node as FlowApexPluginCall;
  return { apexClass: apexCall.apexClass };
}

function collectionProcessorDetails(node: FlowNode): Record<string, any> {
  const processor = node as FlowCollectionProcessor;
  return {
    contentLines: [
      `Type: ${processor.collectionProcessorType}`,
      `Collection: ${processor.collectionReference}`,
    ],
  };
}

/**
 * Registry of detail formatters by node type. Types absent from this map
 * (End, Step, RecordRollback, Unknown) carry no extra display details.
 */
const DETAIL_FORMATTERS: Partial<Record<FlowNodeType, DetailFormatter>> = {
  FlowStart: flowStartDetails,
  Assignment: assignmentDetails,
  Decision: decisionDetails,
  RecordLookup: recordLookupDetails,
  RecordUpdate: recordUpdateDetails,
  RecordCreate: recordCreateDetails,
  RecordDelete: recordDeleteDetails,
  CustomError: customErrorDetails,
  OrchestratedStage: orchestratedStageDetails,
  ActionCall: actionCallDetails,
  Subflow: subflowDetails,
  Loop: loopDetails,
  Screen: screenDetails,
  Transform: transformDetails,
  Wait: waitDetails,
  ApexPluginCall: apexPluginCallDetails,
  CollectionProcessor: collectionProcessorDetails,
};

/**
 * Extract display details for a node, dispatching on its classified type.
 */
export function extractNodeDetails(node: FlowNode): Record<string, any> {
  const formatter = DETAIL_FORMATTERS[classifyFlowNode(node)];
  return formatter ? formatter(node) : {};
}
