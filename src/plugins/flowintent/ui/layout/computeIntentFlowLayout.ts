/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Pure TypeScript layout for the FlowIntent diagram.
 *
 * Consumes the frozen IntentFlow contract and produces coordinates + SVG path
 * strings for a top-down card layout. The React UI consumes the result
 * directly (client-side), so the webview mounts without any layout code of its
 * own. Deterministic: no `Date`/`Math.random`, so identical input yields a
 * byte-identical result.
 */

import {
  type IntentFlow,
  type IntentFlowNode,
  type IntentFlowGroup,
  type EdgeKind,
  type IntentNodeType,
} from '../../types/index.js';

export const CARD_WIDTH = 260;
export const CARD_HORIZONTAL_PADDING = 12;
export const CARD_TITLE_LINE_HEIGHT = 18;
export const CARD_BODY_LINE_HEIGHT = 16;
export const CARD_TITLE_PADDING_Y = 10;
export const CARD_BODY_PADDING_Y = 10;
/** Fallback floor if a node somehow measures to less than this. */
export const CARD_MIN_HEIGHT = 48;
/**
 * Minimum row-to-row step. Preserves today's spacing when cards fit within the
 * old fixed 48/80 heights (48 + ROW_GAP = 108 or 80 + ROW_GAP = 140, both
 * bounded below by ROW_HEIGHT).
 */
export const ROW_HEIGHT = 140;
/** Vertical gap added after each row's tallest card. */
export const ROW_GAP = 60;
/**
 * Distance above a destination card's top where inbound downward edges place
 * their horizontal "merge bus". Anchoring to the destination (not each edge's
 * own midpoint) makes every arm entering a node share one horizontal line, so
 * branches merge symmetrically regardless of their source cards' heights/rows.
 * Kept below ROW_GAP so the bus always sits within the inter-row gap and an arm
 * never has to route upward to reach it.
 */
export const MERGE_BUS_GAP = 30;
export const COL_WIDTH = 300;
export const CANVAS_PADDING = 60;
export const GROUP_PADDING = 16;
/**
 * Horizontal gap from the rightmost of an upward edge's two cards to its
 * vertical "side channel". Upward edges (e.g. a fault connector pointing back
 * up to a shared handler) route out to this channel with square elbows instead
 * of a curve.
 */
export const EDGE_SIDE_CHANNEL_GAP = 40;
/**
 * Per-edge lane offset for the side channel. Successive upward edges each step
 * their channel this much further right so several fault connectors into one
 * handler get their own lane instead of drawing on top of each other.
 */
export const EDGE_SIDE_CHANNEL_LANE = 24;

/** Command-agnostic x-coordinate matcher reused for every SVG path scan. */
const SVG_X_COORDINATE = /(-?[\d.]+),/g;

/**
 * Max disconnected ("island") nodes placed on one row. Nodes that no BFS from a
 * root ever reaches — e.g. a disconnected cycle, where every member has
 * in-degree ≥ 1 so none is a root — carry no depth from the main pass. Rather
 * than dumping them all into a single row (which made the canvas grow ~N ×
 * COL_WIDTH wide for N orphans), they wrap across rows bounded by this width so
 * the canvas stays a sane size. For ≤ this many orphans the layout is identical
 * to the old single-row behavior.
 */
export const MAX_ISLAND_ROW = 6;

interface GraphIndex {
  nodesById: Map<string, IntentFlowNode>;
  outgoing: Map<string, Array<{ to: string; kind?: EdgeKind }>>;
  indegree: Map<string, number>;
}

function buildGraphIndex(flow: IntentFlow): GraphIndex {
  const nodesById = new Map<string, IntentFlowNode>();
  const outgoing = new Map<string, Array<{ to: string; kind?: EdgeKind }>>();
  const indegree = new Map<string, number>();
  for (const node of flow.nodes) {
    nodesById.set(node.id, node);
    outgoing.set(node.id, []);
    indegree.set(node.id, 0);
  }
  for (const edge of flow.edges) {
    if (!nodesById.has(edge.from) || !nodesById.has(edge.to)) continue;
    outgoing.get(edge.from)!.push({ to: edge.to, kind: edge.kind });
    if (edge.kind !== 'loop-back') indegree.set(edge.to, indegree.get(edge.to)! + 1);
  }
  return { nodesById, outgoing, indegree };
}

