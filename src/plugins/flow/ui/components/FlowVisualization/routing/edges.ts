/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Orthogonal connector geometry. Produces the SVG path `d` and label-anchor
 * `(lx, ly)` for one edge, given its endpoint boxes and the full box set to
 * route around.
 *
 * Three geometries live here:
 *   - **Collapsed fault stub** — short dashed hop off the source's right edge
 *     terminating in the "Fault" badge (no target visible).
 *   - **Fault → fault-lane** — straight horizontal hop from source right to
 *     target left. Falls back to an orthogonal elbow through the first clear
 *     gutter if the two rows can't share a Y.
 *   - **Main connector** — short vertical stub, fan-out across a shared
 *     horizontal bar, then straight drops into each target column. If the
 *     target column is blocked by intervening boxes, diverts through the
 *     closest clear gutter and re-enters via the row-gap band above the target.
 */

import type { FlowEdgeView } from '../../../../types/FlowData.js';
import {
  BRANCH_STUB,
  COL_GAP,
  FAULT_BADGE_W,
  FAULT_STUB_LEN,
  LABEL_DROP,
  LAYER_GAP,
  Placed,
} from '../layout/types.js';

/** Half the clearance a routed line keeps from a node box. */
const ROUTE_CLEAR = 14;

/** Corner radius applied to elbows on orthogonal connectors. */
export const CORNER_R = 8;

export type Pt = { x: number; y: number };

/**
 * Convert an orthogonal polyline (sequence of waypoints) into an SVG path with
 * rounded corners of radius `r`. Each interior corner shortens its adjacent
 * legs by `r` and joins them with a quadratic Bézier whose control point is
 * the original corner vertex. The number of straight `L` segments stays the
 * same as the input polyline — only the corners change shape.
 */
export function roundedPath(points: Pt[], r: number): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  const parts: string[] = [`M ${points[0].x} ${points[0].y}`];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const cur = points[i];
    const next = points[i + 1];
    const legIn = Math.hypot(cur.x - prev.x, cur.y - prev.y);
    const legOut = Math.hypot(next.x - cur.x, next.y - cur.y);
    // Cap the radius so it never eats more than half of either leg — otherwise
    // very short legs would overshoot and reverse direction.
    const rr = Math.min(r, legIn / 2, legOut / 2);
    if (rr <= 0 || legIn === 0 || legOut === 0) {
      parts.push(`L ${cur.x} ${cur.y}`);
      continue;
    }
    const tIn = rr / legIn;
    const x1 = cur.x - (cur.x - prev.x) * tIn;
    const y1 = cur.y - (cur.y - prev.y) * tIn;
    const tOut = rr / legOut;
    const x2 = cur.x + (next.x - cur.x) * tOut;
    const y2 = cur.y + (next.y - cur.y) * tOut;
    parts.push(`L ${x1} ${y1}`);
    parts.push(`Q ${cur.x} ${cur.y} ${x2} ${y2}`);
  }
  const last = points[points.length - 1];
  parts.push(`L ${last.x} ${last.y}`);
  return parts.join(' ');
}

/**
 * Does a vertical segment at `x` spanning `y1..y2` pass through any node box
 * (other than the edge's own endpoints)? Used to decide whether a long
 * connector's vertical leg needs to divert into a clear gutter.
 */
function verticalHitsBox(
  x: number,
  y1: number,
  y2: number,
  boxes: Placed[],
  exclude: Set<string>
): boolean {
  const lo = Math.min(y1, y2);
  const hi = Math.max(y1, y2);
  return boxes.some((b) => {
    if (exclude.has(b.node.id)) {
      return false;
    }
    return (
      x > b.x - ROUTE_CLEAR && x < b.x + b.w + ROUTE_CLEAR && b.y < hi - 1 && b.y + b.h > lo + 1
    );
  });
}

/**
 * Pick an x for a long edge's vertical leg that clears every node between its
 * endpoints. Tries the target column first (the ideal, straight-in approach),
 * then walks outward through the gaps to either side until one is clear. Falls
 * back to a lane just right of everything if nothing else works.
 */
function clearGutterX(
  preferred: number,
  y1: number,
  y2: number,
  boxes: Placed[],
  exclude: Set<string>
): number {
  if (!verticalHitsBox(preferred, y1, y2, boxes, exclude)) {
    return preferred;
  }
  const edges: number[] = [];
  for (const b of boxes) {
    edges.push(b.x - COL_GAP / 2, b.x + b.w + COL_GAP / 2);
  }
  const candidates = Array.from(new Set(edges)).sort(
    (a, c) => Math.abs(a - preferred) - Math.abs(c - preferred)
  );
  for (const x of candidates) {
    if (!verticalHitsBox(x, y1, y2, boxes, exclude)) {
      return x;
    }
  }
  const rightmost = boxes.reduce((m, b) => Math.max(m, b.x + b.w), 0);
  return rightmost + COL_GAP;
}

