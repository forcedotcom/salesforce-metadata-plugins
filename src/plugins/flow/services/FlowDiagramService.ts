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
 * Flow Diagram Service
 *
 * Converts parsed Flow metadata to React Flow nodes and edges for canvas
 * visualization. Node-type classification lives in `flowNodeClassifier`, detail
 * extraction in `flowNodeDetails`, and string helpers in `flowFormatting`.
 *
 * NOTE: Portions of the node-detail/formatting logic are adapted from Google's
 * flow-lens project (Apache 2.0). See the THIRD-PARTY SOURCE NOTICE above.
 */

import {
  ParsedFlow,
  ReactFlowNode,
  ReactFlowEdge,
  FlowNode,
  Transition,
  FlowNodeData,
} from '../types/FlowMetadata.js';
import { classifyFlowNode } from './flowNodeClassifier.js';
import { extractNodeDetails } from './flowNodeDetails.js';
import { decodeHtmlEntities } from './flowFormatting.js';

const FAULT_COLOR = '#ef4444';
const EDGE_COLOR = '#6b7280';

/**
 * Service to convert Flow metadata to React Flow format
 */
export class FlowDiagramService {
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
        edges.push(this.convertToReactFlowEdge(parsedFlow.transitions[i], i));
      }
    }

    return { nodes, edges };
  }

  /**
   * Convert a Flow node to React Flow node
   */
  private convertToReactFlowNode(node: FlowNode, name: string): ReactFlowNode {
    const data: FlowNodeData = {
      label: decodeHtmlEntities(node.label || name),
      type: classifyFlowNode(node),
      elementSubtype: node.elementSubtype ?? '',
      description: node.description ? decodeHtmlEntities(node.description) : undefined,
      details: extractNodeDetails(node),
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
    const isFault = transition.fault;

    return {
      id: `edge-${transition.from}-${transition.to}-${index}`,
      source: transition.from,
      target: transition.to,
      label: transition.label || '',
      // Use smoothstep for fault paths to allow side positioning
      type: 'smoothstep',
      animated: false,
      // Fault paths exit from the right side, normal paths from bottom
      sourceHandle: isFault ? 'fault' : undefined,
      markerEnd: {
        type: 'arrowclosed',
        color: isFault ? FAULT_COLOR : EDGE_COLOR,
      },
      style: isFault
        ? {
            stroke: FAULT_COLOR,
            strokeWidth: 2,
            strokeDasharray: '5,5',
          }
        : {
            stroke: EDGE_COLOR,
            strokeWidth: 2,
          },
    };
  }
}