/**
 * Icon container height in the title band. The title band grows to fit its
 * label text OR the icon, whichever is taller.
 */
const CARD_ICON_HEIGHT = 28;
/**
 * Average character-width heuristics for text wrapping. Deliberately
 * conservative so the estimator over-shoots line count rather than under —
 * clipping is worse than a little extra whitespace.
 */
const CARD_TITLE_AVG_CHAR_WIDTH = 7.5;
const CARD_BODY_AVG_CHAR_WIDTH = 6;
/** Width of the outer `.node-card` border, applied on top and bottom. */
const CARD_OUTER_BORDER = 2;
/** `border-top` between title and body bands. */
const CARD_BODY_TOP_BORDER = 1;
/** Icon container width (must match the CSS `.node-card__icon` width). */
const CARD_ICON_WIDTH = 28;
/** Gap between icon and label inside the title band (matches `.node-card__title gap`). */
const CARD_TITLE_ICON_GAP = 10;

export interface LayoutedNode {
  id: string;
  label: string;
  intent?: string;
  type: IntentNodeType;
  /** Top-center x anchor of the card. */
  x: number;
  /** Top y of the card. */
  y: number;
  width: number;
  height: number;
}

export interface LayoutedEdge {
  from: string;
  to: string;
  kind: EdgeKind;
  label?: string;
  /** SVG path `d` attribute for the edge. */
  d: string;
  /** Exit point on the source card (where the endpoint circle is drawn). */
  startX: number;
  startY: number;
  /** Entry point on the destination card (where the endpoint circle is drawn). */
  endX: number;
  endY: number;
  labelX: number;
  labelY: number;
}

export interface LayoutedGroup {
  id: string;
  description: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LayoutedFlow {
  nodes: LayoutedNode[];
  edges: LayoutedEdge[];
  groups: LayoutedGroup[];
  canvasWidth: number;
  canvasHeight: number;
}

/**
 * Estimate how many lines a string will wrap into when rendered at the given
 * character-per-line budget. Words are kept whole when they fit; a word longer
 * than the line spills to additional lines (matching `word-break: break-word`).
 */
function estimateWrappedLines(text: string, charsPerLine: number): number {
  if (!text || charsPerLine <= 0) {
    return 0;
  }
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return 0;
  }
  let lines = 1;
  let col = 0;
  for (const word of words) {
    const withSpace = col === 0 ? word.length : col + 1 + word.length;
    if (col === 0) {
      col = word.length;
    } else if (withSpace <= charsPerLine) {
      col = withSpace;
    } else {
      lines += 1;
      col = word.length;
    }
    // A word longer than the budget B spills onto extra lines. This looks like
    // it could double-count against the `lines += 1` above, but it does not: the
    // count is EXACT, not merely conservative. For an over-long word of length L
    // landing on a fresh line, the branch above set col = L (with lines already
    // incremented once for that line), and this adds ceil((L−B)/B) more, giving
    // 1 + ceil((L−B)/B) = ceil(L/B) — the true number of rows an L-char run of
    // unbreakable text occupies. (Verified by fuzzing this function against a
    // reference greedy wrapper: 0 mismatches over 200k random inputs, budgets
    // 3–17.) The trailing `col` update carries the used width of the final
    // spill line so the next word wraps correctly.
    if (col > charsPerLine) {
      const overflow = col - charsPerLine;
      const extraLines = Math.ceil(overflow / charsPerLine);
      lines += extraLines;
      col = ((col - 1) % charsPerLine) + 1;
    }
  }
  return lines;
}

/**
 * Compute a card's total height from its content — title band (icon + wrapped
 * label) plus optional body band (wrapped intent). Character-count heuristic;
 * conservative so long text never clips.
 */