/**
 * Sibling context for one edge in a group of edges sharing the same (from, to).
 * `siblingCount === 1` means no fan-out; otherwise the geometry fans each edge
 * into its own arrival lane on the target so every outcome has a visible arrow.
 * `laneGap` is the caller-provided gap between adjacent lanes — the caller sizes
 * it to the widest label chip in the group so chips don't overlap.
 */
export interface EdgeSiblingContext {
  siblingIndex: number;
  siblingCount: number;
  laneGap?: number;
  /**
   * Total number of non-fault, non-GoTo outgoing edges from the source. When
   * > 1, this edge is part of a FAN-OUT from a Decision (or similar branching
   * source) — the connector must elbow near the source so all outcome branches
   * share a common horizontal bar directly below the source (Flow Builder's
   * canonical fan-out geometry). When == 1, the edge is a JOIN — the horizontal
   * bar sits near the target instead, so the merge reads as "entering from
   * the side" rather than "leaving into the void".
   */
  sourceOutgoingCount?: number;
}

/** Default lane spacing when the caller doesn't provide one (unlabeled siblings). */
const DEFAULT_LANE_GAP = 22;

/**
 * Offset applied to a sibling edge's arrival x, centered around the target's
 * midpoint. Lanes may spill outside the target's width when the caller-supplied
 * gap demands it (e.g. wide outcome labels) — that's preferable to occluded
 * chips landing on a single arrival point.
 */
function siblingLaneOffset(siblings: EdgeSiblingContext | undefined): number {
  if (!siblings || siblings.siblingCount <= 1) {
    return 0;
  }
  const gap = siblings.laneGap ?? DEFAULT_LANE_GAP;
  return (siblings.siblingIndex - (siblings.siblingCount - 1) / 2) * gap;
}

