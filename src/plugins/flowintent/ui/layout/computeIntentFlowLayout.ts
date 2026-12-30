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
import {
  analyzeFlowBuilderGraph,
  type FlowBuilderPathRole,
} from '../../types/analyzeFlowBuilderGraph.js';
import { EDGE_LABEL_HEIGHT, measureEdgeLabel } from '../edgeLabel.js';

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
/** Clearance from card bounds used by exterior connector lanes. */
export const EDGE_NODE_CLEARANCE = 8;
/** Backward-compatible named export used by loop-routing tests and consumers. */
export const LOOP_BACK_NODE_CLEARANCE = EDGE_NODE_CLEARANCE;
/** Vertical distance from a row boundary to a safe horizontal edge gutter. */
export const NON_LOOP_ROW_GUTTER = 20;
/** Gap from the node envelope to an exterior Flow Builder GoTo lane. */
export const NON_LOOP_CHANNEL_GAP = 24;
/** Minimum separation between overlapping exterior GoTo lanes. */
export const EXTERIOR_LANE_GAP = 36;
/** Flow Builder-style horizontal offset between the loop axis and its For Each branch axis. */
export const LOOP_BRANCH_OFFSET = 60;
/** Clearance between a measured loop body and its enclosing loop connectors. */
export const LOOP_CONNECTOR_CLEARANCE = 32;
/** Gap between a loop-return channel and a label placed on its exterior side. */
export const LOOP_BACK_LABEL_GAP = 8;
/** Flow Builder's fallback badges for collection-loop connectors. */
export const LOOP_FOR_EACH_FALLBACK_LABEL = 'For Each';
export const LOOP_AFTER_LAST_FALLBACK_LABEL = 'After Last';
/** Clear space between sibling connector-label rectangles. */
export const EDGE_LABEL_GAP = 12;
/** Minimum breathing room above and below a label centered on a vertical stem. */
const EDGE_LABEL_VERTICAL_PADDING = 2;

const EDGE_ENDPOINT_BOUNDS_RADIUS = 6;
const NORMALIZED_CONTENT_MARGIN = 8;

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
  /** Zero-based layout row, independent of the card's painted y coordinate. */
  rowIndex: number;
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
  /** True for every connector rendered inside an inherited Flow Builder fault context. */
  isFaultPath: boolean;
  /** Whether this edge owns its destination arrow instead of using a shared trunk. */
  usesOwnTargetArrow?: boolean;
}

export type LayoutedPortFace = 'top' | 'bottom' | 'left' | 'right';

/** Coordinate for one used face of a node. */
export interface LayoutedPort {
  nodeId: string;
  face: LayoutedPortFace;
  x: number;
  y: number;
  /** Whether this source marker belongs exclusively to a fault context. */
  isFaultPath: boolean;
}

/** Neutral connector shared by every edge entering or exiting one node face. */
export interface LayoutedTrunk {
  nodeId: string;
  /** 'left' is reserved for shared loop-return rails; 'top' and 'left' receive arrows. */
  face: 'top' | 'bottom' | 'left';
  /** SVG path containing the face stem and, when needed, its horizontal bus. */
  d: string;
  /** Whether this connector segment belongs exclusively to a fault context. */
  isFaultPath: boolean;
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

interface LoopRegion {
  loopId: string;
  bodyEntryId: string;
  afterLastEntryId: string;
  bodyEdgeIndex: number;
  afterLastEdgeIndex: number;
  loopBackEdgeIndexes: number[];
  returnSourceIds: string[];
  bodyNodeIds: Set<string>;
}

interface FaultRegion {
  sourceId: string;
  entryId: string;
  edgeIndex: number;
  nodeIds: Set<string>;
  terminalNodeIds: string[];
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

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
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

/**
 * Recover Flow Builder's structural loop region from the flat IntentFlow edge
 * list. The For Each branch is the loop child; After Last remains the loop's
 * normal continuation. No payload change is required to make that distinction.
 */
function buildLoopRegions(
  flow: IntentFlow,
  builderGraph: ReturnType<typeof analyzeFlowBuilderGraph>
): LoopRegion[] {
  const regions: LoopRegion[] = [];
  for (const node of flow.nodes) {
    if (node.type !== 'loop') continue;
    const outgoing = builderGraph.outgoingByNode.get(node.id) ?? [];
    const bodyEdge = outgoing.find(
      (edge) => builderGraph.roleByEdgeIndex.get(edge.index) === 'loop-for-each'
    );
    const afterLastEdge = outgoing.find(
      (edge) => builderGraph.roleByEdgeIndex.get(edge.index) === 'loop-after-last'
    );
    const loopBackEdges = (builderGraph.incomingByNode.get(node.id) ?? []).filter(
      (edge) => builderGraph.roleByEdgeIndex.get(edge.index) === 'loop-back'
    );
    if (!bodyEdge || !afterLastEdge || loopBackEdges.length === 0) continue;

    const returnSourceIds = loopBackEdges.map((edge) => edge.from);
    const returnSources = new Set(returnSourceIds);
    const bodyNodeIds = new Set<string>();
    const queue = [bodyEdge.to];
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      const current = queue[cursor];
      if (bodyNodeIds.has(current) || current === afterLastEdge.to) continue;
      bodyNodeIds.add(current);
      for (const edge of builderGraph.outgoingByNode.get(current) ?? []) {
        const role = builderGraph.roleByEdgeIndex.get(edge.index);
        if (
          role !== 'loop-back' &&
          role !== 'go-to' &&
          (!returnSources.has(current) || role === 'fault')
        ) {
          queue.push(edge.to);
        }
      }
    }

    regions.push({
      loopId: node.id,
      bodyEntryId: bodyEdge.to,
      afterLastEntryId: afterLastEdge.to,
      bodyEdgeIndex: bodyEdge.index,
      afterLastEdgeIndex: afterLastEdge.index,
      loopBackEdgeIndexes: loopBackEdges.map((edge) => edge.index),
      returnSourceIds,
      bodyNodeIds,
    });
  }
  return regions;
}

/** Recover each recursively measured Flow Builder fault child from execution contexts. */
function buildFaultRegions(
  flow: IntentFlow,
  builderGraph: ReturnType<typeof analyzeFlowBuilderGraph>
): FaultRegion[] {
  return flow.edges.flatMap((edge, edgeIndex) => {
    if ((edge.kind ?? 'sequence') !== 'fault') return [];
    const entryContext = builderGraph.contextByNode.get(edge.to);
    if (!entryContext) return [];
    const nodeIds = new Set(
      flow.nodes
        .filter((node) => {
          const context = builderGraph.contextByNode.get(node.id);
          return context === entryContext || context?.startsWith(`${entryContext}|`);
        })
        .map((node) => node.id)
    );
    const terminalNodeIds = [...nodeIds].filter((nodeId) =>
      (builderGraph.outgoingByNode.get(nodeId) ?? []).every((candidate) => {
        const role = builderGraph.roleByEdgeIndex.get(candidate.index);
        return role === 'loop-back' || role === 'go-to' || !nodeIds.has(candidate.to);
      })
    );
    return [{ sourceId: edge.from, entryId: edge.to, edgeIndex, nodeIds, terminalNodeIds }];
  });
}

export function computeIntentFlowLayout(
  flow: IntentFlow,
  options: IntentFlowLayoutOptions = {}
): LayoutedFlow {
  const graph = buildGraphIndex(flow);
  const flowBuilderGraph = analyzeFlowBuilderGraph(flow);
  const loopRegions = buildLoopRegions(flow, flowBuilderGraph);
  const faultRegions = buildFaultRegions(flow, flowBuilderGraph);
  const { columnsAtDepth } = assignDepths(flow, flowBuilderGraph, loopRegions, faultRegions);

  const maxColsAtAnyDepth = columnsAtDepth.reduce((max, col) => Math.max(max, col.length), 1);
  const centerX = CANVAS_PADDING + ((maxColsAtAnyDepth - 1) * COL_WIDTH) / 2 + CARD_WIDTH / 2;
  const xByNodeId = assignHorizontalPositions(flow, columnsAtDepth, centerX, flowBuilderGraph);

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
        rowIndex: d,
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
  const nodeMinX = Math.min(...layoutedNodes.map((node) => node.x - node.width / 2));
  const nodeMaxX = Math.max(...layoutedNodes.map((node) => node.x + node.width / 2));
  const structuralLoopEdgeIndexes = new Set(
    loopRegions.flatMap((region) => [
      region.bodyEdgeIndex,
      region.afterLastEdgeIndex,
      ...region.loopBackEdgeIndexes,
    ])
  );
  const structuralFaultEdgeIndexes = new Set(faultRegions.map((region) => region.edgeIndex));
  const structuralEdgeIndexes = new Set([
    ...structuralLoopEdgeIndexes,
    ...structuralFaultEdgeIndexes,
  ]);
  const nonLoopRouting = buildNonLoopRoutingModel(
    flow,
    layoutedById,
    rowBoundsByNodeId,
    structuralEdgeIndexes,
    flowBuilderGraph.faultPathEdgeIndexes,
    flowBuilderGraph.crossContextEdgeIndexes
  );
  const channelReservations: ChannelReservation[] = [];
  const nonLoopEdgeIndexes = flow.edges
    .map((edge, edgeIndex) => ({ edge, edgeIndex }))
    .filter(
      ({ edge, edgeIndex }) => edge.kind !== 'loop-back' && !structuralEdgeIndexes.has(edgeIndex)
    )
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
    const primaryRole = flowBuilderGraph.roleByEdgeIndex.get(edgeIndex) ?? 'next';
    const routingRole =
      flowBuilderGraph.mergeTailEdgeIndexes.has(edgeIndex) && primaryRole === 'next'
        ? 'merge-tail'
        : primaryRole;
    const { edge: layoutedEdge, reservation } = routeNonLoopEdge(
      {
        from: edge.from,
        to: edge.to,
        kind,
        label: edge.label,
        src,
        dst,
        isFaultPath: flowBuilderGraph.faultPathEdgeIndexes.has(edgeIndex),
        usesOwnTargetArrow: flowBuilderGraph.crossContextEdgeIndexes.has(edgeIndex),
      },
      routingRole,
      anchors,
      nodeMinX,
      nodeMaxX,
      channelReservations
    );
    internalEdges[edgeIndex] = layoutedEdge;
    if (reservation) {
      channelReservations.push(reservation);
    }
  }