export function measureCardHeight(node: IntentFlowNode): number {
  const titleTextBudget =
    CARD_WIDTH - CARD_HORIZONTAL_PADDING * 2 - CARD_ICON_WIDTH - CARD_TITLE_ICON_GAP;
  const bodyTextBudget = CARD_WIDTH - CARD_HORIZONTAL_PADDING * 2;
  const titleCharsPerLine = Math.max(1, Math.floor(titleTextBudget / CARD_TITLE_AVG_CHAR_WIDTH));
  const bodyCharsPerLine = Math.max(1, Math.floor(bodyTextBudget / CARD_BODY_AVG_CHAR_WIDTH));

  const titleLines = Math.max(1, estimateWrappedLines(node.label, titleCharsPerLine));
  const titleTextHeight = titleLines * CARD_TITLE_LINE_HEIGHT;
  const titleBand = Math.max(titleTextHeight, CARD_ICON_HEIGHT) + CARD_TITLE_PADDING_Y * 2;

  let bodyBand = 0;
  if (node.intent) {
    const bodyLines = estimateWrappedLines(node.intent, bodyCharsPerLine);
    bodyBand = bodyLines * CARD_BODY_LINE_HEIGHT + CARD_BODY_PADDING_Y * 2 + CARD_BODY_TOP_BORDER;
  }

  return Math.max(CARD_MIN_HEIGHT, titleBand + bodyBand + CARD_OUTER_BORDER);
}

export function computeIntentFlowLayout(flow: IntentFlow): LayoutedFlow {
  const graph = buildGraphIndex(flow);
  const { columnsAtDepth } = assignDepths(flow, graph);

  const maxColsAtAnyDepth = columnsAtDepth.reduce((max, col) => Math.max(max, col.length), 1);
  const centerX = CANVAS_PADDING + ((maxColsAtAnyDepth - 1) * COL_WIDTH) / 2 + CARD_WIDTH / 2;

  const layoutedNodes: LayoutedNode[] = [];
  const layoutedById = new Map<string, LayoutedNode>();

  let rowTopY = CANVAS_PADDING;
  for (let d = 0; d < columnsAtDepth.length; d++) {
    const row = columnsAtDepth[d];
    let rowMaxHeight = 0;
    const measuredThisRow: Array<{ node: IntentFlowNode; height: number; c: number }> = [];
    for (let c = 0; c < row.length; c++) {
      const nodeId = row[c];
      const node = graph.nodesById.get(nodeId);
      if (!node) {
        continue;
      }
      const height = measureCardHeight(node);
      rowMaxHeight = Math.max(rowMaxHeight, height);
      measuredThisRow.push({ node, height, c });
    }
    for (const { node, height, c } of measuredThisRow) {
      const x = centerX + (c - (row.length - 1) / 2) * COL_WIDTH;
      const layouted: LayoutedNode = {
        id: node.id,
        label: node.label,
        type: node.type,
        x,
        y: rowTopY,
        width: CARD_WIDTH,
        height,
      };
      if (node.intent !== undefined) {
        layouted.intent = node.intent;
      }
      layoutedNodes.push(layouted);
      layoutedById.set(node.id, layouted);
    }
    // Row step: at least the tallest card + ROW_GAP; ROW_HEIGHT is a floor so
    // short rows preserve the historical spacing.
    const rowStep = Math.max(rowMaxHeight + ROW_GAP, ROW_HEIGHT);
    rowTopY += rowStep;
  }

  const layoutedEdges: LayoutedEdge[] = [];
  // Lane counter per destination for upward (side-channel) edges, so several
  // fault connectors into the same handler each get their own vertical lane
  // instead of stacking on one line. Keyed by destination id; deterministic
  // because flow.edges is iterated in its fixed input order.
  const upwardLaneByDst = new Map<string, number>();
  for (const edge of flow.edges) {
    const src = layoutedById.get(edge.from);
    const dst = layoutedById.get(edge.to);
    if (!src || !dst) {
      continue;
    }
    const kind: EdgeKind = edge.kind ?? 'sequence';
    // An upward edge (destination fully above the source, no y-overlap) that is
    // not a loop-back routes through the side channel and claims the next lane
    // for its destination. All other edges ignore the lane.
    const isUpwardSideChannel = kind !== 'loop-back' && dst.y + dst.height <= src.y;
    let lane = 0;
    if (isUpwardSideChannel) {
      lane = upwardLaneByDst.get(edge.to) ?? 0;
      upwardLaneByDst.set(edge.to, lane + 1);
    }
    const layoutedEdge = routeEdge(edge.from, edge.to, kind, src, dst, lane);
    if (edge.label !== undefined) {
      layoutedEdge.label = edge.label;
    }
    layoutedEdges.push(layoutedEdge);
  }

  const layoutedGroups: LayoutedGroup[] = [];
  for (const group of flow.groups ?? []) {
    layoutOneGroup(group, layoutedById, layoutedGroups);
  }

  const canvasWidth = computeCanvasWidth(layoutedNodes, layoutedEdges);
  const canvasHeight = computeCanvasHeight(layoutedNodes);

  return {
    nodes: layoutedNodes,
    edges: layoutedEdges,
    groups: layoutedGroups,
    canvasWidth,
    canvasHeight,
  };
}

