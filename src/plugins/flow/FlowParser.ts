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
  FlowStart,
  FlowRule,
} from './types/FlowMetadata.js';
import { FlowDiagramService } from './services/FlowDiagramService.js';
import { FlowTransitionService } from './services/FlowTransitionService.js';
import { START } from './services/flowConstants.js';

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

    // Populate transitions (graph edges + synthesized END markers)
    beingParsed.transitions = new FlowTransitionService(this.logger).buildTransitions(beingParsed);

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
    beingParsed.decisions = this.ensureArray(flow.decisions);
    beingParsed.recordLookups = this.ensureArray(flow.recordLookups);
    beingParsed.recordCreates = this.ensureArray(flow.recordCreates);
    beingParsed.recordUpdates = this.ensureArray(flow.recordUpdates);
    beingParsed.recordDeletes = this.ensureArray(flow.recordDeletes);
    beingParsed.actionCalls = this.ensureArray(flow.actionCalls);
    beingParsed.screens = this.ensureArray(flow.screens);
    beingParsed.subflows = this.ensureArray(flow.subflows);
    beingParsed.loops = this.ensureArray(flow.loops);
    beingParsed.waits = this.ensureArray(flow.waits);
    beingParsed.steps = this.ensureArray(flow.steps);
    beingParsed.apexPluginCalls = this.ensureArray(flow.apexPluginCalls);
    beingParsed.collectionProcessors = this.ensureArray(flow.collectionProcessors);
    beingParsed.transforms = this.ensureArray(flow.transforms);
    beingParsed.recordRollbacks = this.ensureArray(flow.recordRollbacks);
    beingParsed.customErrors = this.ensureArray(flow.customErrors);
    beingParsed.orchestratedStages = this.ensureArray(flow.orchestratedStages);

    // Normalize child collections to arrays (present-only) so downstream
    // node-type detection and detail extraction can treat them uniformly.
    this.normalizeChildCollections(beingParsed);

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

  /**
   * Normalize node child collections to arrays.
   *
   * Each entry maps a `ParsedFlow` node collection to the child fields that the
   * Salesforce XML may emit as a single object instead of an array. Fields are
   * only arrayified when ALREADY PRESENT — node-type detection relies on truthy
   * checks (e.g. `filters`, `assignmentItems`), so an absent field must stay
   * absent rather than become an empty (and therefore truthy) array.
   */
  private normalizeChildCollections(parsedFlow: ParsedFlow): void {
    const ARRAY_FIELDS: Array<[keyof ParsedFlow, string[]]> = [
      ['assignments', ['assignmentItems']],
      ['recordLookups', ['filters', 'queriedFields']],
      ['recordCreates', ['inputAssignments']],
      ['recordUpdates', ['filters', 'inputAssignments']],
      ['recordDeletes', ['filters']],
      ['customErrors', ['customErrorMessages']],
      ['orchestratedStages', ['stageSteps']],
      ['screens', ['fields']],
      ['waits', ['waitEvents']],
    ];

    for (const [collection, fields] of ARRAY_FIELDS) {
      const nodes = parsedFlow[collection] as Array<Record<string, unknown>> | undefined;
      if (!nodes) {
        continue;
      }
      for (const node of nodes) {
        for (const field of fields) {
          if (node[field] !== undefined) {
            node[field] = this.ensureArray(node[field]);
          }
        }
      }
    }

    // Decisions need a nested pass: arrayify `rules`, then each rule's
    // `conditions`. The XML guarantees `rules` is present here only when it was
    // in the source, matching the original present-only behavior.
    if (parsedFlow.decisions) {
      for (const decision of parsedFlow.decisions) {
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
  }
}
