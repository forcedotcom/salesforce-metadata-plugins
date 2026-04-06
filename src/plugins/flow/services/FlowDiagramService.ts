/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow Diagram Service
 *
 * Converts parsed Flow metadata to React Flow nodes and edges for canvas visualization.
 */

import {
  ParsedFlow,
  ReactFlowNode,
  ReactFlowEdge,
  FlowNode,
  Transition,
  FlowNodeData,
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

/**
 * Icon mapping for different flow node types
 */
const NODE_ICONS: Record<string, string> = {
  FlowStart: '▶️',
  Assignment: '📝',
  Decision: '🔹',
  RecordLookup: '🔍',
  RecordCreate: '➕',
  RecordUpdate: '✏️',
  RecordDelete: '🗑️',
  ActionCall: '⚡',
  Screen: '💻',
  Subflow: '🔀',
  Loop: '🔄',
  Wait: '⏳',
  End: '⏹️',
};

/**
 * Color mapping for different flow node types (matching flow-lens)
 * Pink: #F9548A - Data operations (Record CRUD)
 * Orange: #DD7A00 - Logic and control (Assignment, Decision, Loop)
 * Navy: #344568 - Code execution (Actions, Subflows, Orchestration)
 * Blue: #1B96FF - User interaction (Screens)
 */
const NODE_COLORS: Record<string, string> = {
  FlowStart: '#10b981', // green (start indicator)
  Assignment: '#DD7A00', // orange
  Decision: '#DD7A00', // orange
  Loop: '#DD7A00', // orange
  RecordLookup: '#F9548A', // pink
  RecordCreate: '#F9548A', // pink
  RecordUpdate: '#F9548A', // pink
  RecordDelete: '#F9548A', // pink
  RecordRollback: '#F9548A', // pink
  ActionCall: '#344568', // navy
  ApexPluginCall: '#344568', // navy
  Subflow: '#344568', // navy
  OrchestratedStage: '#344568', // navy
  CustomError: '#344568', // navy
  Screen: '#1B96FF', // blue
  CollectionProcessor: '#6b7280', // gray (none)
  Transform: '#6b7280', // gray (none)
  Wait: '#6b7280', // gray (none)
  Step: '#6b7280', // gray (none)
  End: '#6b7280', // gray
};

/**
 * Service to convert Flow metadata to React Flow format
 */
export class FlowDiagramService {
  /**
   * Decode HTML entities in a string
   */
  private decodeHtmlEntities(text: string): string {
    if (!text || typeof text !== 'string') {
      return text;
    }

    const entities: Record<string, string> = {
      '&lt;': '<',
      '&gt;': '>',
      '&amp;': '&',
      '&quot;': '"',
      '&#39;': "'",
      '&apos;': "'",
      '&#x2F;': '/',
      '&#x27;': "'",
      '&#x60;': '`',
      '&nbsp;': ' ',
    };

    return text.replace(/&[a-z]+;|&#[0-9]+;|&#x[0-9a-f]+;/gi, (match) => {
      return entities[match] || match;
    });
  }

  /**
   * Generate React Flow nodes and edges from parsed flow
   */
  generateDiagram(parsedFlow: ParsedFlow): {
    nodes: ReactFlowNode[];
    edges: ReactFlowEdge[];
  } {
    const nodes: ReactFlowNode[] = [];
    const edges: ReactFlowEdge[] = [];

    // Convert all flow nodes to React Flow nodes
    if (parsedFlow.nameToNode) {
      for (const [name, node] of parsedFlow.nameToNode.entries()) {
        nodes.push(this.convertToReactFlowNode(node, name));
      }
    }

    // Convert all transitions to React Flow edges
    if (parsedFlow.transitions) {
      for (let i = 0; i < parsedFlow.transitions.length; i++) {
        const transition = parsedFlow.transitions[i];
        edges.push(this.convertToReactFlowEdge(transition, i));
      }
    }

    return { nodes, edges };
  }

  /**
   * Convert a Flow node to React Flow node
   */
  private convertToReactFlowNode(node: FlowNode, name: string): ReactFlowNode {
    const nodeType = this.getNodeType(node);
    const icon = NODE_ICONS[nodeType] || '';
    const details = this.extractNodeDetails(node);

    const data: FlowNodeData = {
      label: this.decodeHtmlEntities(node.label || name),
      type: nodeType,
      elementSubtype: node.elementSubtype,
      description: node.description ? this.decodeHtmlEntities(node.description) : undefined,
      details,
      icon,
    };

    return {
      id: name,
      type: 'flowNode', // Custom node type for styling
      position: {
        x: node.locationX || 0,
        y: node.locationY || 0,
      },
      data,
    };
  }

  /**
   * Convert a Transition to React Flow edge
   */
  private convertToReactFlowEdge(transition: Transition, index: number): ReactFlowEdge {
    const edgeId = `edge-${transition.from}-${transition.to}-${index}`;
    const edgeLabel = transition.label || '';
    const isFault = transition.fault;

    return {
      id: edgeId,
      source: transition.from,
      target: transition.to,
      label: edgeLabel,
      // Use smoothstep for fault paths to allow side positioning
      type: 'smoothstep',
      animated: isFault,
      // Fault paths exit from the right side, normal paths from bottom
      sourceHandle: isFault ? 'fault' : undefined,
      markerEnd: {
        type: 'arrowclosed',
        color: isFault ? '#ef4444' : '#6b7280',
      },
      style: isFault
        ? {
            stroke: '#ef4444',
            strokeWidth: 2,
            strokeDasharray: '5,5',
          }
        : {
            stroke: '#6b7280',
            strokeWidth: 2,
          },
    };
  }

  /**
   * Get node type from Flow node
   */
  private getNodeType(node: FlowNode): string {
    const subtype = node.elementSubtype;

    // Map element subtypes to simplified types
    if (subtype === 'FlowStart' || node.name === 'FLOW_START') {
      return 'FlowStart';
    }
    if (subtype === 'End' || node.name === 'END' || node.name.startsWith('END_')) {
      return 'End';
    }

    // Check for specific node types (order matters for disambiguation)
    if ((node as any).assignmentItems) {
      return 'Assignment';
    }
    if ((node as any).rules) {
      return 'Decision';
    }
    if ((node as any).collectionProcessorType) {
      return 'CollectionProcessor';
    }
    if ((node as any).customErrorMessages) {
      return 'CustomError';
    }
    if ((node as any).apexClass) {
      return 'ApexPluginCall';
    }
    if ((node as any).actionName) {
      return 'ActionCall';
    }
    if ((node as any).stageSteps) {
      return 'OrchestratedStage';
    }

    // Record operations - order matters for disambiguation
    if ((node as any).object && (node as any).inputAssignments && (node as any).filters) {
      return 'RecordUpdate';
    }
    if ((node as any).object && (node as any).inputAssignments) {
      return 'RecordCreate';
    }
    if ((node as any).object && (node as any).filters) {
      return 'RecordLookup';
    }
    if ((node as any).inputReference) {
      return 'RecordDelete';
    }

    // Check for other types
    if ((node as any).fields) {
      return 'Screen';
    }
    if ((node as any).flowName) {
      return 'Subflow';
    }
    if ((node as any).nextValueConnector) {
      return 'Loop';
    }
    if ((node as any).waitEvents) {
      return 'Wait';
    }
    if ((node as any).dataType) {
      return 'Transform';
    }
    if ((node as any).connectors && Array.isArray((node as any).connectors)) {
      return 'Step';
    }

    // Check if it's a record rollback by presence of connector only
    if (
      (node as any).connector &&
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

  /**
   * Extract relevant details from node for display (matching flow-lens format)
   */
  private extractNodeDetails(node: FlowNode): Record<string, any> {
    const details: Record<string, any> = {};

    // Flow Start - show trigger configuration
    if ((node as FlowStart).triggerType || (node as FlowStart).recordTriggerType) {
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
          lines.push(
            `${index + 1}. ${filter.field} ${filter.operator} ${this.valueToString(filter.value)}`
          );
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

      details.contentLines = lines;
    }

    // Assignment - show assignment items
    if ((node as FlowAssignment).assignmentItems) {
      const assignment = node as FlowAssignment;
      if (assignment.assignmentItems) {
        details.contentLines = assignment.assignmentItems.map((item) => {
          const operator = item.operator === 'Assign' ? '=' : item.operator;
          return `${item.assignToReference} ${operator} ${this.valueToString(item.value)}`;
        });
      }
    }

    // Decision - show rules with conditions
    else if ((node as FlowDecision).rules) {
      const decision = node as FlowDecision;
      if (decision.rules) {
        const sections: Array<{ label: string; lines: string[] }> = [];
        for (const rule of decision.rules) {
          const conditions: string[] = [];
          if (rule.conditions) {
            let counter = 1;
            for (const condition of rule.conditions) {
              conditions.push(
                `${counter++}. ${condition.leftValueReference} ${condition.operator} ${this.valueToString(condition.rightValue)}`
              );
            }
            if (conditions.length > 1 && rule.conditionLogic) {
              conditions.push(`Logic: ${rule.conditionLogic}`);
            }
          }
          sections.push({ label: rule.label, lines: conditions });
        }
        details.sections = sections;
      }
    }

    // Record Lookup - show detailed lookup info
    else if (
      (node as FlowRecordLookup).object &&
      (node as FlowRecordLookup).filters !== undefined
    ) {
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
          lines.push(
            `${index + 1}. ${filter.field} ${filter.operator} ${this.valueToString(filter.value)}`
          );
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

      details.contentLines = lines;
    }

    // Record Update - show filter criteria and field updates
    else if (
      (node as FlowRecordUpdate).object &&
      (node as FlowRecordUpdate).inputAssignments &&
      (node as FlowRecordUpdate).filters
    ) {
      const update = node as FlowRecordUpdate;
      const lines: string[] = [];

      const updateType = update.inputReference ? 'Reference Update' : 'Direct Update';
      const targetLabel = update.inputReference
        ? update.inputReference
        : `sObject: ${update.object}`;
      lines.push(`${updateType}: ${targetLabel}`);

      // Filter criteria
      if (update.filters && update.filters.length > 0) {
        lines.push('Filter Criteria:');
        update.filters.forEach((filter, index) => {
          lines.push(
            `${index + 1}. ${filter.field} ${filter.operator} ${this.valueToString(filter.value)}`
          );
        });
      }

      // Field updates
      if (update.inputAssignments && update.inputAssignments.length > 0) {
        lines.push('Field Updates:');
        update.inputAssignments.forEach((assignment) => {
          lines.push(`${assignment.field} = ${this.valueToString(assignment.value)}`);
        });
      }

      details.contentLines = lines;
    }

    // Record Create - show object and field assignments
    else if ((node as FlowRecordCreate).object && (node as FlowRecordCreate).inputAssignments) {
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
          lines.push(`${assignment.field} = ${this.valueToString(assignment.value)}`);
        });
      }

      // Show assigned record ID variable if present
      if (create.assignRecordIdToReference) {
        lines.push(`Assign ID to: ${create.assignRecordIdToReference}`);
      }

      details.contentLines = lines;
    }

    // Record Delete - show delete criteria
    else if ((node as FlowRecordDelete).inputReference || (node as FlowRecordDelete).object) {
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
          lines.push(
            `${index + 1}. ${filter.field} ${filter.operator} ${this.valueToString(filter.value)}`
          );
        });
      }

      details.contentLines = lines;
    }

    // Custom Error - show error messages
    else if ((node as FlowCustomError).customErrorMessages) {
      const error = node as FlowCustomError;
      if (error.customErrorMessages && error.customErrorMessages.length > 0) {
        details.contentLines = error.customErrorMessages.map((msg: any, index: number) => {
          const fieldInfo = msg.isFieldError ? ' (Field Error)' : '';
          const decodedMessage = this.decodeHtmlEntities(msg.errorMessage);
          return `${index + 1}. ${decodedMessage}${fieldInfo}`;
        });
      }
    }

    // Orchestrated Stage - show stage steps
    else if ((node as FlowOrchestratedStage).stageSteps) {
      const stage = node as FlowOrchestratedStage;
      if (stage.stageSteps && stage.stageSteps.length > 0) {
        details.contentLines = stage.stageSteps.map(
          (step: any, index: number) => `${index + 1}. ${this.decodeHtmlEntities(step.label)}`
        );
      }
    }

    // Action Call - show action name and type
    else if ((node as FlowActionCall).actionName) {
      const action = node as FlowActionCall;
      details.actionName = action.actionName;
      details.actionType = action.actionType;
    }

    // Subflow - show flow name
    else if ((node as FlowSubflow).flowName) {
      const subflow = node as FlowSubflow;
      details.flowName = subflow.flowName;
    }

    // Loop - show collection reference
    else if ((node as FlowLoop).collectionReference) {
      const loop = node as FlowLoop;
      details.collectionReference = loop.collectionReference;
      if (loop.iterationOrder) {
        details.iterationOrder = loop.iterationOrder;
      }
    }

    // Screen - show field count and help text
    else if ((node as FlowScreen).fields) {
      const screen = node as FlowScreen;
      const lines: string[] = [];

      if (screen.fields && Array.isArray(screen.fields)) {
        lines.push(`Fields: ${screen.fields.length}`);
        screen.fields.forEach((field, index) => {
          const fieldType = field.fieldType || 'Unknown';
          const fieldText = this.decodeHtmlEntities(field.fieldText || field.name);
          lines.push(`${index + 1}. ${fieldText} (${fieldType})`);
        });
      }
      if (screen.helpText) {
        lines.push(`Help: ${this.decodeHtmlEntities(screen.helpText)}`);
      }

      if (lines.length > 0) {
        details.contentLines = lines;
      }
    }

    // Transform - show transformation details
    else if ((node as FlowTransform).dataType) {
      const transform = node as FlowTransform;
      const lines: string[] = [];

      lines.push(`Data Type: ${transform.dataType}`);

      // Transform is complex - show basic info for now
      // Future enhancement: show transformation mappings when available in metadata
      details.contentLines = lines;
    }

    // Wait - show wait events
    else if ((node as FlowWait).waitEvents) {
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

      if (lines.length > 0) {
        details.contentLines = lines;
      }
    }

    // Apex Plugin Call - show apex class
    else if ((node as FlowApexPluginCall).apexClass) {
      const apexCall = node as FlowApexPluginCall;
      details.apexClass = apexCall.apexClass;
    }

    // Collection Processor - show processor type and collection
    else if ((node as FlowCollectionProcessor).collectionProcessorType) {
      const processor = node as FlowCollectionProcessor;
      const lines: string[] = [];

      lines.push(`Type: ${processor.collectionProcessorType}`);
      lines.push(`Collection: ${processor.collectionReference}`);

      details.contentLines = lines;
    }

    return details;
  }

  /**
   * Convert FlowElementReferenceOrValue to string (matching flow-lens toString function)
   */
  private valueToString(element: any): string {
    if (!element) {
      return '';
    }
    if (
      element.apexValue ||
      element.elementReference ||
      element.formulaExpression ||
      element.setupReference ||
      element.sobjectValue ||
      element.stringValue ||
      element.transformValueReference ||
      element.formulaDataType
    ) {
      const value =
        element.stringValue ??
        element.sobjectValue ??
        element.apexValue ??
        element.elementReference ??
        element.formulaExpression ??
        element.setupReference ??
        element.transformValueReference ??
        element.formulaDataType ??
        '';
      return this.decodeHtmlEntities(value);
    }
    if (element.dateTimeValue) {
      return new Date(element.dateTimeValue).toLocaleDateString();
    }
    if (element.dateValue) {
      return new Date(element.dateValue).toLocaleDateString();
    }
    if (element.numberValue) {
      return element.numberValue;
    }
    if (element.booleanValue !== undefined) {
      return element.booleanValue;
    }
    return '';
  }
}