interface DepthAssignment {
  columnsAtDepth: string[][];
}

function assignDepths(flow: IntentFlow, graph: GraphIndex): DepthAssignment {
  const remainingIndegree = new Map(graph.indegree);
  const depth = new Map<string, number>();
  const queue: string[] = [];

  // Kahn traversal gives a deterministic topological order. Depth is relaxed
  // with max(), so a merge waits for its longest inbound branch rather than
  // appearing at the shortest-path row. Roots and row membership follow input
  // node order, never edge insertion order.
  for (const node of flow.nodes) {
    if ((remainingIndegree.get(node.id) ?? 0) === 0) {
      depth.set(node.id, 0);
      queue.push(node.id);
    }
  }
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const nodeId = queue[cursor];
    const nodeDepth = depth.get(nodeId) ?? 0;
    for (const edge of graph.outgoing.get(nodeId) ?? []) {
      if (edge.kind === 'loop-back') {
        continue;
      }
      depth.set(edge.to, Math.max(depth.get(edge.to) ?? 0, nodeDepth + 1));
      const nextIndegree = (remainingIndegree.get(edge.to) ?? 0) - 1;
      remainingIndegree.set(edge.to, nextIndegree);
      if (nextIndegree === 0) {
        queue.push(edge.to);
      }
    }
  }

  if (queue.length === flow.nodes.length) {
    const columnsAtDepth: string[][] = [];
    for (const node of flow.nodes) {
      const nodeDepth = depth.get(node.id) ?? 0;
      (columnsAtDepth[nodeDepth] ??= []).push(node.id);
    }
    return { columnsAtDepth };
  }

  return assignDepthsWithCycleFallback(flow, graph);
}

/**
 * Preserve the established deterministic behavior for malformed/cyclic input.
 * Longest path is undefined when a non-loop-back cycle remains after Kahn's
 * traversal, so the first input node becomes a synthetic root only when the
 * graph has no natural root. The validator reports `NO_LAYOUT_ROOT`; this
 * layout fallback ensures every node is still rendered predictably.
 */
function assignDepthsWithCycleFallback(flow: IntentFlow, graph: GraphIndex): DepthAssignment {
  let roots = flow.nodes.filter((n) => (graph.indegree.get(n.id) ?? 0) === 0);
  if (roots.length === 0 && flow.nodes.length > 0) {
    roots = [flow.nodes[0]];
  }

  const depth = new Map<string, number>();
  const columnsAtDepth: string[][] = [];
  const enqueued = new Set<string>();
  const queue: Array<[IntentFlowNode, number]> = [];

  for (const root of roots) {
    queue.push([root, 0]);
    enqueued.add(root.id);
  }

  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const [n, d] = queue[cursor];
    if (depth.has(n.id)) {
      continue;
    }
    depth.set(n.id, d);
    if (!columnsAtDepth[d]) {
      columnsAtDepth[d] = [];
    }
    columnsAtDepth[d].push(n.id);
    for (const edge of graph.outgoing.get(n.id) ?? []) {
      if (edge.kind === 'loop-back') {
        continue;
      }
      const target = graph.nodesById.get(edge.to);
      if (target && !enqueued.has(target.id)) {
        enqueued.add(target.id);
        queue.push([target, d + 1]);
      }
    }
  }

  // Un-depthed nodes (no BFS from any root reached them — e.g. a disconnected
  // cycle whose members all have in-degree ≥ 1, so none is a root) are appended
  // as their own island rows below the main graph. Wrap them across rows bounded
  // by MAX_ISLAND_ROW so a large island doesn't collapse into one giant row that
  // blows out the canvas width; iteration follows input order, so the result
  // stays deterministic. (Isolated source nodes are NOT orphans — in-degree 0
  // makes them roots at depth 0 via the main pass.)
  const orphans = flow.nodes.filter((node) => !depth.has(node.id));
  for (let i = 0; i < orphans.length; i += MAX_ISLAND_ROW) {
    const rowDepth = columnsAtDepth.length;
    const rowIds = orphans.slice(i, i + MAX_ISLAND_ROW).map((n) => n.id);
    for (const id of rowIds) {
      depth.set(id, rowDepth);
    }
    columnsAtDepth[rowDepth] = rowIds;
  }

  return { columnsAtDepth };
}

