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
 * Flow Parser
 *
 * Parses Salesforce .flow-meta.xml files into structured metadata and generates
 * Mermaid state diagrams for visualization.
 *
 * NOTE: Portions of the parsing/transition logic in this file are adapted from
 * Google's flow-lens project (Apache 2.0). See the THIRD-PARTY SOURCE NOTICE
 * above — this file cannot be used without acknowledging that origin.
 */

import {
  IMetadataParser,
  MetadataPluginInfo,
  ValidationResult,
  IPlatformContext,
  ILogger,
  VersionInfo,
  ErrorBuilder,
  ErrorCategory,
  SalesforceXMLParser,
} from '@salesforce/metadata-core-sdk';
import {
  FlowMetadata,
  ParsedFlow,
  Flow,
  FlowNode,
  Transition,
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
  FlowRule,
  FlowConnector,
} from './types/FlowMetadata.js';
import { FlowDiagramService } from './services/FlowDiagramService.js';

const FAULT = 'Fault';
const END = 'End';
const START = 'FLOW_START';
const END_NODE_Y_OFFSET = 120; // Distance below parent node
const START_NODE_Y_OFFSET = -120; // Distance above descendant node

/**
 * FlowParser - Parses Flow XML and generates Mermaid diagrams
 */
export class FlowParser implements IMetadataParser<FlowMetadata> {
  private platformContext?: IPlatformContext;
  private readonly pluginMetadata: MetadataPluginInfo;
  private logger?: ILogger;
  private readonly xmlParser = new SalesforceXMLParser();
  private readonly diagramService = new FlowDiagramService();

  constructor(metadata: MetadataPluginInfo) {
    this.pluginMetadata = metadata;
  }

