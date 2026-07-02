/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Hierarchical layout for the meta → start_agent → subagents overview.
 *
 * Node dimensions are estimated from content (description length) so dagre
 * reserves enough vertical space — otherwise tall boxes overlap the ranks below.
 */

import dagre from '@dagrejs/dagre';
import type {
  GraphEdge,
  GraphNode,
  JunctionGraphNode,
  MetaGraphNode,
} from '../../../extract/ast-to-graph.js';

const NODE_WIDTH = 320;

const META_WIDTH = NODE_WIDTH;
const META_BASE_HEIGHT = 78;
const META_DESC_LINE = 18;
const META_DESC_CHARS_PER_LINE = 46;

const START_AGENT_WIDTH = NODE_WIDTH;
const START_AGENT_HEIGHT = 72;

const SUBAGENT_WIDTH = NODE_WIDTH;
const SUBAGENT_HEIGHT = 110;

/**
 * When the subagent fan-out exceeds this count, switch from dagre's single-row
 * rank layout to an explicit grid. dagre keeps every sibling on one rank, which
 * for ~30 subagents stretches the canvas thousands of pixels wide and makes the
 * graph unreadable at fit-zoom.
 */
const GRID_THRESHOLD = 6;
const GRID_COLUMNS = 6;
const GRID_COL_GAP = 40;
const GRID_ROW_GAP = 60;

function estimateLines(text: string, charsPerLine: number): number {
  if (!text) return 0;
  const newlineLines = text.split('\n').length;
  const wrapLines = Math.ceil(text.length / charsPerLine);
  return Math.max(newlineLines, wrapLines);
}

function estimateMetaHeight(node: MetaGraphNode): number {
  let h = META_BASE_HEIGHT;
  const desc = node.data.description ?? '';
  if (desc) {
    h += estimateLines(desc, META_DESC_CHARS_PER_LINE) * META_DESC_LINE + 8;
  }
  return h;
}

function getDimensions(node: GraphNode): { width: number; height: number } {
  // Narrow on `node.type` (the React Flow second-generic literal) rather
  // than on `node.data.nodeType` — the outer union is keyed on `type`, so
  // switching on it lets the meta branch see `node` as a `MetaGraphNode`.
  switch (node.type) {
    case 'meta':
      return { width: META_WIDTH, height: estimateMetaHeight(node) };
    case 'start-agent':
      return { width: START_AGENT_WIDTH, height: START_AGENT_HEIGHT };
    case 'subagent':
      return { width: SUBAGENT_WIDTH, height: SUBAGENT_HEIGHT };
    case 'junction':
      return { width: 1, height: 1 };
  }
}

export function applyOverviewLayout(
  nodes: GraphNode[],
  edges: GraphEdge[]
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  if (nodes.length === 0) return { nodes, edges };

  const subagentNodes = nodes.filter((n) => n.data.nodeType === 'subagent');
  if (subagentNodes.length > GRID_THRESHOLD) {
    return applyGridLayout(nodes, edges, subagentNodes);
  }

  const g = new dagre.graphlib.Graph({ directed: true });
  g.setGraph({
    rankdir: 'TB',
    nodesep: 40,
    ranksep: 100,
    marginx: 40,
    marginy: 40,
    ranker: 'tight-tree',
  });
  g.setDefaultNodeLabel(() => ({}));
  g.setDefaultEdgeLabel(() => ({}));

  for (const node of nodes) {
    g.setNode(node.id, getDimensions(node));
  }
  for (const edge of edges) {
    if (g.hasNode(edge.source) && g.hasNode(edge.target)) {
      g.setEdge(edge.source, edge.target);
    }
  }

  dagre.layout(g);

  const positionedNodes = nodes.map((node) => {
    const dn = g.node(node.id) as
      | { x: number; y: number; width: number; height: number }
      | undefined;
    return {
      ...node,
      position: {
        x: dn ? dn.x - dn.width / 2 : 0,
        y: dn ? dn.y - dn.height / 2 : 0,
      },
    };
  });

  return { nodes: positionedNodes, edges };
}

/**
 * Grid layout for many-subagents case.
 *
 * Layout: meta + start-agent stack centered above an N-column grid of
 * subagents. To get the trunk-plus-rail routing from the reference screenshot
 * (one vertical line down the center, horizontal rails branching out at each
 * row), we insert one invisible "junction" node per grid row, all sitting on
 * the centerline. Edges become:
 *   start → junction[0] → junction[1] → ... (the trunk)
 *   junction[row] → subagent[i]              (the branches)
 * With `smoothstep`, junction → subagent renders as an L (vertical drop +
 * horizontal run), and trunk segments stay perfectly vertical because source
 * and target share an x coordinate. The original `start → subagent` edges
 * (which would render as direct diagonals) are dropped.
 */
