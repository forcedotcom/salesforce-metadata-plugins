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
  analyzeIntentFlowGraph,
  hasDirectedPath,
  type IntentFlow,
  type IntentFlowNode,
  type IntentFlowGroup,
  type EdgeKind,
  type IntentNodeType,
} from '../../types/index.js';
import { measureEdgeLabel } from '../edgeLabel.js';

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
export const COL_WIDTH = 300;
export const CANVAS_PADDING = 60;
export const GROUP_PADDING = 16;
/** Clearance from card bounds used by every obstacle-aware edge route. */
export const EDGE_NODE_CLEARANCE = 8;
/** Backward-compatible named export used by loop-routing tests and consumers. */
export const LOOP_BACK_NODE_CLEARANCE = EDGE_NODE_CLEARANCE;
/** Vertical distance from a row boundary to a safe horizontal edge gutter. */
export const NON_LOOP_ROW_GUTTER = 20;
/** Gap from the node envelope to an exterior orthogonal fallback lane. */
export const NON_LOOP_CHANNEL_GAP = 24;
/** Short vertical run before an edge may turn away from a shared face bus. */
export const NON_LOOP_EDGE_ESCAPE = 8;
/** Additional gap between the inflated node envelope and the nearest loop lane. */
export const LOOP_BACK_CHANNEL_GAP = 32;
/** Minimum visible separation between loop lanes whose vertical reservations overlap. */
export const LOOP_BACK_LANE_GAP = 36;
/** Gap between a loop-return channel and a label placed on its exterior side. */
export const LOOP_BACK_LABEL_GAP = 8;

const EDGE_ENDPOINT_BOUNDS_RADIUS = 6;
const NORMALIZED_CONTENT_MARGIN = 8;
const LOOP_BACK_CROSSING_GAP = 8;

interface GraphIndex {
  nodesById: Map<string, IntentFlowNode>;
}

function buildGraphIndex(flow: IntentFlow): GraphIndex {
  const nodesById = new Map<string, IntentFlowNode>();
  for (const node of flow.nodes) {
    nodesById.set(node.id, node);
  }
  return { nodesById };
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
  /** Entry point on the destination card (where the arrowhead is drawn). */
  endX: number;
  endY: number;
  labelX: number;
  labelY: number;
}

export type LayoutedPortFace = 'top' | 'bottom' | 'left' | 'right';

/** Coordinate for one used face of a node. */
export interface LayoutedPort {
  nodeId: string;
  face: LayoutedPortFace;
  x: number;
  y: number;
}

/** Neutral connector shared by every edge entering or exiting one node face. */
export interface LayoutedTrunk {
  nodeId: string;
  face: 'top' | 'bottom';
  /** SVG path containing the face stem and, when needed, its horizontal bus. */
  d: string;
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
  trunks: LayoutedTrunk[];
  ports: LayoutedPort[];
  groups: LayoutedGroup[];
  canvasWidth: number;
  canvasHeight: number;
}

export interface IntentFlowLayoutOptions {
  /**
   * Browser-measured outer card heights. A missing or invalid entry falls back
   * to the deterministic text heuristic used by tests and server rendering.
   */
  nodeHeights?: ReadonlyMap<string, number>;
}

type Point = { x: number; y: number };
type PathCommand =
  | { type: 'M' | 'L'; x: number; y: number }
  | { type: 'C'; x1: number; y1: number; x2: number; y2: number; x: number; y: number };

interface InternalLayoutedEdge extends Omit<LayoutedEdge, 'd'> {
  commands: PathCommand[];
  labelWidth: number;
  labelHeight: number;
}

interface InternalLayoutedTrunk extends Omit<LayoutedTrunk, 'd'> {
  commands: PathCommand[];
}

interface RowBounds {
  top: number;
  bottom: number;
}

type ExteriorSide = 'left' | 'right';

interface ChannelReservation {
  side: ExteriorSide;
  leftX: number;
  rightX: number;
  minY: number;
  maxY: number;
}

interface LoopBackRequest {
  originalIndex: number;
  from: string;
  to: string;
  label?: string;
  src: LayoutedNode;
  dst: LayoutedNode;
  sourcePortY: number;
  targetPortY: number;
  minY: number;
  maxY: number;
  labelWidth: number;
  labelHeight: number;
}

interface NonLoopEdgeAnchors {
  sourcePort: Point;
  sourceAttachment: Point;
  targetAttachment: Point;
  targetPort: Point;
}

interface NonLoopRoutingModel {
  anchorsByEdgeIndex: Map<number, NonLoopEdgeAnchors>;
  trunks: InternalLayoutedTrunk[];
  ports: LayoutedPort[];
}

interface SegmentReservation {
  a: Point;
  b: Point;
}

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface NodeObstacle extends Rect {
  id: string;
}