/** Geometry for one connector: its SVG path plus where a label chip sits. */
export function edgeGeometry(
  edge: FlowEdgeView,
  from: Placed,
  to: Placed | undefined,
  boxes: Placed[] = [],
  siblings?: EdgeSiblingContext
): { d: string; lx: number; ly: number } {
  let d: string;
  let lx: number;
  let ly: number;

  if (edge.isFaultStub || (edge.isFault && !to)) {
    const sx = from.x + from.w;
    const sy = from.y + from.h / 2;
    const ex = sx + FAULT_STUB_LEN;
    d = roundedPath(
      [
        { x: sx, y: sy },
        { x: ex, y: sy },
      ],
      CORNER_R
    );
    lx = ex + FAULT_BADGE_W / 2;
    ly = sy;
  } else if (edge.isFault && to) {
    // Three fault geometries:
    //  - Same row (target center aligned with source center): straight
    //    horizontal hop from source-right into target-left.
    //  - Target BELOW source (Flow Builder in-decision layout): L-shape —
    //    exit source-right, turn down at target's column, enter target-top.
    //  - Otherwise: 3-leg elbow through a clear gutter.
    const sx = from.x + from.w;
    const sy = from.y + from.h / 2;
    const targetMidY = to.y + to.h / 2;
    if (Math.abs(sy - targetMidY) < 1) {
      const ex = to.x;
      d = roundedPath(
        [
          { x: sx, y: sy },
          { x: ex, y: sy },
        ],
        CORNER_R
      );
      lx = (sx + ex) / 2;
      ly = sy;
    } else if (to.y > from.y + from.h) {
      // Fault target sits on a lower row — L-shape into its top.
      const tcx = to.x + to.w / 2;
      const ey = to.y;
      d = roundedPath(
        [
          { x: sx, y: sy },
          { x: tcx, y: sy },
          { x: tcx, y: ey },
        ],
        CORNER_R
      );
      lx = (sx + tcx) / 2;
      ly = sy;
    } else {
      const ex = to.x;
      const ey = targetMidY;
      const exclude = new Set([from.node.id, to.node.id]);
      const preferred = ex - COL_GAP / 2;
      const turnX = clearGutterX(preferred, sy, ey, boxes, exclude);
      d = roundedPath(
        [
          { x: sx, y: sy },
          { x: turnX, y: sy },
          { x: turnX, y: ey },
          { x: ex, y: ey },
        ],
        CORNER_R
      );
      lx = (sx + ex) / 2;
      ly = sy;
    }
  } else if (!to) {
    const sx = from.x + from.w / 2;
    const sy = from.y + from.h;
    d = `M ${sx} ${sy} L ${sx} ${sy}`;
    lx = sx;
    ly = sy;
  } else {
    // Main connector: short stub → fan-out bar → straight drop into target
    // column. If that column is blocked, divert through the closest clear
    // gutter and re-enter along the row-gap band above the target.
    //
    // When multiple edges share the same (from, to) — e.g. a Decision with
    // several outcomes that all route to the same next element — offset each
    // edge's arrival x by a per-sibling lane so every outcome has a visible
    // arrow rather than N arrows landing on the same pixel.
    const sx = from.x + from.w / 2;
    const sy = from.y + from.h;
    const laneOffset = siblingLaneOffset(siblings);
    // Where this sibling's label chip sits — spread by lane so each outcome's
    // label reads above its own vertical column.
    const outcomeX = to.x + to.w / 2 + laneOffset;
    // Where the arrow actually terminates. When siblings converge on a small
    // target (e.g. many Decision outcomes fanning into one shared End circle),
    // the outcome-column x can sit far outside the target box — the arrowhead
    // would land in empty space beside the End. Clamp the arrival to the
    // target box's center so every arrow lands ON the target; a convergence
    // elbow just above the target hooks each outcome column into that center.
    const halfW = Math.max(0, to.w / 2 - 4);
    const targetCenterX = to.x + to.w / 2;
    const arrivalX = Math.abs(laneOffset) <= halfW ? outcomeX : targetCenterX;
    const needsConvergence = arrivalX !== outcomeX;
    const ex = arrivalX;
    const ey = to.y;
    if (Math.abs(sx - outcomeX) < 2 && !needsConvergence) {
      d = roundedPath(
        [
          { x: sx, y: sy },
          { x: ex, y: ey },
        ],
        CORNER_R
      );
      lx = ex;
      ly = Math.min(sy + BRANCH_STUB + LABEL_DROP, ey - 2);
    } else if (needsConvergence) {
      // Double-elbow: fan-out bar under source → drop through outcome column
      // (where the label rides) → convergence bar just above target → land on
      // target center. Every sibling ends up with an arrowhead on the target,
      // regardless of how wide the label spread is.
      const turnY = sy + BRANCH_STUB;
      const approachY = ey - Math.min(LAYER_GAP / 2, 24);
      d = roundedPath(
        [
          { x: sx, y: sy },
          { x: sx, y: turnY },
          { x: outcomeX, y: turnY },
          { x: outcomeX, y: approachY },
          { x: arrivalX, y: approachY },
          { x: arrivalX, y: ey },
        ],
        CORNER_R
      );
      lx = outcomeX;
      ly = Math.min(turnY + LABEL_DROP, approachY - 2);
    } else {
      const exclude = new Set([from.node.id, to.node.id]);
      const rowSpan = ey - sy;
      // For join edges — a source in one column feeding a target in another,
      // more than ~1.5 rows away — prefer to draw the horizontal segment just
      // ABOVE the target rather than just below the source. The vertical drop
      // then stays inside the source's column all the way down, so the merge
      // reads as "entering the target from the side" (Flow Builder parity)
      // instead of a long horizontal bar cutting across neighbouring branches
      // near the source. We only take this route when BOTH the source column
      // (from source down to the elbow) and the target column (from the elbow
      // down to the target) are actually clear — otherwise we'd cut through
      // an intermediate node.
      const nearTargetTurnY = ey - Math.min(LAYER_GAP / 2, 32);
      // Only elbow near the target for JOIN edges (source has one outgoing).
      // Fan-out edges (Decision with multiple outcomes) MUST elbow near the
      // source so every branch shares a horizontal bar under the source
      // and drops into its own column — Flow Builder's canonical geometry.
      // Elbowing near the target for a fan-out branch causes the branch to
      // drop down inside the source's column then cut horizontally across
      // the graph near the target, crossing sibling branches on the way.
      const isFanOut = (siblings?.sourceOutgoingCount ?? 1) > 1;
      const preferNearTarget =
        !isFanOut &&
        rowSpan > LAYER_GAP * 1.5 &&
        !verticalHitsBox(sx, sy, nearTargetTurnY, boxes, exclude) &&
        !verticalHitsBox(ex, nearTargetTurnY, ey, boxes, exclude);
      const turnY = preferNearTarget ? nearTargetTurnY : sy + BRANCH_STUB;
      const gutterX = clearGutterX(ex, turnY, ey, boxes, exclude);
      if (gutterX === ex) {
        d = roundedPath(
          [
            { x: sx, y: sy },
            { x: sx, y: turnY },
            { x: ex, y: turnY },
            { x: ex, y: ey },
          ],
          CORNER_R
        );
      } else {
        const approachY = ey - Math.min(LAYER_GAP / 2, 24);
        d = roundedPath(
          [
            { x: sx, y: sy },
            { x: sx, y: turnY },
            { x: gutterX, y: turnY },
            { x: gutterX, y: approachY },
            { x: ex, y: approachY },
            { x: ex, y: ey },
          ],
          CORNER_R
        );
      }
      lx = ex;
      ly = Math.min(turnY + LABEL_DROP, ey - 2);
    }
  }

  return { d, lx, ly };
}
