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
 * Flow Transition Service
 *
 * Builds the transition graph (edges) for a parsed Flow by walking from the
 * Start node via BFS, dispatching per node shape to collect outgoing
 * connectors, and synthesizing terminal END marker nodes. Mutates the supplied
 * `ParsedFlow.nameToNode` to add the END markers it creates.
 *
 * NOTE: The transition/connector-walking logic is adapted from Google's
 * flow-lens project (Apache 2.0). See the THIRD-PARTY SOURCE NOTICE above.
 */

import { ILogger } from '@salesforce/metadata-core-sdk';
import {
  ParsedFlow,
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
  FlowRecordRollback,
  FlowCustomError,
  FlowConnector,
} from '../types/FlowMetadata.js';
import { START, END, FAULT, END_NODE_Y_OFFSET } from './flowConstants.js';

/**
 * Builds Flow transitions (graph edges) from a parsed flow.
 */
export class FlowTransitionService {
  constructor(private readonly logger?: ILogger) {}

  /**
   * Populate transitions using BFS from start node.
   *
   * Adds a transition to a synthesized END node for every terminal node (one
   * with no outgoing transitions), positioned below its parent.
   */
  buildTransitions(parsedFlow: ParsedFlow): Transition[] {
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
}