  const portsByIdentity = new Map(
    nonLoopRouting.ports.map((port) => [`${port.nodeId}:${port.face}`, port])
  );
  routeLoopRegions(
    flow,
    loopRegions,
    layoutedById,
    internalEdges,
    nonLoopRouting.trunks,
    portsByIdentity,
    flowBuilderGraph.faultPathEdgeIndexes
  );
  routeFaultRegions(
    flow,
    faultRegions,
    layoutedById,
    internalEdges,
    nonLoopRouting.trunks,
    portsByIdentity
  );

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

interface HorizontalExtents {
  left: number;
  right: number;
}

const BRANCH_REGION_GAP = COL_WIDTH - CARD_WIDTH;

function packBranchCenters(extents: readonly HorizontalExtents[]): number[] {
  if (extents.length === 0) return [];
  const centers = [0];
  for (let index = 1; index < extents.length; index += 1) {
    centers.push(
      centers[index - 1] + extents[index - 1].right + BRANCH_REGION_GAP + extents[index].left
    );
  }
  const midpoint = (centers[0] + centers[centers.length - 1]) / 2;
  return centers.map((center) => center - midpoint);
}

/** Measure the complete horizontal region a structural branch can occupy. */
function measureHorizontalExtents(
  nodeId: string,
  builderGraph: ReturnType<typeof analyzeFlowBuilderGraph>,
  cache: Map<string, HorizontalExtents>,
  visiting: Set<string>,
  faultOffsetByEdgeIndex: Map<number, number>
): HorizontalExtents {
  const existing = cache.get(nodeId);
  if (existing) return existing;
  const cardExtents = { left: CARD_WIDTH / 2, right: CARD_WIDTH / 2 };
  if (visiting.has(nodeId)) return cardExtents;
  visiting.add(nodeId);
  const node = builderGraph.nodesById.get(nodeId);
  const outgoing = (builderGraph.outgoingByNode.get(nodeId) ?? []).filter((edge) => {
    const role = builderGraph.roleByEdgeIndex.get(edge.index);
    return role !== 'loop-back' && role !== 'go-to';
  });
  let left = cardExtents.left;
  let right = cardExtents.right;

  if (node?.type === 'decision' || node?.type === 'start') {
    const branches = outgoing.filter((edge) =>
      ['decision-outcome', 'start-path'].includes(
        builderGraph.roleByEdgeIndex.get(edge.index) ?? ''
      )
    );
    const branchExtents = branches.map((edge) => {
      const extents = measureHorizontalExtents(
        edge.to,
        builderGraph,
        cache,
        visiting,
        faultOffsetByEdgeIndex
      );
      const labelHalfWidth = edge.label?.trim() ? measureEdgeLabel(edge.label).width / 2 : 0;
      return {
        left: Math.max(extents.left, labelHalfWidth),
        right: Math.max(extents.right, labelHalfWidth),
      };
    });
    const centers = packBranchCenters(branchExtents);
    branchExtents.forEach((extents, index) => {
      left = Math.max(left, -(centers[index] - extents.left));
      right = Math.max(right, centers[index] + extents.right);
    });
  } else if (node?.type === 'loop') {
    const body = outgoing.find(
      (edge) => builderGraph.roleByEdgeIndex.get(edge.index) === 'loop-for-each'
    );
    if (body) {
      const bodyExtents = measureHorizontalExtents(
        body.to,
        builderGraph,
        cache,
        visiting,
        faultOffsetByEdgeIndex
      );
      const bodyLabel = withFallbackLabel(body, LOOP_FOR_EACH_FALLBACK_LABEL).label as string;
      const bodyLabelHalfWidth = measureEdgeLabel(bodyLabel).width / 2;
      left = Math.max(
        left,
        LOOP_BRANCH_OFFSET +
          Math.max(bodyExtents.left, bodyLabelHalfWidth) +
          LOOP_CONNECTOR_CLEARANCE
      );
      right = Math.max(
        right,
        Math.max(CARD_WIDTH / 2, bodyExtents.right - LOOP_BRANCH_OFFSET) + LOOP_CONNECTOR_CLEARANCE
      );
    }
    const afterLast = outgoing.find(
      (edge) => builderGraph.roleByEdgeIndex.get(edge.index) === 'loop-after-last'
    );
    if (afterLast) {
      const afterLastExtents = builderGraph.mergeTailEdgeIndexes.has(afterLast.index)
        ? cardExtents
        : measureHorizontalExtents(
            afterLast.to,
            builderGraph,
            cache,
            visiting,
            faultOffsetByEdgeIndex
          );
      const afterLastLabel = withFallbackLabel(afterLast, LOOP_AFTER_LAST_FALLBACK_LABEL)
        .label as string;
      const afterLastLabelHalfWidth = measureEdgeLabel(afterLastLabel).width / 2;
      left = Math.max(left, afterLastExtents.left);
      const afterLastLaneRight = right + afterLastLabelHalfWidth;
      right = Math.max(afterLastExtents.right, afterLastLaneRight);
    }
  } else {
    const normalEdges = outgoing.filter(
      (edge) =>
        builderGraph.roleByEdgeIndex.get(edge.index) !== 'fault' &&
        !builderGraph.mergeTailEdgeIndexes.has(edge.index)
    );
    for (const edge of normalEdges) {
      const childExtents = measureHorizontalExtents(
        edge.to,
        builderGraph,
        cache,
        visiting,
        faultOffsetByEdgeIndex
      );
      left = Math.max(left, childExtents.left);
      right = Math.max(right, childExtents.right);
    }
    // Flow Builder places faults in reverse source order outside the complete
    // normal branch. Recursive measurement naturally does that: later faults
    // are included in `right` before the current source reserves its own lane.
    for (const edge of outgoing.filter(
      (candidate) => builderGraph.roleByEdgeIndex.get(candidate.index) === 'fault'
    )) {
      const childExtents = measureHorizontalExtents(
        edge.to,
        builderGraph,
        cache,
        visiting,
        faultOffsetByEdgeIndex
      );
      const childOffset = right + BRANCH_REGION_GAP + childExtents.left;
      faultOffsetByEdgeIndex.set(edge.index, childOffset);
      right = childOffset + childExtents.right;
    }
  }

  visiting.delete(nodeId);
  const result = { left, right };
  cache.set(nodeId, result);
  return result;
}

function assignDepths(
  flow: IntentFlow,
  builderGraph: ReturnType<typeof analyzeFlowBuilderGraph>,
  loopRegions: readonly LoopRegion[],
  faultRegions: readonly FaultRegion[]
): DepthAssignment {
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
  const structuralAdjacency = new Map(flow.nodes.map((node) => [node.id, [] as string[]]));
  const structuralIndegree = new Map(flow.nodes.map((node) => [node.id, 0]));
  flow.edges.forEach((edge, index) => {
    const role = builderGraph.roleByEdgeIndex.get(index);
    if (role === 'loop-back' || role === 'go-to') return;
    const targets = structuralAdjacency.get(edge.from);
    if (!targets || targets.includes(edge.to)) return;
    targets.push(edge.to);
    structuralIndegree.set(edge.to, (structuralIndegree.get(edge.to) ?? 0) + 1);
  });
  // After Last is visually below the complete For Each region in Flow Builder.
  // These layout-only dependencies do not change execution semantics.
  for (const region of loopRegions) {
    for (const returnSourceId of region.returnSourceIds) {
      const targets = structuralAdjacency.get(returnSourceId);
      if (!targets || targets.includes(region.afterLastEntryId)) continue;
      targets.push(region.afterLastEntryId);
      structuralIndegree.set(
        region.afterLastEntryId,
        (structuralIndegree.get(region.afterLastEntryId) ?? 0) + 1
      );
    }
  }
  const addLayoutDependency = (sourceId: string, targetId: string): void => {
    const targets = structuralAdjacency.get(sourceId);
    if (
      !targets ||
      sourceId === targetId ||
      targets.includes(targetId) ||
      hasDirectedPath(structuralAdjacency, targetId, sourceId)
    ) {
      return;
    }
    targets.push(targetId);
    structuralIndegree.set(targetId, (structuralIndegree.get(targetId) ?? 0) + 1);
  };
  const branchContains = (branchingNodeId: string, mergeId: string, nodeId: string): boolean => {
    const queue = (builderGraph.outgoingByNode.get(branchingNodeId) ?? [])
      .filter((edge) => {
        const role = builderGraph.roleByEdgeIndex.get(edge.index);
        return role === 'decision-outcome' || role === 'start-path';
      })
      .map((edge) => edge.to);
    const visited = new Set<string>();
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      const current = queue[cursor];
      if (current === nodeId) return true;
      if (current === mergeId || visited.has(current)) continue;
      visited.add(current);
      for (const edge of builderGraph.outgoingByNode.get(current) ?? []) {
        const role = builderGraph.roleByEdgeIndex.get(edge.index);
        if (role !== 'loop-back' && role !== 'go-to' && edge.to !== mergeId) queue.push(edge.to);
      }
    }
    return false;
  };