interface LoopBackPlan {
  side: ExteriorSide;
  /** Exterior vertical lane used by the orthogonal return. */
  channelX: number;
  points: Point[];
  crossings: Point[];
  detour: boolean;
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

export function computeIntentFlowLayout(
  flow: IntentFlow,
  options: IntentFlowLayoutOptions = {}
): LayoutedFlow {
  const graph = buildGraphIndex(flow);
  const { columnsAtDepth } = assignDepths(flow);

  const maxColsAtAnyDepth = columnsAtDepth.reduce((max, col) => Math.max(max, col.length), 1);
  const centerX = CANVAS_PADDING + ((maxColsAtAnyDepth - 1) * COL_WIDTH) / 2 + CARD_WIDTH / 2;
  const xByNodeId = assignHorizontalPositions(flow, columnsAtDepth, centerX);

  const layoutedNodes: LayoutedNode[] = [];
  const layoutedById = new Map<string, LayoutedNode>();
  const rowBoundsByNodeId = new Map<string, RowBounds>();

  let rowTopY = CANVAS_PADDING;
  for (let d = 0; d < columnsAtDepth.length; d++) {
    const row = columnsAtDepth[d];
    let rowMaxHeight = 0;
    const measuredThisRow: Array<{ node: IntentFlowNode; height: number }> = [];
    for (let c = 0; c < row.length; c++) {
      const nodeId = row[c];
      const node = graph.nodesById.get(nodeId);
      if (!node) {
        continue;
      }
      const measuredHeight = options.nodeHeights?.get(node.id);
      const height =
        measuredHeight !== undefined && Number.isFinite(measuredHeight) && measuredHeight > 0
          ? Math.max(CARD_MIN_HEIGHT, Math.ceil(measuredHeight))
          : measureCardHeight(node);
      rowMaxHeight = Math.max(rowMaxHeight, height);
      measuredThisRow.push({ node, height });
    }
    for (const { node, height } of measuredThisRow) {
      const x = xByNodeId.get(node.id) ?? centerX;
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
      rowBoundsByNodeId.set(node.id, { top: rowTopY, bottom: rowTopY + rowMaxHeight });
    }
    // Row step: at least the tallest card + ROW_GAP; ROW_HEIGHT is a floor so
    // short rows preserve the historical spacing.
    const rowStep = Math.max(rowMaxHeight + ROW_GAP, ROW_HEIGHT);
    rowTopY += rowStep;
  }

  const internalEdges: Array<InternalLayoutedEdge | undefined> = new Array(flow.edges.length);
  const nodeObstacles = layoutedNodes.map(inflateNodeRect);
  const nodeMinX = Math.min(...layoutedNodes.map((node) => node.x - node.width / 2));
  const nodeMaxX = Math.max(...layoutedNodes.map((node) => node.x + node.width / 2));
  const nonLoopRouting = buildNonLoopRoutingModel(flow, layoutedById, rowBoundsByNodeId);
  const channelReservations: ChannelReservation[] = [];
  const segmentReservations: SegmentReservation[] = [];
  const labelReservations: Rect[] = [];
  const nonLoopEdgeIndexes = flow.edges
    .map((edge, edgeIndex) => ({ edge, edgeIndex }))
    .filter(({ edge }) => edge.kind !== 'loop-back')
    .sort((a, b) => compareEdgeIdentity(a.edge, b.edge) || a.edgeIndex - b.edgeIndex)
    .map(({ edgeIndex }) => edgeIndex);
  for (const edgeIndex of nonLoopEdgeIndexes) {
    const edge = flow.edges[edgeIndex];
    const src = layoutedById.get(edge.from);
    const dst = layoutedById.get(edge.to);
    const anchors = nonLoopRouting.anchorsByEdgeIndex.get(edgeIndex);
    if (!src || !dst || !anchors) {
      continue;
    }
    const kind: EdgeKind = edge.kind ?? 'sequence';
    const { edge: layoutedEdge, reservation } = routeNonLoopEdge(
      { from: edge.from, to: edge.to, kind, label: edge.label, src, dst },
      anchors,
      nodeObstacles,
      nodeMinX,
      nodeMaxX,
      segmentReservations,
      labelReservations
    );
    internalEdges[edgeIndex] = layoutedEdge;
    reservePathSegments(layoutedEdge.commands, segmentReservations);
    if (layoutedEdge.label !== undefined) {
      labelReservations.push(
        labelRectAt(
          layoutedEdge.labelX,
          layoutedEdge.labelY,
          layoutedEdge.labelWidth,
          layoutedEdge.labelHeight
        )
      );
    }
    if (reservation) {
      channelReservations.push(reservation);
    }
  }

  const loopRequests = buildLoopBackRequests(flow, layoutedById).sort(compareLoopBackRequests);
  const loopCrossingReservations = [...segmentReservations];
  for (const trunk of nonLoopRouting.trunks) {
    reservePathSegments(trunk.commands, loopCrossingReservations);
  }
  const portsByIdentity = new Map(
    nonLoopRouting.ports.map((port) => [`${port.nodeId}:${port.face}`, port])
  );

  for (const request of loopRequests) {
    const plan = planLoopBackRoute(
      request,
      nodeObstacles,
      channelReservations,
      loopCrossingReservations,
      nodeMinX,
      nodeMaxX
    );
    const layoutedEdge = routeLoopBackEdge(request, plan);
    internalEdges[request.originalIndex] = layoutedEdge;
    channelReservations.push(loopReservation(request, plan));
    const sourcePort: LayoutedPort = {
      nodeId: request.from,
      face: 'bottom',
      x: layoutedEdge.startX,
      y: layoutedEdge.startY,
    };
    portsByIdentity.set(`${sourcePort.nodeId}:${sourcePort.face}`, sourcePort);
  }

  const layoutedGroups: LayoutedGroup[] = [];
  for (const group of flow.groups ?? []) {
    layoutOneGroup(group, layoutedById, layoutedGroups);
  }

  const retainedEdges = internalEdges.filter((edge): edge is InternalLayoutedEdge => Boolean(edge));
  const retainedPorts = [...portsByIdentity.values()];
  const { canvasWidth, canvasHeight } = normalizeLayoutGeometry(
    layoutedNodes,
    retainedEdges,
    nonLoopRouting.trunks,
    retainedPorts,
    layoutedGroups
  );
  const layoutedEdges = retainedEdges.map(toLayoutedEdge);
  const layoutedTrunks = nonLoopRouting.trunks.map(toLayoutedTrunk);

  return {
    nodes: layoutedNodes,
    edges: layoutedEdges,
    trunks: layoutedTrunks,
    ports: retainedPorts,
    groups: layoutedGroups,
    canvasWidth,
    canvasHeight,
  };
}

interface DepthAssignment {
  columnsAtDepth: string[][];
}

function assignDepths(flow: IntentFlow): DepthAssignment {
  const analysis = analyzeIntentFlowGraph(
    flow.nodes.map((node) => node.id),
    flow.edges
  );
  if (analysis.hasNonLoopCycle) {
    throw new Error('Cannot layout an IntentFlow whose non-loop edges contain a cycle.');
  }
  const nodesById = new Map(flow.nodes.map((node) => [node.id, node]));
  for (const edge of flow.edges.filter((candidate) => candidate.kind === 'loop-back')) {
    const sourceDepth = analysis.depthByNode.get(edge.from);
    const targetDepth = analysis.depthByNode.get(edge.to);
    if (
      nodesById.get(edge.to)?.type !== 'loop' ||
      sourceDepth === undefined ||
      targetDepth === undefined ||
      targetDepth >= sourceDepth ||
      !hasDirectedPath(analysis.nonLoopAdjacency, edge.to, edge.from)
    ) {
      throw new Error('Cannot layout an invalid collection loop-back edge.');
    }
  }
  const columnsAtDepth: string[][] = [];
  for (const node of flow.nodes) {
    const depth = analysis.depthByNode.get(node.id);
    if (depth === undefined) {
      throw new Error('Cannot layout an IntentFlow node without a forward depth.');
    }
    (columnsAtDepth[depth] ??= []).push(node.id);
  }
  return { columnsAtDepth };
}

/**
 * Position each forward child relative to its source rather than centering
 * every row independently. A single child stays on its parent's center line;
 * sibling sets fan out symmetrically around the parent. Explicit FlowIntent
 * groups are intentionally absent from this calculation because they are
 * decorative bounds, not graph relationships. Loop-backs are likewise
 * excluded because they must not change the forward hierarchy.
 *
 * When a DAG merge gives one node multiple forward parents, their preferred
 * positions are averaged. The row is then projected onto the minimum-column-
 * spacing constraint so independent branch families cannot overlap while the
 * original node order remains stable.
 */
function assignHorizontalPositions(
  flow: IntentFlow,
  columnsAtDepth: readonly (readonly string[])[],
  centerX: number
): Map<string, number> {
  const nodeOrder = new Map(flow.nodes.map((node, index) => [node.id, index]));
  const childrenBySource = new Map<string, string[]>();
  const parentsByTarget = new Map<string, string[]>();

  for (const edge of flow.edges) {
    if (edge.kind === 'loop-back') {
      continue;
    }
    const children = childrenBySource.get(edge.from) ?? [];
    if (!children.includes(edge.to)) {
      children.push(edge.to);
      childrenBySource.set(edge.from, children);
    }
    const parents = parentsByTarget.get(edge.to) ?? [];
    if (!parents.includes(edge.from)) {
      parents.push(edge.from);
      parentsByTarget.set(edge.to, parents);
    }
  }
  for (const children of childrenBySource.values()) {
    children.sort((a, b) => (nodeOrder.get(a) ?? 0) - (nodeOrder.get(b) ?? 0));
  }

  const xByNodeId = new Map<string, number>();
  for (const row of columnsAtDepth) {
    const fallback = row.map(
      (_nodeId, column) => centerX + (column - (row.length - 1) / 2) * COL_WIDTH
    );
    const preferred = row.map((nodeId, column) => {
      const parentPreferences: number[] = [];
      for (const parentId of parentsByTarget.get(nodeId) ?? []) {
        const parentX = xByNodeId.get(parentId);
        const siblings = childrenBySource.get(parentId) ?? [];
        const siblingIndex = siblings.indexOf(nodeId);
        if (parentX === undefined || siblingIndex < 0) {
          continue;
        }
        parentPreferences.push(parentX + (siblingIndex - (siblings.length - 1) / 2) * COL_WIDTH);
      }
      if (parentPreferences.length === 0) {
        return fallback[column];
      }
      return (
        parentPreferences.reduce((sum, preferredX) => sum + preferredX, 0) /
        parentPreferences.length
      );
    });
    const spaced = enforceMinimumRowSpacing(preferred);
    row.forEach((nodeId, column) => xByNodeId.set(nodeId, spaced[column]));
  }

  // A spacing projection can push neighboring child families apart. Recenter
  // their parents from the bottom up so the adjustment propagates through the
  // hierarchy instead of leaving a deeper fan-out centered on the old lane.
  for (let depth = columnsAtDepth.length - 1; depth >= 0; depth -= 1) {
    for (const nodeId of columnsAtDepth[depth]) {
      const children = childrenBySource.get(nodeId) ?? [];
      // A shared merge target cannot sit directly below every source. Keep the
      // top-down compromise for that DAG case and only propagate adjustments
      // through unambiguous parent/child hierarchies.
      if (children.some((childId) => (parentsByTarget.get(childId) ?? []).length !== 1)) {
        continue;
      }
      const childXs = children
        .map((childId) => xByNodeId.get(childId))
        .filter((childX): childX is number => childX !== undefined);
      if (childXs.length === 1) {
        xByNodeId.set(nodeId, childXs[0]);
      } else if (childXs.length > 1) {
        xByNodeId.set(nodeId, (childXs[0] + childXs[childXs.length - 1]) / 2);
      }
    }
  }
  return xByNodeId;
}

/**
 * Least-squares isotonic projection with a COL_WIDTH minimum gap. Subtracting
 * each column's required offset reduces the constraint to a non-decreasing
 * sequence, which the pooled-adjacent-violators algorithm solves exactly.
 */
function enforceMinimumRowSpacing(preferred: readonly number[]): number[] {
  interface Block {
    start: number;
    end: number;
    sum: number;
    count: number;
  }
  const blocks: Block[] = [];
  for (let index = 0; index < preferred.length; index += 1) {
    blocks.push({
      start: index,
      end: index,
      sum: preferred[index] - index * COL_WIDTH,
      count: 1,
    });
    while (blocks.length >= 2) {
      const right = blocks[blocks.length - 1];
      const left = blocks[blocks.length - 2];
      if (left.sum / left.count <= right.sum / right.count) {
        break;
      }
      blocks.splice(blocks.length - 2, 2, {
        start: left.start,
        end: right.end,
        sum: left.sum + right.sum,
        count: left.count + right.count,
      });
    }
  }

  const result = new Array<number>(preferred.length);
  for (const block of blocks) {
    const value = block.sum / block.count;
    for (let index = block.start; index <= block.end; index += 1) {
      result[index] = value + index * COL_WIDTH;
    }
  }
  return result;
}

function compareEdgeIdentity(
  a: { from: string; to: string; kind?: EdgeKind; label?: string },
  b: { from: string; to: string; kind?: EdgeKind; label?: string }
): number {
  return (
    compareText(a.from, b.from) ||
    compareText(a.to, b.to) ||
    compareText(a.kind ?? 'sequence', b.kind ?? 'sequence') ||
    compareText(a.label ?? '', b.label ?? '')
  );
}

function separateCoincidentCoordinates(values: number[]): number[] {
  const separated = [...values];
  let start = 0;
  while (start < separated.length) {
    let end = start + 1;
    while (end < separated.length && separated[end] === separated[start]) {
      end += 1;
    }
    const count = end - start;
    if (count > 1) {
      for (let index = start; index < end; index += 1) {
        separated[index] += (index - start - (count - 1) / 2) * NON_LOOP_CHANNEL_GAP;
      }
    }
    start = end;
  }
  return separated;
}

/**
 * Build one canonical port and one neutral stem/bus for each used top or bottom
 * face. Semantic edge paths attach to the bus; they never repaint the shared
 * connector between the card and the row-aligned split/convergence depth.
 */
function buildNonLoopRoutingModel(
  flow: IntentFlow,
  nodesById: Map<string, LayoutedNode>,
  rowBoundsByNodeId: Map<string, RowBounds>
): NonLoopRoutingModel {
  const pendingAnchorsByEdgeIndex = new Map<number, Partial<NonLoopEdgeAnchors>>();
  const trunks: InternalLayoutedTrunk[] = [];
  const ports: LayoutedPort[] = [];
  const nonLoopIndexes = flow.edges
    .map((edge, index) => ({ edge, index }))
    .filter(({ edge }) => edge.kind !== 'loop-back');
  const outgoingByFrom = new Map<string, typeof nonLoopIndexes>();
  const incomingByTo = new Map<string, typeof nonLoopIndexes>();
  for (const indexedEdge of nonLoopIndexes) {
    if (!nodesById.has(indexedEdge.edge.from) || !nodesById.has(indexedEdge.edge.to)) {
      continue;
    }
    const outgoing = outgoingByFrom.get(indexedEdge.edge.from) ?? [];
    outgoing.push(indexedEdge);
    outgoingByFrom.set(indexedEdge.edge.from, outgoing);
    const incoming = incomingByTo.get(indexedEdge.edge.to) ?? [];
    incoming.push(indexedEdge);
    incomingByTo.set(indexedEdge.edge.to, incoming);
  }

  for (const node of nodesById.values()) {
    const outgoing = outgoingByFrom.get(node.id) ?? [];
    outgoing.sort((a, b) => {
      const aNode = nodesById.get(a.edge.to)!;
      const bNode = nodesById.get(b.edge.to)!;
      return aNode.x - bNode.x || compareEdgeIdentity(a.edge, b.edge);
    });
    if (outgoing.length > 0) {
      const row = rowBoundsByNodeId.get(node.id)!;
      const port = { x: node.x, y: node.y + node.height };
      const junctionY = row.bottom + NON_LOOP_ROW_GUTTER;
      const desiredXs =
        outgoing.length === 1 ? [node.x] : outgoing.map(({ edge }) => nodesById.get(edge.to)!.x);
      const attachmentXs = separateCoincidentCoordinates(desiredXs);
      const minBusX = Math.min(node.x, ...attachmentXs);
      const maxBusX = Math.max(node.x, ...attachmentXs);
      const commands: PathCommand[] = [
        { type: 'M', x: port.x, y: port.y },
        { type: 'L', x: node.x, y: junctionY },
      ];
      if (minBusX !== maxBusX) {
        commands.push(
          { type: 'M', x: minBusX, y: junctionY },
          { type: 'L', x: maxBusX, y: junctionY }
        );
      }
      trunks.push({ nodeId: node.id, face: 'bottom', commands });
      ports.push({ nodeId: node.id, face: 'bottom', ...port });
      outgoing.forEach(({ index }, position) => {
        const current = pendingAnchorsByEdgeIndex.get(index) ?? {};
        pendingAnchorsByEdgeIndex.set(index, {
          ...current,
          sourcePort: port,
          sourceAttachment: { x: attachmentXs[position], y: junctionY },
        });
      });
    }

    const incoming = incomingByTo.get(node.id) ?? [];
    incoming.sort((a, b) => {
      const aNode = nodesById.get(a.edge.from)!;
      const bNode = nodesById.get(b.edge.from)!;
      return aNode.x - bNode.x || compareEdgeIdentity(a.edge, b.edge);
    });
    if (incoming.length > 0) {
      const row = rowBoundsByNodeId.get(node.id)!;
      const port = { x: node.x, y: node.y };
      const junctionY = row.top - NON_LOOP_ROW_GUTTER;
      const desiredXs =
        incoming.length === 1 ? [node.x] : incoming.map(({ edge }) => nodesById.get(edge.from)!.x);
      const attachmentXs = separateCoincidentCoordinates(desiredXs);
      const minBusX = Math.min(node.x, ...attachmentXs);
      const maxBusX = Math.max(node.x, ...attachmentXs);
      const commands: PathCommand[] = [];
      if (minBusX !== maxBusX) {
        commands.push(
          { type: 'M', x: minBusX, y: junctionY },
          { type: 'L', x: maxBusX, y: junctionY }
        );
      }
      commands.push({ type: 'M', x: node.x, y: junctionY }, { type: 'L', x: port.x, y: port.y });
      trunks.push({ nodeId: node.id, face: 'top', commands });
      ports.push({ nodeId: node.id, face: 'top', ...port });
      incoming.forEach(({ index }, position) => {
        const current = pendingAnchorsByEdgeIndex.get(index) ?? {};
        pendingAnchorsByEdgeIndex.set(index, {
          ...current,
          targetAttachment: { x: attachmentXs[position], y: junctionY },
          targetPort: port,
        });
      });
    }
  }
  const anchorsByEdgeIndex = new Map<number, NonLoopEdgeAnchors>();
  for (const [index, anchors] of pendingAnchorsByEdgeIndex) {
    if (
      anchors.sourcePort &&
      anchors.sourceAttachment &&
      anchors.targetAttachment &&
      anchors.targetPort
    ) {
      anchorsByEdgeIndex.set(index, {
        sourcePort: anchors.sourcePort,
        sourceAttachment: anchors.sourceAttachment,
        targetAttachment: anchors.targetAttachment,
        targetPort: anchors.targetPort,
      });
    }
  }
  return { anchorsByEdgeIndex, trunks, ports };
}

function segmentIntersectsRect(a: Point, b: Point, rect: Rect): boolean {
  if (a.x === b.x) {
    return (
      a.x > rect.left &&
      a.x < rect.right &&
      intervalsOverlap(Math.min(a.y, b.y), Math.max(a.y, b.y), rect.top, rect.bottom)
    );
  }
  if (a.y === b.y) {
    return (
      a.y > rect.top &&
      a.y < rect.bottom &&
      intervalsOverlap(Math.min(a.x, b.x), Math.max(a.x, b.x), rect.left, rect.right)
    );
  }
  throw new Error('IntentFlow orthogonal routes may contain only axis-aligned segments.');
}

function polylineObstacleIntersectionCount(points: Point[], obstacles: NodeObstacle[]): number {
  let intersections = 0;
  for (let index = 1; index < points.length; index += 1) {
    for (const obstacle of obstacles) {
      if (segmentIntersectsRect(points[index - 1], points[index], obstacle)) {
        intersections += 1;
      }
    }
  }
  return intersections;
}

function labelRectAt(centerX: number, centerY: number, width: number, height: number): Rect {
  return {
    left: centerX - width / 2,
    right: centerX + width / 2,
    top: centerY - height / 2,
    bottom: centerY + height / 2,
  };
}

interface NonLoopRouteRequest {
  from: string;
  to: string;
  kind: EdgeKind;
  label?: string;
  src: LayoutedNode;
  dst: LayoutedNode;
}

interface OrthogonalCandidate {
  points: Point[];
  laneX: number;
  labelX: number;
  labelY: number;
  obstacleIntersections: number;
  reservationOverlaps: number;
  labelCollisions: number;
  score: number;
}

function collinearSegmentsOverlap(a: Point, b: Point, c: Point, d: Point): boolean {
  if (a.x === b.x && c.x === d.x && a.x === c.x) {
    return (
      Math.min(Math.max(a.y, b.y), Math.max(c.y, d.y)) -
        Math.max(Math.min(a.y, b.y), Math.min(c.y, d.y)) >
      0.5
    );
  }
  if (a.y === b.y && c.y === d.y && a.y === c.y) {
    return (
      Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x)) -
        Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x)) >
      0.5
    );
  }
  return false;
}