/**
 * Route an edge between two laid-out cards. The exit and entry sides are chosen
 * from the cards' relative position so lines never cross through card bodies:
 *
 * - Downward (`dst` is fully below `src`): exit src bottom-center, enter dst
 *   top-center, L-shape via the midpoint of the vertical gap.
 * - Horizontal-ish (bounding boxes overlap in y — e.g., siblings at the same
 *   depth): exit the src side facing the dst at side-center, enter the dst's
 *   opposite side at side-center. Straight line if y matches; otherwise a
 *   shallow L in the horizontal gap.
 * - Upward or explicit loop-back: bezier detour off to the side, same shape as
 *   today's loop-back edges (which now covers upward sequence edges too).
 */
function routeEdge(
  fromId: string,
  toId: string,
  kind: EdgeKind,
  src: LayoutedNode,
  dst: LayoutedNode,
  lane: number
): LayoutedEdge {
  const srcTop = src.y;
  const srcBottom = src.y + src.height;
  const dstTop = dst.y;
  const dstBottom = dst.y + dst.height;
  const srcCenterX = src.x;
  const srcLeftX = src.x - src.width / 2;
  const srcRightX = src.x + src.width / 2;
  const dstCenterX = dst.x;
  const dstLeftX = dst.x - dst.width / 2;
  const dstRightX = dst.x + dst.width / 2;

  let sx: number;
  let sy: number;
  let ex: number;
  let ey: number;
  let d: string;
  // Set only for the downward merge-bus route; when present the label rides the
  // horizontal bus (the visible segment) instead of the old edge midpoint,
  // which after the bus change would float the label above the line.
  let busY: number | undefined;

  const isUpward = dstBottom <= srcTop;
  const isDownward = dstTop >= srcBottom;

  if (kind === 'loop-back') {
    // Loop-back: a curved bezier detour to the side, kept curved ON PURPOSE so a
    // loop reads as visually distinct from a fault/upward connector (which are
    // square, below). Exit bottom-center, bow out past the cards, re-enter top.
    sx = srcCenterX;
    sy = srcBottom;
    ex = dstCenterX;
    ey = dstTop;
    const detourX = Math.max(srcRightX, dstRightX) + 60;
    d = `M${sx},${sy} C${detourX},${sy} ${detourX},${ey} ${ex},${ey}`;
  } else if (isUpward) {
    // Upward edge (e.g. a FAULT connector pointing back up to a shared handler):
    // route with square 90° elbows via a vertical side channel to the right of
    // both cards, matching the straight-line style of every other non-loop edge
    // (previously these took a bezier, the sole curved outlier). Exit the
    // source's right side, run out to the channel, travel vertically to the
    // destination's mid-height, then in to the destination's right side. The
    // per-edge `lane` steps the channel further right so multiple upward edges
    // into one node get their own lane instead of overlapping. Card avoidance
    // matches the old curve (channel sits right of both cards); it does not
    // dodge cards that happen to lie between the two rows.
    const channelX =
      Math.max(srcRightX, dstRightX) + EDGE_SIDE_CHANNEL_GAP + lane * EDGE_SIDE_CHANNEL_LANE;
    sx = srcRightX;
    sy = srcTop + src.height / 2;
    ex = dstRightX;
    ey = dstTop + dst.height / 2;
    d = `M${sx},${sy} L${channelX},${sy} L${channelX},${ey} L${ex},${ey}`;
  } else if (isDownward) {
    // Downward: exit bottom-center, enter top-center.
    sx = srcCenterX;
    sy = srcBottom;
    ex = dstCenterX;
    ey = dstTop;
    if (sx === ex) {
      d = `M${sx},${sy} L${ex},${ey}`;
    } else {
      // Route the horizontal segment along a "merge bus" anchored just above
      // the destination — a fixed offset from dstTop rather than this edge's
      // own midpoint. Every edge entering the same node therefore turns at the
      // same y, so sibling branches merge onto one aligned line. Clamp so the
      // bus never rises above the source exit (short/adjacent rows).
      busY = Math.max(sy, ey - MERGE_BUS_GAP);
      d = `M${sx},${sy} L${sx},${busY} L${ex},${busY} L${ex},${ey}`;
    }
  } else {
    // Overlapping in y (e.g., same-depth siblings): exit side-center, enter the
    // opposite side-center.
    const goRight = dstCenterX > srcCenterX;
    sx = goRight ? srcRightX : srcLeftX;
    ex = goRight ? dstLeftX : dstRightX;
    sy = srcTop + src.height / 2;
    ey = dstTop + dst.height / 2;
    if (sy === ey) {
      d = `M${sx},${sy} L${ex},${ey}`;
    } else {
      const midX = (sx + ex) / 2;
      d = `M${sx},${sy} L${midX},${sy} L${midX},${ey} L${ex},${ey}`;
    }
  }

  const labelX = (sx + ex) / 2;
  // On the merge-bus route the visible horizontal segment sits at busY, not the
  // edge's vertical midpoint, so anchor the label there (labelX is already the
  // midpoint of that horizontal run). Other routes keep the segment midpoint.
  const labelY = busY !== undefined ? busY : (sy + ey) / 2;
  return {
    from: fromId,
    to: toId,
    kind,
    d,
    startX: sx,
    startY: sy,
    endX: ex,
    endY: ey,
    labelX,
    labelY,
  };
}