  /**
   * Set platform context (called by visualizer during initialize)
   */
  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
  }

  /**
   * Get plugin metadata information
   */
  getMetadataPluginInfo(): MetadataPluginInfo {
    return this.pluginMetadata;
  }

  /**
   * Validate parsed Flow metadata
   */
  validate?(data: FlowMetadata): ValidationResult {
    const warnings: string[] = [];

    if (data.metadata.nodeCount === 0) {
      warnings.push('Flow has no nodes');
    }

    if (data.metadata.transitionCount === 0 && data.metadata.nodeCount > 1) {
      warnings.push('Flow has nodes but no transitions');
    }

    return {
      valid: true,
      errors: [],
      warnings,
    };
  }

  /**
   * Parse a Salesforce Flow XML file
   */
  async parse(filePath: string, versionInfo: VersionInfo): Promise<FlowMetadata> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('FlowParser not initialized with platform context')
        .build();
    }

    this.logger = this.platformContext.logger.createChild(this.getMetadataPluginInfo().id);
    this.logger.info(`Parsing flow file: ${filePath}`);

    try {
      // Read the XML file
      const readResult = await this.platformContext.fileSystem.readFile(filePath);
      if (!readResult.success || !readResult.data) {
        const msg = readResult.error?.message ?? 'Unknown error';
        throw ErrorBuilder.create()
          .category(ErrorCategory.Dependency)
          .message(`Failed to read file: ${msg}`)
          .context({ filePath })
          .build();
      }

      const xmlContent = readResult.data;

      // Parse XML to Flow structure
      const parsed = this.xmlParser.parse(xmlContent);
      const flow = parsed.Flow as Flow;

      if (!flow) {
        throw ErrorBuilder.create()
          .category(ErrorCategory.Parsing)
          .message('Invalid Flow XML: missing Flow root element')
          .context({ filePath })
          .build();
      }

      // Generate parsed flow with transitions
      const parsedFlow = this.generateParsedFlow(flow);

      // Generate React Flow nodes and edges
      const { nodes, edges } = this.diagramService.generateDiagram(parsedFlow);

      // Extract name from file path
      const metadataResult = await this.platformContext.fileSystem.getMetadata(filePath);
      const fileName =
        metadataResult.success && metadataResult.data
          ? metadataResult.data.fileName
          : filePath.split('/').pop() || 'unknown';
      const name = fileName.replace('.flow-meta.xml', '');

      this.logger.info(`Successfully parsed Flow: ${name}`);

      return {
        filePath,
        name,
        label: parsedFlow.label || name,
        description: parsedFlow.description,
        processType: parsedFlow.processType,
        apiVersion: parsedFlow.apiVersion,
        nodes,
        edges,
        resources: {
          variables: parsedFlow.variables,
          formulas: parsedFlow.formulas,
          constants: parsedFlow.constants,
          textTemplates: parsedFlow.textTemplates,
          choices: parsedFlow.choices,
          dynamicChoiceSets: parsedFlow.dynamicChoiceSets,
          stages: parsedFlow.stages,
        },
        properties: {
          label: parsedFlow.label,
          description: parsedFlow.description,
          processType: parsedFlow.processType,
          apiVersion: parsedFlow.apiVersion,
          triggerType: parsedFlow.start?.triggerType,
          recordTriggerType: parsedFlow.start?.recordTriggerType,
          triggerObject: parsedFlow.start?.object,
          runInMode: flow.runInMode,
          interviewLabel: flow.interviewLabel,
          startElementReference: parsedFlow.start?.connector?.targetReference,
        },
        metadata: {
          nodeCount: parsedFlow.nameToNode?.size || 0,
          transitionCount: parsedFlow.transitions?.length || 0,
          parsedAt: new Date().toISOString(),
        },
      };
    } catch (error) {
      this.logger?.error(`Error parsing ${filePath}:`, error);

      if (
        typeof error === 'object' &&
        error !== null &&
        'category' in error &&
        Object.values(ErrorCategory).includes(
          (error as { category: string }).category as ErrorCategory
        )
      ) {
        throw error;
      }

      const msg = error instanceof Error ? error.message : String(error);
      throw ErrorBuilder.create()
        .category(ErrorCategory.Parsing)
        .message(`Failed to parse Flow: ${msg}`)
        .context({ filePath })
        .build();
    }
  }

  /**
   * Generate parsed flow structure with transitions
   */
  private generateParsedFlow(flow: Flow): ParsedFlow {
    const beingParsed: ParsedFlow = {
      label: flow.label,
      fullName: flow.fullName,
      processType: flow.processType,
      nameToNode: new Map<string, FlowNode>(),
    };

    // Populate flow nodes
    this.populateFlowNodes(flow, beingParsed);

    // Generate name to node map
    beingParsed.nameToNode = this.generateNameToNodeMap(beingParsed);

    // Position START node above its first descendant
    this.positionStartNode(beingParsed);

    // Populate transitions
    beingParsed.transitions = this.populateTransitions(beingParsed);

    return beingParsed;
  }

  /**
   * Populate all flow nodes from the Flow XML
   */
  private populateFlowNodes(flow: Flow, beingParsed: ParsedFlow): void {
    // Basic flow properties
    beingParsed.description = flow.description;
    beingParsed.apiVersion = flow.apiVersion;

    // Flow start
    beingParsed.start = flow.start;
    if (beingParsed.start) {
      this.validateFlowStart(beingParsed.start);
    }

    // Flow elements (nodes)
    beingParsed.assignments = this.ensureArray(flow.assignments);
    this.setAssignments(beingParsed.assignments);

    beingParsed.decisions = this.ensureArray(flow.decisions);
    this.setDecisionRules(beingParsed.decisions);

    beingParsed.recordLookups = this.ensureArray(flow.recordLookups);
    this.setRecordLookups(beingParsed.recordLookups);

    beingParsed.recordCreates = this.ensureArray(flow.recordCreates);
    this.setRecordCreates(beingParsed.recordCreates);

    beingParsed.recordUpdates = this.ensureArray(flow.recordUpdates);
    this.setRecordUpdates(beingParsed.recordUpdates);

    beingParsed.recordDeletes = this.ensureArray(flow.recordDeletes);
    this.setRecordDeletes(beingParsed.recordDeletes);
    beingParsed.actionCalls = this.ensureArray(flow.actionCalls);
    beingParsed.screens = this.ensureArray(flow.screens);
    this.setScreenFields(beingParsed.screens);
    beingParsed.subflows = this.ensureArray(flow.subflows);
    beingParsed.loops = this.ensureArray(flow.loops);
    beingParsed.waits = this.ensureArray(flow.waits);
    this.setWaitEvents(beingParsed.waits);
    beingParsed.steps = this.ensureArray(flow.steps);
    beingParsed.apexPluginCalls = this.ensureArray(flow.apexPluginCalls);
    beingParsed.collectionProcessors = this.ensureArray(flow.collectionProcessors);
    beingParsed.transforms = this.ensureArray(flow.transforms);
    beingParsed.recordRollbacks = this.ensureArray(flow.recordRollbacks);
    beingParsed.customErrors = this.ensureArray(flow.customErrors);
    this.setCustomErrorMessages(beingParsed.customErrors);

    beingParsed.orchestratedStages = this.ensureArray(flow.orchestratedStages);
    this.setOrchestratedStageSteps(beingParsed.orchestratedStages);

    // Flow resources (non-node elements)
    beingParsed.variables = this.ensureArray(flow.variables);
    beingParsed.formulas = this.ensureArray(flow.formulas);
    beingParsed.constants = this.ensureArray(flow.constants);
    beingParsed.textTemplates = this.ensureArray(flow.textTemplates);
    beingParsed.choices = this.ensureArray(flow.choices);
    beingParsed.dynamicChoiceSets = this.ensureArray(flow.dynamicChoiceSets);
    beingParsed.stages = this.ensureArray(flow.stages);
  }

  /**
   * Validate flow start node
   */
  private validateFlowStart(start: FlowStart): void {
    start.name = START;
    // 'FlowStart' is a visualization marker, not a member of the official
    // FlowElementSubtype enum, so write it through the viz FlowNode view.
    (start as FlowNode).elementSubtype = 'FlowStart';
    if (!start.label) {
      start.label = 'Flow Start';
    }
    if (!start.locationX) {
      start.locationX = 0;
    }
    if (!start.locationY) {
      start.locationY = 0;
    }

    // Ensure arrays
    if (start.filters) {
      start.filters = this.ensureArray(start.filters);
    }
    if (start.scheduledPaths) {
      start.scheduledPaths = this.ensureArray(start.scheduledPaths);
    }
  }

  /**
   * Generate name to node map
   */
  private generateNameToNodeMap(parsedFlow: ParsedFlow): Map<string, FlowNode> {
    const nameToNode = new Map<string, FlowNode>();

    if (parsedFlow.start) {
      nameToNode.set(START, parsedFlow.start as FlowNode);
    }

    const toProcess = [
      parsedFlow.assignments,
      parsedFlow.decisions,
      parsedFlow.recordLookups,
      parsedFlow.recordCreates,
      parsedFlow.recordUpdates,
      parsedFlow.recordDeletes,
      parsedFlow.actionCalls,
      parsedFlow.screens,
      parsedFlow.subflows,
      parsedFlow.loops,
      parsedFlow.waits,
      parsedFlow.steps,
      parsedFlow.apexPluginCalls,
      parsedFlow.collectionProcessors,
      parsedFlow.transforms,
      parsedFlow.recordRollbacks,
      parsedFlow.customErrors,
      parsedFlow.orchestratedStages,
    ];

    for (const nodeArray of toProcess) {
      if (!nodeArray) {
        continue;
      }
      for (const node of nodeArray) {
        if (node.name) {
          nameToNode.set(node.name, node);
        }
      }
    }

    return nameToNode;
  }

  /**
   * Position START node directly above its first descendant
   */
  private positionStartNode(parsedFlow: ParsedFlow): void {
    const start = parsedFlow.start;
    if (!start || !start.connector || !parsedFlow.nameToNode) {
      return;
    }

    // Find the first descendant node
    const firstDescendant = parsedFlow.nameToNode.get(start.connector.targetReference);
    if (firstDescendant) {
      // Position START node directly above the first descendant
      start.locationX = firstDescendant.locationX;
      start.locationY = firstDescendant.locationY + START_NODE_Y_OFFSET;
    }
  }

  /**
   * Populate transitions using BFS from start node
   */
  private populateTransitions(parsedFlow: ParsedFlow): Transition[] {
    const result: Transition[] = [];
    const start = parsedFlow.start;

    if (!start || !parsedFlow.nameToNode) {
      return result;
    }

    const queue: FlowNode[] = [start as FlowNode];
    const visitedNodes = new Set<string>();
    const nodesWithOutgoingTransitions = new Set<string>();

    while (queue.length > 0) {
      const node = queue.shift();
      if (!node || !node.name || visitedNodes.has(node.name)) {
        continue;
      }

      visitedNodes.add(node.name);
      const transitions = this.getTransitionsForNode(node, parsedFlow);

      if (transitions.length > 0) {
        nodesWithOutgoingTransitions.add(node.name);
      }

      for (const transition of transitions) {
        const toNode = parsedFlow.nameToNode.get(transition.to);
        if (toNode) {
          queue.push(toNode);
        }
      }

      result.push(...transitions);
    }

    // Add transitions to END for terminal nodes (nodes without outgoing transitions)
    // Create unique END node for each terminal node, positioned below it
    let endNodeCounter = 0;
    for (const nodeName of visitedNodes) {
      if (!nodesWithOutgoingTransitions.has(nodeName) && nodeName !== START) {
        const parentNode = parsedFlow.nameToNode.get(nodeName);
        if (parentNode) {
          // Create unique END node positioned below parent
          const endNodeName = endNodeCounter === 0 ? 'END' : `END_${endNodeCounter}`;

          const endNode: FlowNode = {
            name: endNodeName,
            label: END,
            locationX: parentNode.locationX,
            locationY: parentNode.locationY + END_NODE_Y_OFFSET,
            elementSubtype: END,
            description: END,
          };

          // Add END node to map
          parsedFlow.nameToNode.set(endNodeName, endNode);

          // Add transition from terminal node to its END node
          result.push({
            from: nodeName,
            to: endNodeName,
            fault: false,
          });

          endNodeCounter++;
        }
      }
    }

    return result;
  }

  /**
   * Get transitions for a specific node
   */
  private getTransitionsForNode(node: FlowNode, parsedFlow: ParsedFlow): Transition[] {
    const transitions: Transition[] = [];

    if (this.isFlowStart(node)) {
      transitions.push(...this.getTransitionsFromFlowStart(node as FlowStart, parsedFlow));
    } else if (this.isDecision(node)) {
      transitions.push(...this.getTransitionsFromDecision(node as FlowDecision, parsedFlow));
    } else if (this.isLoop(node)) {
      transitions.push(...this.getTransitionsFromLoop(node as FlowLoop, parsedFlow));
    } else if (this.isWait(node)) {
      transitions.push(...this.getTransitionsFromWait(node as FlowWait, parsedFlow));
    } else if (this.isStep(node)) {
      transitions.push(...this.getTransitionsFromStep(node as FlowStep, parsedFlow));
    } else if (this.hasConnectorOrFault(node)) {
      transitions.push(...this.getTransitionsFromConnectorOrFault(node as any, parsedFlow));
    } else if (this.hasConnector(node)) {
      transitions.push(...this.getTransitionsFromConnector(node as any, parsedFlow));
    }

    return transitions;
  }

  /**
   * Get transitions from Flow Start node
   */
  private getTransitionsFromFlowStart(node: FlowStart, parsedFlow: ParsedFlow): Transition[] {
    const result: Transition[] = [];

    if (node.connector) {
      result.push(this.createTransition(node, node.connector, false, undefined, parsedFlow));
    }

    if (node.scheduledPaths && node.scheduledPaths.length > 0) {
      for (const scheduledPath of node.scheduledPaths) {
        if (scheduledPath.connector) {
          result.push(
            this.createTransition(
              node,
              scheduledPath.connector,
              false,
              scheduledPath.pathType,
              parsedFlow
            )
          );
        }
      }
    }

    return result;
  }

  /**
   * Get transitions from Decision node
   */
  private getTransitionsFromDecision(node: FlowDecision, parsedFlow: ParsedFlow): Transition[] {
    const result: Transition[] = [];

    if (node.defaultConnector) {
      result.push(
        this.createTransition(
          node,
          node.defaultConnector,
          false,
          node.defaultConnectorLabel,
          parsedFlow
        )
      );
    }

    if (node.rules) {
      for (const rule of node.rules) {
        if (rule && rule.connector) {
          result.push(this.createTransition(node, rule.connector, false, rule.label, parsedFlow));
        }
      }
    }

    return result;
  }

  /**
   * Get transitions from Loop node
   */
  private getTransitionsFromLoop(node: FlowLoop, parsedFlow: ParsedFlow): Transition[] {
    const result: Transition[] = [];

    if (node.nextValueConnector) {
      result.push(
        this.createTransition(node, node.nextValueConnector, false, 'for each', parsedFlow)
      );
    }

    if (node.noMoreValuesConnector) {
      result.push(
        this.createTransition(node, node.noMoreValuesConnector, false, 'after all', parsedFlow)
      );
    }

    return result;
  }

  /**
   * Get transitions from Wait node
   */
  private getTransitionsFromWait(node: FlowWait, parsedFlow: ParsedFlow): Transition[] {
    const result: Transition[] = [];

    if (node.defaultConnector) {
      result.push(
        this.createTransition(
          node,
          node.defaultConnector,
          false,
          node.defaultConnectorLabel,
          parsedFlow
        )
      );
    }

    if (node.faultConnector) {
      result.push(this.createTransition(node, node.faultConnector, true, FAULT, parsedFlow));
    }

    return result;
  }

  /**
   * Get transitions from Step node
   */
  private getTransitionsFromStep(node: FlowStep, parsedFlow: ParsedFlow): Transition[] {
    const result: Transition[] = [];

    if (node.connectors) {
      for (const connector of node.connectors) {
        result.push(this.createTransition(node, connector, false, undefined, parsedFlow));
      }
    }

    return result;
  }

  /**
   * Get transitions from nodes with connector and faultConnector
   */
  private getTransitionsFromConnectorOrFault(
    node:
      | FlowRecordLookup
      | FlowRecordCreate
      | FlowRecordUpdate
      | FlowRecordDelete
      | FlowActionCall
      | FlowApexPluginCall,
    parsedFlow: ParsedFlow
  ): Transition[] {
    const result: Transition[] = [];

    if (node.connector) {
      result.push(this.createTransition(node, node.connector, false, undefined, parsedFlow));
    }

    if (node.faultConnector) {
      result.push(this.createTransition(node, node.faultConnector, true, FAULT, parsedFlow));
    }

    return result;
  }

  /**
   * Get transitions from nodes with connector only
   */
  private getTransitionsFromConnector(
    node:
      | FlowAssignment
      | FlowScreen
      | FlowSubflow
      | FlowCollectionProcessor
      | FlowRecordRollback
      | FlowCustomError,
    parsedFlow: ParsedFlow
  ): Transition[] {
    const result: Transition[] = [];

    if (node.connector) {
      const connectors = Array.isArray(node.connector) ? node.connector : [node.connector];
      for (const connector of connectors) {
        result.push(this.createTransition(node, connector, false, undefined, parsedFlow));
      }
    }

    return result;
  }

  /**
   * Create a transition object
   */
  private createTransition(
    from: FlowNode,
    connection: FlowConnector,
    isFault: boolean,
    transitionLabel: string | undefined,
    parsedFlow: ParsedFlow
  ): Transition {
    const connectedNode = parsedFlow.nameToNode?.get(connection.targetReference);

    if (!connectedNode) {
      this.logger?.warn(`Could not find connected node: ${connection.targetReference}`);

      // Create END node for orphaned transition, positioned below parent
      const fromName = from.name ?? '';
      const endNodeName = `END_${fromName}`;
      if (!parsedFlow.nameToNode?.has(endNodeName)) {
        const endNode: FlowNode = {
          name: endNodeName,
          label: END,
          locationX: from.locationX,
          locationY: from.locationY + END_NODE_Y_OFFSET,
          elementSubtype: END,
          description: END,
        };
        parsedFlow.nameToNode?.set(endNodeName, endNode);
      }

      return {
        from: fromName,
        to: endNodeName,
        fault: isFault,
        label: transitionLabel,
      };
    }

    return {
      from: from.name ?? '',
      to: connectedNode.name ?? '',
      fault: isFault,
      label: transitionLabel,
    };
  }

  // Type guard functions
  private isFlowStart(node: FlowNode): boolean {
    return node.name === START;
  }

  private isDecision(node: FlowNode): boolean {
    return (node as FlowDecision).rules !== undefined;
  }

  private isLoop(node: FlowNode): boolean {
    return (node as FlowLoop).nextValueConnector !== undefined;
  }

  private isWait(node: FlowNode): boolean {
    return (node as FlowWait).waitEvents !== undefined;
  }

  private isStep(node: FlowNode): boolean {
    return (
      (node as FlowStep).connectors !== undefined && Array.isArray((node as FlowStep).connectors)
    );
  }

  private hasConnectorOrFault(node: FlowNode): boolean {
    const n = node as any;
    return (
      (n.connector !== undefined || n.faultConnector !== undefined) &&
      (n.object !== undefined || n.actionName !== undefined || n.apexClass !== undefined)
    );
  }

  private hasConnector(node: FlowNode): boolean {
    return (node as any).connector !== undefined;
  }

  // Helper functions for ensuring arrays.
  // Always returns an array: the official `@salesforce/types` Flow types model
  // child collections as required arrays, and an empty array is equivalent to
  // "absent" for every consumer (all guard with `.length`/truthiness).
  private ensureArray<T>(input: T | T[] | undefined): T[] {
    if (!input) {
      return [];
    }
    return Array.isArray(input) ? input : [input];
  }

  private setAssignments(assignments: FlowAssignment[] | undefined): void {
    if (!assignments) {
      return;
    }
    for (const assignment of assignments) {
      assignment.assignmentItems = this.ensureArray(assignment.assignmentItems);
    }
  }

  private setDecisionRules(decisions: FlowDecision[] | undefined): void {
    if (!decisions) {
      return;
    }
    for (const decision of decisions) {
      if (decision.rules) {
        decision.rules = this.ensureArray(decision.rules) as FlowRule[];
        for (const rule of decision.rules) {
          if (rule.conditions) {
            rule.conditions = this.ensureArray(rule.conditions);
          }
        }
      }
    }
  }

  private setRecordLookups(recordLookups: FlowRecordLookup[] | undefined): void {
    if (!recordLookups) {
      return;
    }
    for (const recordLookup of recordLookups) {
      if (recordLookup.filters) {
        recordLookup.filters = this.ensureArray(recordLookup.filters);
      }
      if (recordLookup.queriedFields) {
        recordLookup.queriedFields = this.ensureArray(recordLookup.queriedFields);
      }
    }
  }

  private setRecordCreates(recordCreates: FlowRecordCreate[] | undefined): void {
    if (!recordCreates) {
      return;
    }
    for (const recordCreate of recordCreates) {
      if (recordCreate.inputAssignments) {
        recordCreate.inputAssignments = this.ensureArray(recordCreate.inputAssignments);
      }
    }
  }

  private setRecordUpdates(recordUpdates: FlowRecordUpdate[] | undefined): void {
    if (!recordUpdates) {
      return;
    }
    for (const recordUpdate of recordUpdates) {
      if (recordUpdate.filters) {
        recordUpdate.filters = this.ensureArray(recordUpdate.filters);
      }
      if (recordUpdate.inputAssignments) {
        recordUpdate.inputAssignments = this.ensureArray(recordUpdate.inputAssignments);
      }
    }
  }

  private setRecordDeletes(recordDeletes: FlowRecordDelete[] | undefined): void {
    if (!recordDeletes) {
      return;
    }
    for (const recordDelete of recordDeletes) {
      if (recordDelete.filters) {
        recordDelete.filters = this.ensureArray(recordDelete.filters);
      }
    }
  }

  private setCustomErrorMessages(customErrors: FlowCustomError[] | undefined): void {
    if (!customErrors) {
      return;
    }
    for (const customError of customErrors) {
      if (customError.customErrorMessages) {
        customError.customErrorMessages = this.ensureArray(customError.customErrorMessages);
      }
    }
  }

  private setOrchestratedStageSteps(orchestratedStages: FlowOrchestratedStage[] | undefined): void {
    if (!orchestratedStages) {
      return;
    }
    for (const stage of orchestratedStages) {
      if (stage.stageSteps) {
        stage.stageSteps = this.ensureArray(stage.stageSteps);
      }
    }
  }

  private setScreenFields(screens: FlowScreen[] | undefined): void {
    if (!screens) {
      return;
    }
    for (const screen of screens) {
      if (screen.fields) {
        screen.fields = this.ensureArray(screen.fields);
      }
    }
  }

  private setWaitEvents(waits: FlowWait[] | undefined): void {
    if (!waits) {
      return;
    }
    for (const wait of waits) {
      if (wait.waitEvents) {
        wait.waitEvents = this.ensureArray(wait.waitEvents);
      }
    }
  }
}