function polylineReservationOverlapCount(
  points: Point[],
  reservations: SegmentReservation[]
): number {
  let overlaps = 0;
  for (let index = 1; index < points.length; index += 1) {
    for (const reservation of reservations) {
      if (
        collinearSegmentsOverlap(points[index - 1], points[index], reservation.a, reservation.b)
      ) {
        overlaps += 1;
      }
    }
  }
  return overlaps;
}

function reservePathSegments(commands: PathCommand[], reservations: SegmentReservation[]): void {
  let previous: Point | undefined;
  for (const command of commands) {
    if (command.type === 'M') {
      previous = { x: command.x, y: command.y };
      continue;
    }
    if (command.type === 'L' && previous) {
      const next = { x: command.x, y: command.y };
      reservations.push({ a: previous, b: next });
      previous = next;
    }
  }
}

function labelPositionForPolyline(points: Point[]): Point {
  const segments = points.slice(1).map((point, index) => {
    const previous = points[index];
    return {
      a: previous,
      b: point,
      horizontal: previous.y === point.y,
      length: Math.abs(point.x - previous.x) + Math.abs(point.y - previous.y),
    };
  });
  segments.sort((a, b) => Number(b.horizontal) - Number(a.horizontal) || b.length - a.length);
  const selected = segments[0];
  return selected
    ? { x: (selected.a.x + selected.b.x) / 2, y: (selected.a.y + selected.b.y) / 2 }
    : points[0];
}