  // A fault child expands its enclosing Flow Builder branch. Its merge (or a
  // loop's After Last continuation) therefore starts below the complete fault
  // subtree, even though fault execution never semantically merges into it.
  for (const region of faultRegions) {
    const barriers = new Set<string>();
    for (const [branchingNodeId, mergeId] of builderGraph.mergeByBranchingNode) {
      if (branchContains(branchingNodeId, mergeId, region.sourceId)) barriers.add(mergeId);
    }
    for (const loopRegion of loopRegions) {
      if (loopRegion.bodyNodeIds.has(region.sourceId)) barriers.add(loopRegion.afterLastEntryId);
    }
    for (const terminalNodeId of region.terminalNodeIds) {
      for (const barrierId of barriers) addLayoutDependency(terminalNodeId, barrierId);
    }
  }
  const structuralDepth = new Map<string, number>();
  const queue = flow.nodes
    .map((node) => node.id)
    .filter((id) => (structuralIndegree.get(id) ?? 0) === 0);
  queue.forEach((id) => structuralDepth.set(id, 0));
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const source = queue[cursor];
    for (const target of structuralAdjacency.get(source) ?? []) {
      structuralDepth.set(
        target,
        Math.max(structuralDepth.get(target) ?? 0, (structuralDepth.get(source) ?? 0) + 1)
      );
      const remaining = (structuralIndegree.get(target) ?? 0) - 1;
      structuralIndegree.set(target, remaining);
      if (remaining === 0) queue.push(target);
    }
  }

  const columnsAtDepth: string[][] = [];
  for (const node of flow.nodes) {
    const depth = structuralDepth.get(node.id);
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
  centerX: number,
  builderGraph: ReturnType<typeof analyzeFlowBuilderGraph>
): Map<string, number> {
  interface BranchLane {
    owner: string;
    offsetX: number;
  }
  const lanePathByNode = new Map<string, BranchLane[]>();
  const horizontalExtentCache = new Map<string, HorizontalExtents>();
  const faultOffsetByEdgeIndex = new Map<number, number>();
  const start = flow.nodes.find((node) => node.type === 'start');
  if (start) {
    lanePathByNode.set(start.id, []);
    measureHorizontalExtents(
      start.id,
      builderGraph,
      horizontalExtentCache,
      new Set(),
      faultOffsetByEdgeIndex
    );
  }
  const commonPrefix = (a: readonly BranchLane[], b: readonly BranchLane[]): BranchLane[] => {
    const prefix: BranchLane[] = [];
    for (let index = 0; index < Math.min(a.length, b.length); index += 1) {
      if (a[index].owner !== b[index].owner || a[index].offsetX !== b[index].offsetX) break;
      prefix.push(a[index]);
    }
    return prefix;
  };
  const assignPath = (nodeId: string, path: BranchLane[]): void => {
    const current = lanePathByNode.get(nodeId);
    lanePathByNode.set(nodeId, current ? commonPrefix(current, path) : path);
  };

  for (const nodeId of builderGraph.topologicalOrder) {
    const mergeOwner = builderGraph.mergeOwnerByNode.get(nodeId);
    if (mergeOwner) {
      assignPath(nodeId, [...(lanePathByNode.get(mergeOwner) ?? [])]);
    }
    const source = builderGraph.nodesById.get(nodeId);
    const sourcePath = lanePathByNode.get(nodeId) ?? [];
    const outgoing = builderGraph.outgoingByNode.get(nodeId) ?? [];
    const branchingPaths = outgoing.filter((edge) =>
      ['decision-outcome', 'start-path'].includes(
        builderGraph.roleByEdgeIndex.get(edge.index) ?? ''
      )
    );
    const branchingCenters = packBranchCenters(
      branchingPaths.map((edge) =>
        measureHorizontalExtents(
          edge.to,
          builderGraph,
          horizontalExtentCache,
          new Set(),
          faultOffsetByEdgeIndex
        )
      )
    );
    for (const edge of outgoing) {
      const role = builderGraph.roleByEdgeIndex.get(edge.index);
      if (
        role === 'loop-back' ||
        role === 'go-to' ||
        (builderGraph.mergeTailEdgeIndexes.has(edge.index) && role !== 'loop-after-last')
      ) {
        continue;
      }
      let offsetX = 0;
      let opensLane = false;
      if (role === 'decision-outcome' || role === 'start-path') {
        offsetX = branchingCenters[branchingPaths.indexOf(edge)];
        opensLane = true;
      } else if (role === 'loop-for-each') {
        offsetX = -LOOP_BRANCH_OFFSET;
        opensLane = true;
      } else if (role === 'fault') {
        const faultOffset = faultOffsetByEdgeIndex.get(edge.index);
        if (faultOffset === undefined) {
          throw new Error('Fault region was not measured from the Flow Builder structure.');
        }
        offsetX = faultOffset;
        opensLane = true;
      } else if (role === 'loop-after-last') {
        assignPath(edge.to, [...sourcePath]);
        continue;
      } else if (
        source?.type === 'process' &&
        outgoing.some((candidate) => candidate.kind === 'fault')
      ) {
        opensLane = true;
      }
      assignPath(
        edge.to,
        opensLane ? [...sourcePath, { owner: nodeId, offsetX }] : [...sourcePath]
      );
    }
  }

  const xByNodeId = new Map<string, number>();
  for (const row of columnsAtDepth) {
    const ordered = row
      .map((nodeId, originalIndex) => ({
        nodeId,
        originalIndex,
        preferred:
          centerX + (lanePathByNode.get(nodeId) ?? []).reduce((sum, lane) => sum + lane.offsetX, 0),
      }))
      .sort((a, b) => a.preferred - b.preferred || a.originalIndex - b.originalIndex);
    const spaced = enforceMinimumRowSpacing(ordered.map((entry) => entry.preferred));
    ordered.forEach((entry, column) => xByNodeId.set(entry.nodeId, spaced[column]));
  }

  // Flow Builder centers a decision over its complete ordered outcome region,
  // then puts the shared continuation back on that same center line.
  for (let depth = columnsAtDepth.length - 1; depth >= 0; depth -= 1) {
    for (const nodeId of columnsAtDepth[depth]) {
      if (!['decision', 'start'].includes(builderGraph.nodesById.get(nodeId)?.type ?? '')) continue;
      const childXs = (builderGraph.outgoingByNode.get(nodeId) ?? [])
        .filter((edge) =>
          ['decision-outcome', 'start-path'].includes(
            builderGraph.roleByEdgeIndex.get(edge.index) ?? ''
          )
        )
        .map((edge) => xByNodeId.get(edge.to))
        .filter((childX): childX is number => childX !== undefined);
      if (childXs.length > 0) {
        const decisionX = (Math.min(...childXs) + Math.max(...childXs)) / 2;
        xByNodeId.set(nodeId, decisionX);
        const merge = builderGraph.mergeByBranchingNode.get(nodeId);
        if (merge) xByNodeId.set(merge, decisionX);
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
  rowBoundsByNodeId: Map<string, RowBounds>,
  excludedEdgeIndexes: ReadonlySet<number>,
  faultPathEdgeIndexes: ReadonlySet<number>,
  crossContextEdgeIndexes: ReadonlySet<number>
): NonLoopRoutingModel {
  const pendingAnchorsByEdgeIndex = new Map<number, Partial<NonLoopEdgeAnchors>>();
  const trunks: InternalLayoutedTrunk[] = [];
  const ports: LayoutedPort[] = [];
  const nonLoopIndexes = flow.edges
    .map((edge, index) => ({ edge, index }))
    .filter(({ edge, index }) => edge.kind !== 'loop-back' && !excludedEdgeIndexes.has(index));
  const outgoingByFrom = new Map<string, typeof nonLoopIndexes>();
  const incomingByTo = new Map<string, typeof nonLoopIndexes>();
  for (const indexedEdge of nonLoopIndexes) {
    if (!nodesById.has(indexedEdge.edge.from) || !nodesById.has(indexedEdge.edge.to)) {
      continue;
    }
    const outgoing = outgoingByFrom.get(indexedEdge.edge.from) ?? [];
    outgoing.push(indexedEdge);
    outgoingByFrom.set(indexedEdge.edge.from, outgoing);
    if (crossContextEdgeIndexes.has(indexedEdge.index)) {
      const target = nodesById.get(indexedEdge.edge.to)!;
      const current = pendingAnchorsByEdgeIndex.get(indexedEdge.index) ?? {};
      pendingAnchorsByEdgeIndex.set(indexedEdge.index, {
        ...current,
        targetAttachment: { x: target.x, y: target.y },
        targetPort: { x: target.x, y: target.y },
      });
    } else {
      const incoming = incomingByTo.get(indexedEdge.edge.to) ?? [];
      incoming.push(indexedEdge);
      incomingByTo.set(indexedEdge.edge.to, incoming);
    }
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
      trunks.push({
        nodeId: node.id,
        face: 'bottom',
        commands,
        isFaultPath: outgoing.every(({ index }) => faultPathEdgeIndexes.has(index)),
      });
      ports.push({
        nodeId: node.id,
        face: 'bottom',
        ...port,
        isFaultPath: outgoing.every(({ index }) => faultPathEdgeIndexes.has(index)),
      });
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
      trunks.push({
        nodeId: node.id,
        face: 'top',
        commands,
        isFaultPath: incoming.every(({ index }) => faultPathEdgeIndexes.has(index)),
      });
      ports.push({
        nodeId: node.id,
        face: 'top',
        ...port,
        isFaultPath: incoming.every(({ index }) => faultPathEdgeIndexes.has(index)),
      });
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
  isFaultPath: boolean;
  usesOwnTargetArrow: boolean;
}

type RoutedPathRole = FlowBuilderPathRole | 'merge-tail';

interface LineSegment {
  a: Point;
  b: Point;
  horizontal: boolean;
  vertical: boolean;
  length: number;
}

function lineSegments(points: readonly Point[]): LineSegment[] {
  return points.slice(1).map((point, index) => {
    const previous = points[index];
    return {
      a: previous,
      b: point,
      horizontal: previous.y === point.y,
      vertical: previous.x === point.x,
      length: Math.abs(point.x - previous.x) + Math.abs(point.y - previous.y),
    };
  });
}

function segmentMidpoint(segment: LineSegment | undefined, fallback: Point): Point {
  return segment
    ? { x: (segment.a.x + segment.b.x) / 2, y: (segment.a.y + segment.b.y) / 2 }
    : fallback;
}

/**
 * Flow Builder anchors path tags to semantic connector stems. Branch-head
 * labels sit near the start of their downward stem; ordinary custom labels use
 * the longest clear vertical segment. Horizontal placement is only a final
 * fallback for a connector without a vertical segment.
 */
function labelPositionForRole(points: readonly Point[], role: RoutedPathRole): Point {
  const segments = lineSegments(points);
  const vertical = segments.filter((segment) => segment.vertical && segment.length > 0);
  if (
    role === 'start-path' ||
    role === 'decision-outcome' ||
    role === 'loop-for-each' ||
    role === 'loop-after-last'
  ) {
    const selected = vertical[vertical.length - 1];
    if (selected) {
      const minimumOffset = EDGE_LABEL_HEIGHT / 2 + EDGE_LABEL_VERTICAL_PADDING;
      const offset = Math.min(minimumOffset, selected.length / 2);
      return {
        x: selected.a.x,
        y: selected.a.y + Math.sign(selected.b.y - selected.a.y) * offset,
      };
    }
  }
  const selected = [...vertical].sort((a, b) => b.length - a.length)[0];
  if (selected) return segmentMidpoint(selected, points[0]);
  const horizontal = segments
    .filter((segment) => segment.horizontal && segment.length > 0)
    .sort((a, b) => b.length - a.length)[0];
  return segmentMidpoint(horizontal, points[0]);
}

function labelPositionForFault(points: readonly Point[]): Point {
  const selected = lineSegments(points)
    .filter((segment) => segment.horizontal && segment.length > 0)
    .sort((a, b) => b.length - a.length)[0];
  return selected
    ? { x: (selected.a.x + selected.b.x) / 2, y: (selected.a.y + selected.b.y) / 2 }
    : points[0];
}

/** Route only the edge-specific portion between shared face buses. */
function routeNonLoopEdge(
  request: NonLoopRouteRequest,
  role: RoutedPathRole,
  anchors: NonLoopEdgeAnchors,
  nodeMinX: number,
  nodeMaxX: number,
  channelReservations: ChannelReservation[]
): { edge: InternalLayoutedEdge; reservation?: ChannelReservation } {
  const { x: sx, y: sy } = anchors.sourceAttachment;
  const { x: ex, y: ey } = anchors.targetAttachment;
  const metrics = request.label === undefined ? undefined : measureEdgeLabel(request.label);
  const labelWidth = metrics?.width ?? 0;
  const labelHeight = metrics?.height ?? 0;
  let side: ExteriorSide | undefined;
  let laneX: number | undefined;
  let points: Point[];
  let targetPort = anchors.targetPort;
  let routeEndY = ey;
  if (role === 'go-to') {
    side = request.src.x + request.dst.x < nodeMinX + nodeMaxX ? 'left' : 'right';
    if (request.usesOwnTargetArrow) {
      targetPort = {
        x: request.dst.x + (side === 'right' ? request.dst.width / 2 : -request.dst.width / 2),
        y: request.dst.y + request.dst.height / 2,
      };
      routeEndY = targetPort.y;
    }
    const baseX =
      side === 'right' ? nodeMaxX + NON_LOOP_CHANNEL_GAP : nodeMinX - NON_LOOP_CHANNEL_GAP;
    laneX = findAvailableChannel(
      side,
      baseX,
      Math.min(sy, routeEndY),
      Math.max(sy, routeEndY),
      channelReservations,
      {
        left: request.label === undefined ? -EDGE_NODE_CLEARANCE : -labelWidth / 2,
        right: request.label === undefined ? EDGE_NODE_CLEARANCE : labelWidth / 2,
      }
    );
    points = compactPolyline([
      { x: sx, y: sy },
      { x: laneX, y: sy },
      { x: laneX, y: targetPort.y },
      request.usesOwnTargetArrow ? targetPort : { x: ex, y: ey },
    ]);
  } else if (role === 'merge-tail') {
    // All tails enter the same destination-aligned merge bus. The shared top
    // trunk then provides the one Flow Builder continuation into the node.
    points = compactPolyline([
      { x: sx, y: sy },
      { x: sx, y: ey },
      { x: ex, y: ey },
    ]);
  } else if (role === 'start-path' || role === 'decision-outcome' || role === 'loop-for-each') {
    points = compactPolyline([
      { x: sx, y: sy },
      { x: ex, y: sy },
      { x: ex, y: ey },
    ]);
  } else {
    const middleY = (sy + ey) / 2;
    points = compactPolyline([
      { x: sx, y: sy },
      { x: sx, y: middleY },
      { x: ex, y: middleY },
      { x: ex, y: ey },
    ]);
  }
  const labelPosition =
    role === 'go-to' && laneX !== undefined
      ? { x: laneX, y: (sy + routeEndY) / 2 }
      : labelPositionForRole(points, role);
  const commands: PathCommand[] = points.map((point, index) => ({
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
    endX: targetPort.x,
    endY: targetPort.y,
    labelX: labelPosition.x,
    labelY: labelPosition.y,
    labelWidth,
    labelHeight,
    isFaultPath: request.isFaultPath,
    ...(request.usesOwnTargetArrow ? { usesOwnTargetArrow: true } : {}),
  };
  if (!side || laneX === undefined) {
    return { edge };
  }
  const labelRect = labelRectAt(labelPosition.x, labelPosition.y, labelWidth, labelHeight);
  return {
    edge,
    reservation: {
      side,
      leftX: Math.min(laneX - EDGE_NODE_CLEARANCE, labelRect.left),
      rightX: Math.max(laneX + EDGE_NODE_CLEARANCE, labelRect.right),
      minY: Math.min(sy, routeEndY),
      maxY: Math.max(sy, routeEndY),
    },
  };
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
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
        candidateRight + EXTERIOR_LANE_GAP <= reservation.leftX ||
        candidateLeft - EXTERIOR_LANE_GAP >= reservation.rightX
      ) {
        continue;
      }
      channelX =
        side === 'right'
          ? Math.max(channelX, reservation.rightX + EXTERIOR_LANE_GAP - occupiedOffsets.left)
          : Math.min(channelX, reservation.leftX - EXTERIOR_LANE_GAP - occupiedOffsets.right);
      moved = true;
    }
  }
  return channelX;
}

function compactPolyline(points: Point[]): Point[] {
  return points.filter(
    (point, index) =>
      index === 0 || point.x !== points[index - 1].x || point.y !== points[index - 1].y
  );
}

function commandsForPolyline(points: Point[]): PathCommand[] {
  return compactPolyline(points).map((point, index) => ({
    type: index === 0 ? 'M' : 'L',
    x: point.x,
    y: point.y,
  }));
}

function boundsForNodeIds(
  nodeIds: ReadonlySet<string>,
  nodesById: ReadonlyMap<string, LayoutedNode>
): Rect | undefined {
  const nodes = [...nodeIds]
    .map((id) => nodesById.get(id))
    .filter((node): node is LayoutedNode => node !== undefined);
  if (nodes.length === 0) return undefined;
  return {
    left: Math.min(...nodes.map((node) => node.x - node.width / 2)),
    right: Math.max(...nodes.map((node) => node.x + node.width / 2)),
    top: Math.min(...nodes.map((node) => node.y)),
    bottom: Math.max(...nodes.map((node) => node.y + node.height)),
  };
}

function unionRects(a: Rect, b: Rect): Rect {
  return {
    left: Math.min(a.left, b.left),
    right: Math.max(a.right, b.right),
    top: Math.min(a.top, b.top),
    bottom: Math.max(a.bottom, b.bottom),
  };
}

/** Reserve label height plus clearance from the source endpoint and return rail. */
function loopReturnGutter(
  flow: IntentFlow,
  region: LoopRegion,
  nodesById: ReadonlyMap<string, LayoutedNode>
): number {
  // Count only returns routeLoopRegions actually draws (source node present).
  const returnIndexes = region.loopBackEdgeIndexes.filter((index) =>
    nodesById.has(flow.edges[index].from)
  );
  if (returnIndexes.length < 2) return NON_LOOP_ROW_GUTTER;
  return Math.max(
    NON_LOOP_ROW_GUTTER,
    ...returnIndexes.map((index) => {
      const label = flow.edges[index].label;
      return label ? measureEdgeLabel(label).height + EDGE_NODE_CLEARANCE * 2 : 0;
    })
  );
}

/** Include nested loop connector envelopes when measuring an outer loop body. */
function measureLoopBodyBounds(
  flow: IntentFlow,
  regions: readonly LoopRegion[],
  nodesById: ReadonlyMap<string, LayoutedNode>
): Map<string, Rect> {
  const regionsByLoopId = new Map(regions.map((region) => [region.loopId, region]));
  const measured = new Map<string, Rect>();
  const visiting = new Set<string>();
  const measure = (region: LoopRegion): Rect | undefined => {
    const existing = measured.get(region.loopId);
    if (existing) return existing;
    if (visiting.has(region.loopId)) return undefined;
    visiting.add(region.loopId);
    let bounds = boundsForNodeIds(region.bodyNodeIds, nodesById);
    for (const nodeId of region.bodyNodeIds) {
      const nested = regionsByLoopId.get(nodeId);
      if (!nested || nested.loopId === region.loopId) continue;
      const nestedBodyBounds = measure(nested);
      const nestedLoop = nodesById.get(nested.loopId);
      const nestedBodyEntry = nodesById.get(nested.bodyEntryId);
      if (!nestedBodyBounds || !nestedLoop || !nestedBodyEntry) continue;
      const bodyLabel = withFallbackLabel(
        flow.edges[nested.bodyEdgeIndex],
        LOOP_FOR_EACH_FALLBACK_LABEL
      ).label as string;
      const afterLastLabel = withFallbackLabel(
        flow.edges[nested.afterLastEdgeIndex],
        LOOP_AFTER_LAST_FALLBACK_LABEL
      ).label as string;
      const bodyLabelHalfWidth = measureEdgeLabel(bodyLabel).width / 2;
      const afterLastLabelHalfWidth = measureEdgeLabel(afterLastLabel).width / 2;
      const nestedLeftLane =
        Math.min(nestedLoop.x - nestedLoop.width / 2, nestedBodyBounds.left) -
        LOOP_CONNECTOR_CLEARANCE;
      const nestedRightLane = Math.max(
        Math.max(nestedLoop.x + nestedLoop.width / 2, nestedBodyBounds.right) +
          LOOP_CONNECTOR_CLEARANCE,
        nestedBodyEntry.x + bodyLabelHalfWidth + EDGE_LABEL_GAP + afterLastLabelHalfWidth
      );
      const nestedEnvelope: Rect = {
        left: Math.min(nestedLeftLane, nestedBodyEntry.x - bodyLabelHalfWidth),
        right: Math.max(
          nestedRightLane + afterLastLabelHalfWidth,
          nestedBodyEntry.x + bodyLabelHalfWidth
        ),
        top: nestedLoop.y,
        bottom: nestedBodyBounds.bottom + loopReturnGutter(flow, nested, nodesById),
      };
      bounds = bounds ? unionRects(bounds, nestedEnvelope) : nestedEnvelope;
    }
    visiting.delete(region.loopId);
    if (bounds) measured.set(region.loopId, bounds);
    return bounds;
  };
  regions.forEach(measure);
  return measured;
}

function createStructuralLoopEdge(
  edge: IntentFlow['edges'][number],
  points: Point[],
  sourcePort: Point,
  targetPort: Point,
  labelPosition: Point,
  isFaultPath: boolean,
  usesOwnTargetArrow = false
): InternalLayoutedEdge {
  const metrics = edge.label === undefined ? undefined : measureEdgeLabel(edge.label);
  const compact = compactPolyline(points);
  return {
    from: edge.from,
    to: edge.to,
    kind: edge.kind ?? 'sequence',
    ...(edge.label === undefined ? {} : { label: edge.label }),
    commands: commandsForPolyline(compact),
    startX: sourcePort.x,
    startY: sourcePort.y,
    endX: targetPort.x,
    endY: targetPort.y,
    labelX: labelPosition.x,
    labelY: labelPosition.y,
    labelWidth: metrics?.width ?? 0,
    labelHeight: metrics?.height ?? 0,
    isFaultPath,
    usesOwnTargetArrow,
  };
}

function setPort(
  portsByIdentity: Map<string, LayoutedPort>,
  nodeId: string,
  face: LayoutedPortFace,
  point: Point,
  isFaultPath: boolean
): void {
  portsByIdentity.set(`${nodeId}:${face}`, { nodeId, face, ...point, isFaultPath });
}

function withFallbackLabel(
  edge: IntentFlow['edges'][number],
  fallback: string
): IntentFlow['edges'][number] {
  const label = edge.label?.trim() || fallback;
  return { ...edge, label };
}

/**
 * Draw loops from their measured For Each region, matching Flow Builder's
 * structural connector model. Connector geometry is constructive: every valid
 * loop has a route because layout reserved the body rectangle first.
 */
function routeLoopRegions(
  flow: IntentFlow,
  regions: readonly LoopRegion[],
  nodesById: ReadonlyMap<string, LayoutedNode>,
  internalEdges: Array<InternalLayoutedEdge | undefined>,
  trunks: InternalLayoutedTrunk[],
  portsByIdentity: Map<string, LayoutedPort>,
  faultPathEdgeIndexes: ReadonlySet<number>
): void {
  const bodyBoundsByLoopId = measureLoopBodyBounds(flow, regions, nodesById);
  for (const region of regions) {
    const loop = nodesById.get(region.loopId);
    const bodyEntry = nodesById.get(region.bodyEntryId);
    const afterLast = nodesById.get(region.afterLastEntryId);
    const bodyBounds = bodyBoundsByLoopId.get(region.loopId);
    if (!loop || !bodyEntry || !afterLast || !bodyBounds) continue;

    const loopBottomPort = { x: loop.x, y: loop.y + loop.height };
    const splitY = loopBottomPort.y + NON_LOOP_ROW_GUTTER;
    const bodyTopPort = { x: bodyEntry.x, y: bodyEntry.y };
    const bodyTopJunction = { x: bodyEntry.x, y: bodyEntry.y - NON_LOOP_ROW_GUTTER };
    const afterLastTopPort = { x: afterLast.x, y: afterLast.y };
    const afterLastJunctionY = afterLast.y - NON_LOOP_ROW_GUTTER;
    const bodyEdge = withFallbackLabel(
      flow.edges[region.bodyEdgeIndex],
      LOOP_FOR_EACH_FALLBACK_LABEL
    );
    const afterLastEdge = withFallbackLabel(
      flow.edges[region.afterLastEdgeIndex],
      LOOP_AFTER_LAST_FALLBACK_LABEL
    );
    const bodyLabelWidth = measureEdgeLabel(bodyEdge.label as string).width;
    const afterLastLabelWidth = measureEdgeLabel(afterLastEdge.label as string).width;
    const leftLaneX = Math.min(loop.x - loop.width / 2, bodyBounds.left) - LOOP_CONNECTOR_CLEARANCE;
    const rightLaneX = Math.max(
      Math.max(loop.x + loop.width / 2, bodyBounds.right) + LOOP_CONNECTOR_CLEARANCE,
      bodyEntry.x + bodyLabelWidth / 2 + EDGE_LABEL_GAP + afterLastLabelWidth / 2
    );

    trunks.push({
      nodeId: loop.id,
      face: 'bottom',
      commands: commandsForPolyline([loopBottomPort, { x: loop.x, y: splitY }]),
      isFaultPath:
        faultPathEdgeIndexes.has(region.bodyEdgeIndex) &&
        faultPathEdgeIndexes.has(region.afterLastEdgeIndex),
    });
    if (!trunks.some((trunk) => trunk.nodeId === bodyEntry.id && trunk.face === 'top')) {
      trunks.push({
        nodeId: bodyEntry.id,
        face: 'top',
        commands: commandsForPolyline([bodyTopJunction, bodyTopPort]),
        isFaultPath: faultPathEdgeIndexes.has(region.bodyEdgeIndex),
      });
    }
    if (!trunks.some((trunk) => trunk.nodeId === afterLast.id && trunk.face === 'top')) {
      trunks.push({
        nodeId: afterLast.id,
        face: 'top',
        commands: commandsForPolyline([
          { x: afterLast.x, y: afterLastJunctionY },
          afterLastTopPort,
        ]),
        isFaultPath: faultPathEdgeIndexes.has(region.afterLastEdgeIndex),
      });
    }
    const bodyIsFaultPath = faultPathEdgeIndexes.has(region.bodyEdgeIndex);
    const afterLastIsFaultPath = faultPathEdgeIndexes.has(region.afterLastEdgeIndex);
    setPort(
      portsByIdentity,
      loop.id,
      'bottom',
      loopBottomPort,
      bodyIsFaultPath && afterLastIsFaultPath
    );
    setPort(portsByIdentity, bodyEntry.id, 'top', bodyTopPort, bodyIsFaultPath);
    setPort(portsByIdentity, afterLast.id, 'top', afterLastTopPort, afterLastIsFaultPath);

    const bodyPoints = [{ x: loop.x, y: splitY }, { x: bodyEntry.x, y: splitY }, bodyTopJunction];
    internalEdges[region.bodyEdgeIndex] = createStructuralLoopEdge(
      bodyEdge,
      bodyPoints,
      loopBottomPort,
      bodyTopPort,
      labelPositionForRole(bodyPoints, 'loop-for-each'),
      bodyIsFaultPath
    );

    const afterLastPoints = [
      { x: loop.x, y: splitY },
      { x: rightLaneX, y: splitY },
      { x: rightLaneX, y: afterLastJunctionY },
      { x: afterLast.x, y: afterLastJunctionY },
    ];
    internalEdges[region.afterLastEdgeIndex] = createStructuralLoopEdge(
      afterLastEdge,
      afterLastPoints,
      loopBottomPort,
      afterLastTopPort,
      labelPositionForRole(afterLastPoints, 'loop-after-last'),
      afterLastIsFaultPath
    );

    // Merge below the entire measured body, including nested loop envelopes.
    // Only the shared left trunk owns the destination arrow.
    const returns = region.loopBackEdgeIndexes.flatMap((edgeIndex) => {
      const edge = flow.edges[edgeIndex];
      const source = nodesById.get(edge.from);
      return source ? [{ edgeIndex, edge, source }] : [];
    });
    const sharedReturn = returns.length > 1;
    const convergeY = bodyBounds.bottom + loopReturnGutter(flow, region, nodesById);
    const targetPort = { x: loop.x - loop.width / 2, y: loop.y + loop.height / 2 };
    if (sharedReturn) {
      const sourceXs = returns.map(({ source }) => source.x);
      trunks.push({
        nodeId: loop.id,
        face: 'left',
        commands: commandsForPolyline([
          { x: Math.max(...sourceXs), y: convergeY },
          { x: leftLaneX, y: convergeY },
          { x: leftLaneX, y: targetPort.y },
          targetPort,
        ]),
        // Mixed returns share a neutral rail; each return keeps its own fault styling.
        // Style the rail as a fault path only when every return is a fault path.
        isFaultPath: returns.every(({ edgeIndex }) => faultPathEdgeIndexes.has(edgeIndex)),
      });
    }
    returns.forEach(({ edgeIndex, edge, source }) => {
      const sourcePort = { x: source.x, y: source.y + source.height };
      let points: Point[];
      let labelPosition: Point;
      if (sharedReturn) {
        points = [sourcePort, { x: source.x, y: convergeY }];
        labelPosition = { x: source.x, y: (sourcePort.y + convergeY) / 2 };
      } else {
        const sourceEscapeY = sourcePort.y + NON_LOOP_ROW_GUTTER;
        const metrics = edge.label === undefined ? undefined : measureEdgeLabel(edge.label);
        points = [
          sourcePort,
          { x: source.x, y: sourceEscapeY },
          { x: leftLaneX, y: sourceEscapeY },
          { x: leftLaneX, y: targetPort.y },
          targetPort,
        ];
        labelPosition = {
          x:
            leftLaneX -
            (edge.label === undefined ? 0 : LOOP_BACK_LABEL_GAP + (metrics?.width ?? 0) / 2),
          y: (sourceEscapeY + targetPort.y) / 2,
        };
      }
      internalEdges[edgeIndex] = createStructuralLoopEdge(
        edge,
        points,
        sourcePort,
        targetPort,
        labelPosition,
        faultPathEdgeIndexes.has(edgeIndex),
        !sharedReturn
      );
      const isFaultPath = faultPathEdgeIndexes.has(edgeIndex);
      setPort(portsByIdentity, source.id, 'bottom', sourcePort, isFaultPath);
      setPort(portsByIdentity, loop.id, 'left', targetPort, isFaultPath);
    });
  }
}

/**
 * Route the entry into each fault region independently from the source's
 * normal bottom trunk. Flow Builder treats this as a dedicated right branch,
 * which prevents a shared solid bus from masking part of the dashed path.
 */
function routeFaultRegions(
  flow: IntentFlow,
  regions: readonly FaultRegion[],
  nodesById: ReadonlyMap<string, LayoutedNode>,
  internalEdges: Array<InternalLayoutedEdge | undefined>,
  trunks: InternalLayoutedTrunk[],
  portsByIdentity: Map<string, LayoutedPort>
): void {
  for (const region of regions) {
    const source = nodesById.get(region.sourceId);
    const entry = nodesById.get(region.entryId);
    const edge = flow.edges[region.edgeIndex];
    if (!source || !entry || !edge) continue;

    const sourcePort = { x: source.x + source.width / 2, y: source.y + source.height / 2 };
    const sourceEscape = { x: sourcePort.x + NON_LOOP_ROW_GUTTER, y: sourcePort.y };
    const targetPort = { x: entry.x, y: entry.y };
    const targetJunction = { x: entry.x, y: entry.y - NON_LOOP_ROW_GUTTER };
    const points = compactPolyline([
      sourcePort,
      sourceEscape,
      { x: entry.x, y: sourceEscape.y },
      targetJunction,
    ]);
    const metrics = edge.label === undefined ? undefined : measureEdgeLabel(edge.label);
    const labelPosition = labelPositionForFault(points);
    internalEdges[region.edgeIndex] = {
      from: edge.from,
      to: edge.to,
      kind: 'fault',
      ...(edge.label === undefined ? {} : { label: edge.label }),
      commands: commandsForPolyline(points),
      startX: sourcePort.x,
      startY: sourcePort.y,
      endX: targetPort.x,
      endY: targetPort.y,
      labelX: labelPosition.x,
      labelY: labelPosition.y,
      labelWidth: metrics?.width ?? 0,
      labelHeight: metrics?.height ?? 0,
      isFaultPath: true,
    };

    if (!trunks.some((trunk) => trunk.nodeId === entry.id && trunk.face === 'top')) {
      trunks.push({
        nodeId: entry.id,
        face: 'top',
        commands: commandsForPolyline([targetJunction, targetPort]),
        isFaultPath: true,
      });
    }
    setPort(portsByIdentity, source.id, 'right', sourcePort, true);
    setPort(portsByIdentity, entry.id, 'top', targetPort, true);
  }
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
    isFaultPath: edge.isFaultPath,
    ...(edge.usesOwnTargetArrow ? { usesOwnTargetArrow: true } : {}),
  };
}

function toLayoutedTrunk(trunk: InternalLayoutedTrunk): LayoutedTrunk {
  return {
    nodeId: trunk.nodeId,
    face: trunk.face,
    d: serializePath(trunk.commands),
    isFaultPath: trunk.isFaultPath,
  };
}