function applyGridLayout(
  nodes: GraphNode[],
  edges: GraphEdge[],
  subagentNodes: GraphNode[]
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const meta = nodes.find((n): n is MetaGraphNode => n.type === 'meta');
  const startAgent = nodes.find((n) => n.type === 'start-agent');
  const trunkNode = startAgent ?? meta;
  const trunkId = trunkNode?.id;
  const subagentIds = new Set(subagentNodes.map((n) => n.id));

  const cols = Math.min(GRID_COLUMNS, subagentNodes.length);
  const gridWidth = cols * SUBAGENT_WIDTH + (cols - 1) * GRID_COL_GAP;
  const centerX = gridWidth / 2;

  const positions = new Map<string, { x: number; y: number }>();
  let y = 40;

  if (meta) {
    const h = estimateMetaHeight(meta);
    positions.set(meta.id, { x: centerX - META_WIDTH / 2, y });
    y += h + 60;
  }

  if (startAgent) {
    positions.set(startAgent.id, {
      x: centerX - START_AGENT_WIDTH / 2,
      y,
    });
    y += START_AGENT_HEIGHT + 80;
  }

  // Center each row independently. A partial last row (e.g. 3 of 6 cells
  // filled) is shifted so its block straddles the centerline instead of
  // hanging off the left edge — matches the reference layout.
  const gridTop = y;
  const rowCount = Math.ceil(subagentNodes.length / cols);
  for (let i = 0; i < subagentNodes.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const rowItems = row === rowCount - 1 ? subagentNodes.length - row * cols : cols;
    const rowWidth = rowItems * SUBAGENT_WIDTH + (rowItems - 1) * GRID_COL_GAP;
    const rowOffset = centerX - rowWidth / 2;
    positions.set(subagentNodes[i].id, {
      x: rowOffset + col * (SUBAGENT_WIDTH + GRID_COL_GAP),
      y: gridTop + row * (SUBAGENT_HEIGHT + GRID_ROW_GAP),
    });
  }

  // One junction per row, sitting on the centerline in the gap ABOVE each
  // row's subagents. The trunk is the vertical line that stitches consecutive
  // junctions together; each junction then drops branches DOWN to the tops of
  // its row's subagents. Subtract 0.5 (half the 1×1 junction) so the node
  // origin sits exactly on the trunk.
  const junctionIds: string[] = [];
  for (let row = 0; row < rowCount; row++) {
    const id = `__junction-${row}`;
    junctionIds.push(id);
    positions.set(id, {
      x: centerX - 0.5,
      y: gridTop + row * (SUBAGENT_HEIGHT + GRID_ROW_GAP) - GRID_ROW_GAP / 2,
    });
  }

  const junctionNodes: JunctionGraphNode[] = junctionIds.map((id) => ({
    id,
    type: 'junction',
    position: positions.get(id)!,
    data: { nodeType: 'junction', label: '' },
    selectable: false,
    draggable: false,
  }));

  const positionedExisting = nodes.map((n) => ({
    ...n,
    position: positions.get(n.id) ?? { x: 0, y: 0 },
  }));

  // Drop the original start→subagent fan-out edges; they're replaced by the
  // trunk + branch routing through junctions. Keep meta→start (and any other
  // non-fan-out edges) intact.
  const fanSourceId = trunkId;
  const passThroughEdges = edges.filter(
    (e) => !(fanSourceId && e.source === fanSourceId && subagentIds.has(e.target))
  );

  const trunkEdges: GraphEdge[] = [];
  if (trunkId && junctionIds.length > 0) {
    trunkEdges.push({
      id: `e-trunk-${trunkId}-${junctionIds[0]}`,
      source: trunkId,
      target: junctionIds[0],
      type: 'straight',
    });
    for (let i = 0; i < junctionIds.length - 1; i++) {
      trunkEdges.push({
        id: `e-trunk-${junctionIds[i]}-${junctionIds[i + 1]}`,
        source: junctionIds[i],
        target: junctionIds[i + 1],
        type: 'straight',
      });
    }
  }

  // Branches: each row's junction drops to every subagent in that row. All
  // rails exit the BOTTOM handle so sourceX sits exactly on the trunk
  // centerline (left/right handles are offset by 0.5px on a 1×1 node, which
  // shows up as a visible discontinuity where the rail meets the trunk). The
  // RailEdge starts its path FILLET pixels above the source, so the rail
  // overlaps the trunk segment above the junction and the line reads as
  // continuous through the fork.
  const branchEdges: GraphEdge[] = [];
  for (let i = 0; i < subagentNodes.length; i++) {
    const sub = subagentNodes[i];
    const row = Math.floor(i / cols);
    const branchEdge: GraphEdge = {
      id: `e-branch-${junctionIds[row]}-${sub.id}`,
      source: junctionIds[row],
      sourceHandle: 'bottom',
      target: sub.id,
      type: 'rail',
    };
    branchEdges.push(branchEdge);
  }

  return {
    nodes: [...positionedExisting, ...junctionNodes],
    edges: [...passThroughEdges, ...trunkEdges, ...branchEdges],
  };
}