/** Route only the edge-specific portion between shared face buses. */
function routeNonLoopEdge(
  request: NonLoopRouteRequest,
  anchors: NonLoopEdgeAnchors,
  allObstacles: NodeObstacle[],
  nodeMinX: number,
  nodeMaxX: number,
  segmentReservations: SegmentReservation[],
  labelReservations: Rect[]
): { edge: InternalLayoutedEdge; reservation?: ChannelReservation } {
  const { x: sx, y: sy } = anchors.sourceAttachment;
  const { x: ex, y: ey } = anchors.targetAttachment;
  if (ey <= sy) {
    throw new Error('Every non-loop IntentFlow edge must move to a later row.');
  }
  const obstacles = allObstacles.filter(
    (obstacle) => obstacle.id !== request.from && obstacle.id !== request.to
  );
  const metrics = request.label === undefined ? undefined : measureEdgeLabel(request.label);
  const labelWidth = metrics?.width ?? 0;
  const labelHeight = metrics?.height ?? 0;
  const labelCollisionCount = (x: number, y: number): number => {
    if (request.label === undefined) {
      return 0;
    }
    const rect = labelRectAt(x, y, labelWidth, labelHeight);
    return (
      allObstacles.filter((obstacle) => rectsOverlap(rect, obstacle)).length +
      labelReservations.filter((reservation) => rectsOverlap(rect, reservation)).length
    );
  };

  const relevant = obstacles
    .filter((obstacle) => intervalsOverlap(sy, ey, obstacle.top, obstacle.bottom))
    .sort((a, b) => a.left - b.left || a.right - b.right);
  const merged: Array<{ left: number; right: number }> = [];
  for (const obstacle of relevant) {
    const previous = merged[merged.length - 1];
    if (previous && obstacle.left <= previous.right) {
      previous.right = Math.max(previous.right, obstacle.right);
    } else {
      merged.push({ left: obstacle.left, right: obstacle.right });
    }
  }
  const laneCandidates = new Set<number>([sx, ex, (sx + ex) / 2]);
  for (let index = 1; index < merged.length; index += 1) {
    if (merged[index].left > merged[index - 1].right) {
      laneCandidates.add((merged[index - 1].right + merged[index].left) / 2);
    }
  }
  for (let offset = 1; offset <= 12; offset += 1) {
    laneCandidates.add(nodeMinX - NON_LOOP_CHANNEL_GAP * offset);
    laneCandidates.add(nodeMaxX + NON_LOOP_CHANNEL_GAP * offset);
  }

  const candidates: OrthogonalCandidate[] = [];
  for (const laneX of laneCandidates) {
    const sourceEscapeY = Math.min(ey, sy + NON_LOOP_EDGE_ESCAPE);
    const targetEscapeY = Math.max(sy, ey - NON_LOOP_EDGE_ESCAPE);
    const rawPoints: Point[] = [
      { x: sx, y: sy },
      { x: sx, y: sourceEscapeY },
      { x: laneX, y: sourceEscapeY },
      { x: laneX, y: targetEscapeY },
      { x: ex, y: targetEscapeY },
      { x: ex, y: ey },
    ];
    const points = rawPoints.filter(
      (point, index) =>
        index === 0 || point.x !== rawPoints[index - 1].x || point.y !== rawPoints[index - 1].y
    );
    const obstacleIntersections = polylineObstacleIntersectionCount(points, obstacles);
    const reservationOverlaps = polylineReservationOverlapCount(points, segmentReservations);
    const sourceRun = Math.abs(laneX - sx);
    const targetRun = Math.abs(ex - laneX);
    const labelPosition = labelPositionForPolyline(points);
    const labelX = labelPosition.x;
    const labelY = labelPosition.y;
    const labelCollisions = labelCollisionCount(labelX, labelY);
    const canvasExpansion = Math.max(0, nodeMinX - laneX) + Math.max(0, laneX - nodeMaxX);
    candidates.push({
      points,
      laneX,
      labelX,
      labelY,
      obstacleIntersections,
      reservationOverlaps,
      labelCollisions,
      score: sourceRun + targetRun + Math.abs(ey - sy) + canvasExpansion * 2 + points.length,
    });
  }
  // A collision-free route always wins. When a dense graph makes that
  // impossible, retain the complete diagram by choosing the least-conflicted
  // orthogonal route instead of failing the entire React render.
  candidates.sort(
    (a, b) =>
      a.obstacleIntersections - b.obstacleIntersections ||
      a.reservationOverlaps - b.reservationOverlaps ||
      a.labelCollisions - b.labelCollisions ||
      a.score - b.score ||
      a.laneX - b.laneX
  );
  const selected = candidates[0];
  // laneCandidates is seeded with sx/ex/their midpoint, so valid finite layout
  // geometry always produces at least one candidate.
  if (!selected) return fallbackNonLoopEdge(request, anchors, labelWidth, labelHeight);
  const commands: PathCommand[] = selected.points.map((point, index) => ({
    type: index === 0 ? 'M' : 'L',
    x: point.x,
    y: point.y,
  }));
  const edge: InternalLayoutedEdge = {
    from: request.from,
    to: request.to,
    kind: request.kind,
    ...(request.label === undefined ? {} : { label: request.label }),
    commands,
    startX: anchors.sourcePort.x,
    startY: anchors.sourcePort.y,
    endX: anchors.targetPort.x,
    endY: anchors.targetPort.y,
    labelX: selected.labelX,
    labelY: selected.labelY,
    labelWidth,
    labelHeight,
  };
  const side: ExteriorSide | undefined =
    selected.laneX < nodeMinX ? 'left' : selected.laneX > nodeMaxX ? 'right' : undefined;
  if (!side) {
    return { edge };
  }
  const labelRect = labelRectAt(selected.labelX, selected.labelY, labelWidth, labelHeight);
  return {
    edge,
    reservation: {
      side,
      leftX: Math.min(selected.laneX - EDGE_NODE_CLEARANCE, labelRect.left),
      rightX: Math.max(selected.laneX + EDGE_NODE_CLEARANCE, labelRect.right),
      minY: sy,
      maxY: ey,
    },
  };
}

