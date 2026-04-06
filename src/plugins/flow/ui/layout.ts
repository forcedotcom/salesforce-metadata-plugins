/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import dagre from '@dagrejs/dagre';
import type { Node, Edge } from '@xyflow/react';

/**
 * Calculate the estimated height of a node based on its content
 */
function calculateNodeHeight(node: Node): number {
  const baseHeight = 100; // Header (40px) + Label (30px) + Padding (30px)
  const lineHeight = 16; // Height per content line
  const sectionLabelHeight = 20; // Height for section labels
  const descriptionHeight = 30; // Height if description exists
  const borderHeight = 10; // Top border in details

  let height = baseHeight;

  if (node.data?.details) {
    const details = node.data.details;

    // Add height for content lines
    if (details.contentLines && Array.isArray(details.contentLines)) {
      height += borderHeight;
      height += details.contentLines.length * lineHeight;
    }

    // Add height for sections (Decision rules)
    if (details.sections && Array.isArray(details.sections)) {
      height += borderHeight;
      details.sections.forEach((section: any) => {
        height += sectionLabelHeight; // Section label
        if (section.lines && Array.isArray(section.lines)) {
          height += section.lines.length * lineHeight;
        }
        height += 8; // Gap between sections
      });
    }

    // Add height for simple key-value pairs
    if (!details.contentLines && !details.sections) {
      const kvCount = Object.keys(details).filter(
        (key) => details[key] !== undefined && details[key] !== null
      ).length;
      if (kvCount > 0) {
        height += borderHeight;
        height += kvCount * 22; // 22px per key-value pair
      }
    }
  }

  // Add height for description
  if (node.data?.description) {
    height += descriptionHeight;
  }

  // Add some padding for safety
  height += 20;

  return Math.max(height, 100); // Minimum height of 100px
}

/**
 * Layout algorithm for Flow diagram using dagre
 */
export function getLayoutedElements(
  nodes: Node[],
  edges: Edge[],
  direction: 'TB' | 'LR' = 'TB'
): { nodes: Node[]; edges: Edge[] } {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));

  const nodeWidth = 280;

  dagreGraph.setGraph({ rankdir: direction, nodesep: 100, ranksep: 150 });

  // Calculate individual node heights based on content
  nodes.forEach((node) => {
    const nodeHeight = calculateNodeHeight(node);
    dagreGraph.setNode(node.id, { width: nodeWidth, height: nodeHeight });
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  // Position nodes using calculated heights
  nodes.forEach((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    const nodeHeight = calculateNodeHeight(node);
    node.position = {
      x: nodeWithPosition.x - nodeWidth / 2,
      y: nodeWithPosition.y - nodeHeight / 2,
    };
  });

  return { nodes, edges };
}