function layoutOneGroup(
  group: IntentFlowGroup,
  layoutedById: Map<string, LayoutedNode>,
  out: LayoutedGroup[]
): void {
  const members: LayoutedNode[] = [];
  for (const memberId of group.memberNodeIds) {
    const m = layoutedById.get(memberId);
    if (m) {
      members.push(m);
    }
  }
  if (members.length === 0) {
    return;
  }
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const m of members) {
    minX = Math.min(minX, m.x - m.width / 2);
    minY = Math.min(minY, m.y);
    maxX = Math.max(maxX, m.x + m.width / 2);
    maxY = Math.max(maxY, m.y + m.height);
  }
  out.push({
    id: group.id,
    description: group.description,
    x: minX - GROUP_PADDING,
    y: minY - GROUP_PADDING,
    width: maxX - minX + GROUP_PADDING * 2,
    height: maxY - minY + GROUP_PADDING * 2,
  });
}

function computeCanvasWidth(nodes: LayoutedNode[], edges: LayoutedEdge[]): number {
  if (nodes.length === 0) {
    return CANVAS_PADDING * 2;
  }
  let max = 0;
  for (const n of nodes) {
    max = Math.max(max, n.x + n.width / 2);
  }
  // Fold in edge geometry: a side-channel (upward/fault) edge can run right of
  // the rightmost card, further for each additional lane, and a loop-back curve
  // bows out past it too. In every path `d` the x of each `x,y` vertex/control
  // point sits immediately before a comma, so match those command-agnostically
  // — the channel (and the loop-back bow) is never clipped by the SVG's edge.
  for (const e of edges) {
    for (const m of e.d.matchAll(SVG_X_COORDINATE)) {
      max = Math.max(max, Number(m[1]));
    }
  }
  return max + CANVAS_PADDING;
}

function computeCanvasHeight(nodes: LayoutedNode[]): number {
  if (nodes.length === 0) {
    return CANVAS_PADDING * 2;
  }
  let max = 0;
  for (const n of nodes) {
    max = Math.max(max, n.y + n.height);
  }
  return max + CANVAS_PADDING;
}