function fallbackNonLoopEdge(
  request: NonLoopRouteRequest,
  anchors: NonLoopEdgeAnchors,
  labelWidth: number,
  labelHeight: number
): { edge: InternalLayoutedEdge } {
  const { x: sx, y: sy } = anchors.sourceAttachment;
  const { x: ex, y: ey } = anchors.targetAttachment;
  const points = compactPolyline([
    { x: sx, y: sy },
    { x: ex, y: sy },
    { x: ex, y: ey },
  ]);
  const labelPosition = labelPositionForPolyline(points);
  return {
    edge: {
      from: request.from,
      to: request.to,
      kind: request.kind,
      ...(request.label === undefined ? {} : { label: request.label }),
      commands: points.map((point, index) => ({
        type: index === 0 ? 'M' : 'L',
        x: point.x,
        y: point.y,
      })),
      startX: anchors.sourcePort.x,
      startY: anchors.sourcePort.y,
      endX: anchors.targetPort.x,
      endY: anchors.targetPort.y,
      labelX: labelPosition.x,
      labelY: labelPosition.y,
      labelWidth,
      labelHeight,
    },
  };
}

function buildLoopBackRequests(
  flow: IntentFlow,
  nodesById: Map<string, LayoutedNode>
): LoopBackRequest[] {
  const requests: LoopBackRequest[] = [];
  for (let originalIndex = 0; originalIndex < flow.edges.length; originalIndex += 1) {
    const edge = flow.edges[originalIndex];
    if (edge.kind !== 'loop-back') {
      continue;
    }
    const src = nodesById.get(edge.from);
    const dst = nodesById.get(edge.to);
    if (!src || !dst) {
      continue;
    }
    const sourcePortY = src.y + src.height;
    const targetPortY = dst.y + dst.height / 2;
    const metrics = edge.label === undefined ? undefined : measureEdgeLabel(edge.label);
    requests.push({
      originalIndex,
      from: edge.from,
      to: edge.to,
      ...(edge.label === undefined ? {} : { label: edge.label }),
      src,
      dst,
      sourcePortY,
      targetPortY,
      minY: Math.min(sourcePortY, targetPortY),
      maxY: Math.max(sourcePortY, targetPortY),
      labelWidth: metrics?.width ?? 0,
      labelHeight: metrics?.height ?? 0,
    });
  }
  return requests;
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Longest spans reserve the nearest lanes first, independent of payload edge order. */
function compareLoopBackRequests(a: LoopBackRequest, b: LoopBackRequest): number {
  const spanDifference = b.maxY - b.minY - (a.maxY - a.minY);
  if (spanDifference !== 0) return spanDifference;
  const fromDifference = compareText(a.from, b.from);
  if (fromDifference !== 0) return fromDifference;
  const toDifference = compareText(a.to, b.to);
  if (toDifference !== 0) return toDifference;
  return a.originalIndex - b.originalIndex;
}

function inflateNodeRect(node: LayoutedNode): NodeObstacle {
  return {
    id: node.id,
    left: node.x - node.width / 2 - EDGE_NODE_CLEARANCE,
    right: node.x + node.width / 2 + EDGE_NODE_CLEARANCE,
    top: node.y - EDGE_NODE_CLEARANCE,
    bottom: node.y + node.height + EDGE_NODE_CLEARANCE,
  };
}

function intervalsOverlap(aMin: number, aMax: number, bMin: number, bMax: number): boolean {
  return aMin <= bMax && bMin <= aMax;
}

function findAvailableChannel(
  side: ExteriorSide,
  baseX: number,
  minY: number,
  maxY: number,
  reservations: ChannelReservation[],
  occupiedOffsets: { left: number; right: number }
): number {
  let channelX = baseX;
  let moved = true;
  while (moved) {
    moved = false;
    for (const reservation of reservations) {
      const candidateLeft = channelX + occupiedOffsets.left;
      const candidateRight = channelX + occupiedOffsets.right;
      if (
        reservation.side !== side ||
        !intervalsOverlap(minY, maxY, reservation.minY, reservation.maxY) ||
        candidateRight + LOOP_BACK_LANE_GAP <= reservation.leftX ||
        candidateLeft - LOOP_BACK_LANE_GAP >= reservation.rightX
      ) {
        continue;
      }
      channelX =
        side === 'right'
          ? Math.max(channelX, reservation.rightX + LOOP_BACK_LANE_GAP - occupiedOffsets.left)
          : Math.min(channelX, reservation.leftX - LOOP_BACK_LANE_GAP - occupiedOffsets.right);
      moved = true;
    }
  }
  return channelX;
}

function loopOccupiedOffsets(
  request: LoopBackRequest,
  side: ExteriorSide
): { left: number; right: number } {
  const pathHalfWidth = EDGE_NODE_CLEARANCE / 2;
  if (request.labelWidth <= 0) {
    return { left: -pathHalfWidth, right: pathHalfWidth };
  }
  return side === 'right'
    ? {
        left: -pathHalfWidth,
        right: LOOP_BACK_LABEL_GAP + request.labelWidth,
      }
    : {
        left: -LOOP_BACK_LABEL_GAP - request.labelWidth,
        right: pathHalfWidth,
      };
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function loopCandidateScore(
  request: LoopBackRequest,
  side: ExteriorSide,
  laneX: number,
  points: Point[],
  nodeMinX: number,
  nodeMaxX: number
): number {
  const routeLength = points.slice(1).reduce((total, point, index) => {
    const previous = points[index];
    return total + Math.abs(point.x - previous.x) + Math.abs(point.y - previous.y);
  }, 0);
  const labelOuterX =
    side === 'right'
      ? laneX + (request.labelWidth > 0 ? LOOP_BACK_LABEL_GAP + request.labelWidth : 0)
      : laneX - (request.labelWidth > 0 ? LOOP_BACK_LABEL_GAP + request.labelWidth : 0);
  const addedCanvasWidth =
    side === 'right' ? Math.max(0, labelOuterX - nodeMaxX) : Math.max(0, nodeMinX - labelOuterX);
  return routeLength + addedCanvasWidth;
}

function rowObstaclesForNode(node: LayoutedNode, obstacles: NodeObstacle[]): NodeObstacle[] {
  return obstacles.filter((obstacle) =>
    intervalsOverlap(node.y, node.y + node.height, obstacle.top, obstacle.bottom)
  );
}

interface LoopBackCandidate extends LoopBackPlan {
  obstacleIntersections: number;
  score: number;
}

function perpendicularSegmentIntersection(
  loopA: Point,
  loopB: Point,
  reservation: SegmentReservation
): Point | undefined {
  const loopVertical = loopA.x === loopB.x;
  const reservedVertical = reservation.a.x === reservation.b.x;
  if (loopVertical === reservedVertical) {
    return undefined;
  }
  const verticalA = loopVertical ? loopA : reservation.a;
  const verticalB = loopVertical ? loopB : reservation.b;
  const horizontalA = loopVertical ? reservation.a : loopA;
  const horizontalB = loopVertical ? reservation.b : loopB;
  const point = { x: verticalA.x, y: horizontalA.y };
  const withinVertical =
    point.y >= Math.min(verticalA.y, verticalB.y) && point.y <= Math.max(verticalA.y, verticalB.y);
  const withinHorizontal =
    point.x >= Math.min(horizontalA.x, horizontalB.x) &&
    point.x <= Math.max(horizontalA.x, horizontalB.x);
  if (!withinVertical || !withinHorizontal) {
    return undefined;
  }

  // Gaps belong inside a loop segment, never at its turn or node endpoint.
  const distanceFromStart = Math.abs(point.x - loopA.x) + Math.abs(point.y - loopA.y);
  const loopLength = Math.abs(loopB.x - loopA.x) + Math.abs(loopB.y - loopA.y);
  return distanceFromStart > 0.5 && distanceFromStart < loopLength - 0.5 ? point : undefined;
}

function polylineCrossings(points: Point[], reservations: SegmentReservation[]): Point[] {
  const crossings: Point[] = [];
  for (let index = 1; index < points.length; index += 1) {
    for (const reservation of reservations) {
      const crossing = perpendicularSegmentIntersection(
        points[index - 1],
        points[index],
        reservation
      );
      if (
        crossing &&
        !crossings.some((existing) => existing.x === crossing.x && existing.y === crossing.y)
      ) {
        crossings.push(crossing);
      }
    }
  }
  return crossings;
}

function compactPolyline(points: Point[]): Point[] {
  return points.filter(
    (point, index) =>
      index === 0 || point.x !== points[index - 1].x || point.y !== points[index - 1].y
  );
}

function buildOrthogonalLoopBackCandidate(
  request: LoopBackRequest,
  side: ExteriorSide,
  obstacles: NodeObstacle[],
  reservations: ChannelReservation[],
  crossingReservations: SegmentReservation[],
  nodeMinX: number,
  nodeMaxX: number
): LoopBackCandidate {
  const directionX = side === 'right' ? 1 : -1;
  const sourceRow = rowObstaclesForNode(request.src, obstacles);
  const targetRow = rowObstaclesForNode(request.dst, obstacles);
  const sourceEscapeY =
    Math.max(...sourceRow.map((obstacle) => obstacle.bottom)) + NON_LOOP_ROW_GUTTER;
  const targetFaceX = request.dst.x + directionX * (request.dst.width / 2);
  const targetApproachX = targetFaceX + directionX * EDGE_NODE_CLEARANCE;
  const minLeft = Math.min(...obstacles.map((obstacle) => obstacle.left));
  const maxRight = Math.max(...obstacles.map((obstacle) => obstacle.right));
  const baseX =
    side === 'right' ? maxRight + LOOP_BACK_CHANNEL_GAP : minLeft - LOOP_BACK_CHANNEL_GAP;
  const unrelatedObstacles = obstacles.filter(
    (obstacle) => obstacle.id !== request.from && obstacle.id !== request.to
  );

  const candidateFor = (targetEscapeY?: number): LoopBackCandidate => {
    const routeMinY = Math.min(sourceEscapeY, targetEscapeY ?? request.targetPortY);
    const routeMaxY = Math.max(sourceEscapeY, targetEscapeY ?? request.targetPortY);
    const channelX = findAvailableChannel(
      side,
      baseX,
      routeMinY,
      routeMaxY,
      reservations,
      loopOccupiedOffsets(request, side)
    );
    const points = compactPolyline(
      targetEscapeY === undefined
        ? [
            { x: request.src.x, y: request.sourcePortY },
            { x: request.src.x, y: sourceEscapeY },
            { x: channelX, y: sourceEscapeY },
            { x: channelX, y: request.targetPortY },
            { x: targetFaceX, y: request.targetPortY },
          ]
        : [
            { x: request.src.x, y: request.sourcePortY },
            { x: request.src.x, y: sourceEscapeY },
            { x: channelX, y: sourceEscapeY },
            { x: channelX, y: targetEscapeY },
            { x: targetApproachX, y: targetEscapeY },
            { x: targetApproachX, y: request.targetPortY },
            { x: targetFaceX, y: request.targetPortY },
          ]
    );
    return {
      side,
      channelX,
      points,
      crossings: polylineCrossings(points, crossingReservations),
      detour: targetEscapeY !== undefined,
      obstacleIntersections: polylineObstacleIntersectionCount(points, unrelatedObstacles),
      score: loopCandidateScore(request, side, channelX, points, nodeMinX, nodeMaxX),
    };
  };

  // Prefer the short side-center approach whenever no card blocks it. Connector
  // crossings are handled with a bridge gap and do not justify a larger route.
  const direct = candidateFor();
  if (direct.obstacleIntersections === 0) {
    return direct;
  }
  const detour = candidateFor(
    Math.min(...targetRow.map((obstacle) => obstacle.top)) - NON_LOOP_ROW_GUTTER
  );
  if (detour.obstacleIntersections === 0) {
    return detour;
  }
  return [direct, detour].sort(compareLoopBackCandidates)[0];
}

function compareLoopBackCandidates(a: LoopBackCandidate, b: LoopBackCandidate): number {
  return (
    a.obstacleIntersections - b.obstacleIntersections ||
    Number(a.detour) - Number(b.detour) ||
    a.crossings.length - b.crossings.length ||
    a.score - b.score ||
    Number(a.side === 'left') - Number(b.side === 'left')
  );
}

function planLoopBackRoute(
  request: LoopBackRequest,
  obstacles: NodeObstacle[],
  reservations: ChannelReservation[],
  crossingReservations: SegmentReservation[],
  nodeMinX: number,
  nodeMaxX: number
): LoopBackPlan {
  const left = buildOrthogonalLoopBackCandidate(
    request,
    'left',
    obstacles,
    reservations,
    crossingReservations,
    nodeMinX,
    nodeMaxX
  );
  const right = buildOrthogonalLoopBackCandidate(
    request,
    'right',
    obstacles,
    reservations,
    crossingReservations,
    nodeMinX,
    nodeMaxX
  );
  return [left, right].sort(compareLoopBackCandidates)[0];
}

function commandsForPolylineWithGaps(points: Point[], crossings: Point[]): PathCommand[] {
  const commands: PathCommand[] = [{ type: 'M', x: points[0].x, y: points[0].y }];
  const gapRadius = LOOP_BACK_CROSSING_GAP / 2;
  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    const length = Math.abs(end.x - start.x) + Math.abs(end.y - start.y);
    const directionX = length === 0 ? 0 : (end.x - start.x) / length;
    const directionY = length === 0 ? 0 : (end.y - start.y) / length;
    const gapRanges = crossings
      .filter((crossing) =>
        start.x === end.x
          ? crossing.x === start.x &&
            crossing.y > Math.min(start.y, end.y) &&
            crossing.y < Math.max(start.y, end.y)
          : crossing.y === start.y &&
            crossing.x > Math.min(start.x, end.x) &&
            crossing.x < Math.max(start.x, end.x)
      )
      .map((crossing) => {
        const distance = Math.abs(crossing.x - start.x) + Math.abs(crossing.y - start.y);
        return {
          start: Math.max(0, distance - gapRadius),
          end: Math.min(length, distance + gapRadius),
        };
      })
      .sort((a, b) => a.start - b.start)
      .reduce<Array<{ start: number; end: number }>>((merged, range) => {
        const previous = merged[merged.length - 1];
        if (previous && range.start <= previous.end) {
          previous.end = Math.max(previous.end, range.end);
        } else {
          merged.push({ ...range });
        }
        return merged;
      }, []);
    for (const gap of gapRanges) {
      commands.push({
        type: 'L',
        x: start.x + directionX * gap.start,
        y: start.y + directionY * gap.start,
      });
      commands.push({
        type: 'M',
        x: start.x + directionX * gap.end,
        y: start.y + directionY * gap.end,
      });
    }
    commands.push({ type: 'L', x: end.x, y: end.y });
  }
  return commands;
}

function routeLoopBackEdge(request: LoopBackRequest, plan: LoopBackPlan): InternalLayoutedEdge {
  const directionX = plan.side === 'right' ? 1 : -1;
  const start = plan.points[0];
  const end = plan.points[plan.points.length - 1];
  return {
    from: request.from,
    to: request.to,
    kind: 'loop-back',
    ...(request.label === undefined ? {} : { label: request.label }),
    commands: commandsForPolylineWithGaps(plan.points, plan.crossings),
    startX: start.x,
    startY: start.y,
    endX: end.x,
    endY: end.y,
    labelX:
      request.labelWidth > 0
        ? plan.channelX + directionX * (LOOP_BACK_LABEL_GAP + request.labelWidth / 2)
        : plan.channelX,
    labelY: (request.sourcePortY + request.targetPortY) / 2,
    labelWidth: request.labelWidth,
    labelHeight: request.labelHeight,
  };
}

function loopReservation(request: LoopBackRequest, plan: LoopBackPlan): ChannelReservation {
  const offsets = loopOccupiedOffsets(request, plan.side);
  const routeYs = plan.points.map((point) => point.y);
  return {
    side: plan.side,
    leftX: plan.channelX + offsets.left,
    rightX: plan.channelX + offsets.right,
    minY: Math.min(...routeYs),
    maxY: Math.max(...routeYs),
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

function commandPoints(command: PathCommand): Point[] {
  return command.type === 'C'
    ? [
        { x: command.x1, y: command.y1 },
        { x: command.x2, y: command.y2 },
        { x: command.x, y: command.y },
      ]
    : [{ x: command.x, y: command.y }];
}

/**
 * Include every painted primitive in one content box, then translate all
 * geometry together when a left/top route would otherwise leave the canvas.
 */
function normalizeLayoutGeometry(
  nodes: LayoutedNode[],
  edges: InternalLayoutedEdge[],
  trunks: InternalLayoutedTrunk[],
  ports: LayoutedPort[],
  groups: LayoutedGroup[]
): { canvasWidth: number; canvasHeight: number } {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  const includeRect = (left: number, top: number, right: number, bottom: number): void => {
    minX = Math.min(minX, left);
    minY = Math.min(minY, top);
    maxX = Math.max(maxX, right);
    maxY = Math.max(maxY, bottom);
  };

  for (const node of nodes) {
    includeRect(node.x - node.width / 2, node.y, node.x + node.width / 2, node.y + node.height);
  }
  for (const group of groups) {
    includeRect(group.x, group.y, group.x + group.width, group.y + group.height);
  }
  for (const edge of edges) {
    for (const command of edge.commands) {
      for (const point of commandPoints(command)) {
        includeRect(point.x, point.y, point.x, point.y);
      }
    }
    includeRect(
      edge.startX - EDGE_ENDPOINT_BOUNDS_RADIUS,
      edge.startY - EDGE_ENDPOINT_BOUNDS_RADIUS,
      edge.startX + EDGE_ENDPOINT_BOUNDS_RADIUS,
      edge.startY + EDGE_ENDPOINT_BOUNDS_RADIUS
    );
    includeRect(
      edge.endX - EDGE_ENDPOINT_BOUNDS_RADIUS,
      edge.endY - EDGE_ENDPOINT_BOUNDS_RADIUS,
      edge.endX + EDGE_ENDPOINT_BOUNDS_RADIUS,
      edge.endY + EDGE_ENDPOINT_BOUNDS_RADIUS
    );
    if (edge.label !== undefined) {
      includeRect(
        edge.labelX - edge.labelWidth / 2,
        edge.labelY - edge.labelHeight / 2,
        edge.labelX + edge.labelWidth / 2,
        edge.labelY + edge.labelHeight / 2
      );
    }
  }
  for (const trunk of trunks) {
    for (const command of trunk.commands) {
      for (const point of commandPoints(command)) {
        includeRect(point.x, point.y, point.x, point.y);
      }
    }
  }
  for (const port of ports) {
    includeRect(
      port.x - EDGE_ENDPOINT_BOUNDS_RADIUS,
      port.y - EDGE_ENDPOINT_BOUNDS_RADIUS,
      port.x + EDGE_ENDPOINT_BOUNDS_RADIUS,
      port.y + EDGE_ENDPOINT_BOUNDS_RADIUS
    );
  }

  if (!Number.isFinite(minX)) {
    return { canvasWidth: CANVAS_PADDING * 2, canvasHeight: CANVAS_PADDING * 2 };
  }

  const shiftX = Math.max(0, NORMALIZED_CONTENT_MARGIN - minX);
  const shiftY = Math.max(0, NORMALIZED_CONTENT_MARGIN - minY);
  if (shiftX !== 0 || shiftY !== 0) {
    for (const node of nodes) {
      node.x += shiftX;
      node.y += shiftY;
    }
    for (const group of groups) {
      group.x += shiftX;
      group.y += shiftY;
    }
    for (const edge of edges) {
      edge.startX += shiftX;
      edge.startY += shiftY;
      edge.endX += shiftX;
      edge.endY += shiftY;
      edge.labelX += shiftX;
      edge.labelY += shiftY;
      for (const command of edge.commands) {
        command.x += shiftX;
        command.y += shiftY;
        if (command.type === 'C') {
          command.x1 += shiftX;
          command.y1 += shiftY;
          command.x2 += shiftX;
          command.y2 += shiftY;
        }
      }
    }
    for (const trunk of trunks) {
      for (const command of trunk.commands) {
        command.x += shiftX;
        command.y += shiftY;
        if (command.type === 'C') {
          command.x1 += shiftX;
          command.y1 += shiftY;
          command.x2 += shiftX;
          command.y2 += shiftY;
        }
      }
    }
    for (const port of ports) {
      port.x += shiftX;
      port.y += shiftY;
    }
  }

  return {
    canvasWidth: Math.max(CANVAS_PADDING * 2, maxX + shiftX + CANVAS_PADDING),
    canvasHeight: Math.max(CANVAS_PADDING * 2, maxY + shiftY + CANVAS_PADDING),
  };
}

function serializePath(commands: PathCommand[]): string {
  return commands
    .map((command) => {
      if (command.type === 'C') {
        return `C${command.x1},${command.y1} ${command.x2},${command.y2} ${command.x},${command.y}`;
      }
      return `${command.type}${command.x},${command.y}`;
    })
    .join(' ');
}

function toLayoutedEdge(edge: InternalLayoutedEdge): LayoutedEdge {
  return {
    from: edge.from,
    to: edge.to,
    kind: edge.kind,
    ...(edge.label === undefined ? {} : { label: edge.label }),
    d: serializePath(edge.commands),
    startX: edge.startX,
    startY: edge.startY,
    endX: edge.endX,
    endY: edge.endY,
    labelX: edge.labelX,
    labelY: edge.labelY,
  };
}

function toLayoutedTrunk(trunk: InternalLayoutedTrunk): LayoutedTrunk {
  return {
    nodeId: trunk.nodeId,
    face: trunk.face,
    d: serializePath(trunk.commands),
  };
}
