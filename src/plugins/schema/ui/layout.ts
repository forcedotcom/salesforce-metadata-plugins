import Dagre from '@dagrejs/dagre';
import type { Node, Edge } from '@xyflow/react';
import type { ObjectNode } from '../types/SchemaERDData';

export function getLayoutedElements(
  nodes: Node[],
  edges: Edge[],
  direction: 'TB' | 'LR' = 'LR'
): { nodes: Node[]; edges: Edge[] } {
  const g = new Dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));

  g.setGraph({
    rankdir: direction,
    nodesep: 220,     // Horizontal spacing between nodes in the same rank
    ranksep: 400,     // Vertical spacing between ranks (columns in LR layout)
    edgesep: 100,     // Minimum separation between edges
    marginx: 80,
    marginy: 80,
    ranker: 'network-simplex', // Better ranking algorithm for edge routing
  });

  for (const node of nodes) {
    // Estimate height based on number of fields if not measured yet
    const nodeData = node.data as unknown as ObjectNode;
    const fieldCount = (nodeData.fields?.length ?? 0) + 1;
    const estimatedHeight = 80 + (fieldCount * 36);

    // Add padding to node dimensions for routing clearance
    const padding = 40; // Extra space around nodes for edge routing
    const actualWidth = node.measured?.width ?? 260;
    const actualHeight = node.measured?.height ?? estimatedHeight;

    g.setNode(node.id, {
      width: actualWidth + padding * 2,
      height: actualHeight + padding * 2,
    });
  }

  for (const edge of edges) {
    g.setEdge(edge.source, edge.target);
  }

  Dagre.layout(g);

  const layoutedNodes = nodes.map((node) => {
    const nodeWithPosition = g.node(node.id);
    const nodeData = node.data as unknown as ObjectNode;
    const fieldCount = (nodeData.fields?.length ?? 0) + 1;
    const estimatedHeight = 80 + (fieldCount * 36);
    const width = node.measured?.width ?? 260;
    const height = node.measured?.height ?? estimatedHeight;

    // Account for padding when positioning
    const padding = 40;
    const paddedWidth = width + padding * 2;
    const paddedHeight = height + padding * 2;

    return {
      ...node,
      position: {
        x: nodeWithPosition.x - paddedWidth / 2 + padding,
        y: nodeWithPosition.y - paddedHeight / 2 + padding,
      },
    };
  });

  return { nodes: layoutedNodes, edges };
}
