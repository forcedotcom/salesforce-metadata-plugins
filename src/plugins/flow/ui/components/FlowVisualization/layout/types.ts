/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Layout dimensions, geometry constants, and placed-node/group types.
 *
 * These constants define the visual footprint of the canvas — card sizes, row
 * gaps, and the collapsed 264 group container dimensions. Every renderer path
 * (main layout, group boxes, connector router) reads from the same source of
 * truth so a change here propagates coherently.
 */

import type { FlowNodeKind, FlowNodeView, FlowStageStep } from '../../../../types/FlowData.js';

// Element card
export const NODE_W = 260;
export const NODE_H = 64;
export const END_SIZE = 40;

// Orchestrator stage container (Flow Orchestrator canvas)
export const STAGE_W = 300;
/** Header band + "N Steps" section label. */
export const STAGE_HEADER_H = 44;
export const STAGE_STEPS_LABEL_H = 28;
/** Height of each `<stageSteps>` row inside a stage card. */
export const STEP_ROW_H = 44;
/** Bottom inner padding on the stage card. */
export const STAGE_BOTTOM_PAD = 10;

// Row/column spacing on the main spine. Wide enough that adjacent fan-out
// subtrees on a dense decision graph don't share vertical alleys — Flow
// Builder's Auto-Layout Canvas keeps ~80–100px between sibling columns and
// ~85–100px between rows, and anything tighter causes connector lines to
// weave through neighbouring branch labels on large flows.
export const LAYER_GAP = 120;
export const COL_GAP = 140;

// Canvas padding
export const PAD_TOP = 60;
export const PAD_LEFT = 80;
export const PAD_BOTTOM = 90;
export const PAD_RIGHT = 120;

// Group containers (spec: header chip + inset summary card)
export const GROUP_PAD = 22;
export const GROUP_HEADER_H = 34; // header chip band
export const GROUP_INNER_PAD = 12; // padding between the container edge and inner card
export const GROUP_SUMMARY_CARD_H = 60; // the inset "N Elements" summary card
export const GROUP_COLLAPSED_W = NODE_W + 28;
export const GROUP_COLLAPSED_H = GROUP_HEADER_H + GROUP_INNER_PAD * 2 + GROUP_SUMMARY_CARD_H + 4;

// Branch fan-out
export const BRANCH_STUB = 26; // short vertical stub before branches fan out from a fork
export const LABEL_DROP = 16; // how far below the fan-out an outcome chip rides its column

// Collapsed-fault stub: short dashed hop to the "Fault" badge when the fault
// path is folded away. Flow Builder keeps the badge visible so the branch
// stays discoverable.
export const FAULT_STUB_LEN = 48;
export const FAULT_BADGE_W = 56;

/**
 * Conservative pixel width of a `GoToChip` given the target label. Matches the
 * rendered chip's `padding: '2px 8px'` (16px horizontal), the 4px gap between
 * the arrow glyph and the label, and ~8px for the arrow itself; per-character
 * width is a comfortable upper bound for the SLDS font stack at 11px (widest
 * glyphs peak ~7.5px, but headroom keeps the bracket clear on capitals like
 * "MMMM"). Shared between the layout bounds pass and the canvas router so the
 * bracket / canvas width and the actual chip rendering stay in step.
 */
export const GOTO_CHIP_PAD = 16;
export const GOTO_CHIP_ARROW = 8 + 4;
export const GOTO_CHIP_PER_CHAR = 8;
export function goToChipWidth(label: string): number {
  return GOTO_CHIP_PAD + GOTO_CHIP_ARROW + Math.max(1, label.length) * GOTO_CHIP_PER_CHAR;
}

// Right-side lane geometry for fault branches. Widened so the fault subtree
// clears the rightmost fan-out column below a Loop (After-Last's rightmost
// outcome sits in maxMainCx; the extra gap keeps the fault End marker from
// stacking on top of an outcome End at the same row).
export const FAULT_LANE_GAP = 200;

// Loop bracket: rounded enclosure Flow Builder's Auto-Layout Canvas draws
// around a Loop's body. The bracket wraps every element reachable from
// `<nextValueConnector>` and carries "For Each" / "After Last" chip labels
// on its top edges. Padding is measured from the tightest bounding box of
// the body nodes; the loop card itself sits above the bracket, so LOOP_PAD_TOP
// leaves room for the "For Each"/"After Last" chips that ride the top edge.
export const LOOP_PAD_X = 44;
export const LOOP_PAD_TOP = 40;
// Bottom padding leaves visible clearance below the body-return convergence
// line (drawn at deepestBodyBottom + ~44). Must stay below the effective
// vertical distance to the next row (LAYER_GAP + row_top_offset) so the
// After-Last target's row lands cleanly OUTSIDE the bracket.
export const LOOP_PAD_BOTTOM = 60;

/** A placed node on the canvas — its box coordinates plus its center x. */
export interface Placed {
  node: FlowNodeView;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
}

/** Bounding box for a canvas group container. */
export interface PlacedGroup {
  id: string;
  label: string;
  count: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * A Loop's authored bracket: the rounded enclosure Flow Builder draws around
 * every element reachable from `<nextValueConnector>` (the "For Each" branch).
 * The bracket wraps the body, carries the "For Each" / "After Last" chip
 * labels on its top edges, and stands in for the implicit body→loop return
 * path so no individual back-edge is drawn.
 */
export interface PlacedLoop {
  loopId: string;
  /** Node ids inside the bracket (the loop node itself is NOT included). */
  bodyIds: Set<string>;
  /** Anchors for the chip labels on the bracket's top edges (content coords). */
  forEachChip: { x: number; y: number };
  afterLastChip: { x: number; y: number };
  /**
   * The `<noMoreValuesConnector>` target — the element the flow continues to
   * once the loop exits. Flow Builder's Auto-Layout Canvas treats the bracket's
   * right arm as the visual "After Last" path, so the loop → after-last edge is
   * suppressed and a short stub is drawn from the bracket's bottom-center to
   * the top of this target instead. Undefined when After Last terminates in a
   * synthetic End (no downstream element).
   */
  afterLastTargetId?: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  width: number;
  height: number;
  placed: Placed[];
  byId: Map<string, Placed>;
  groups: PlacedGroup[];
  /** Loop brackets — one per Loop element whose For Each branch has a body. */
  loops: PlacedLoop[];
  /**
   * Edges that must NOT be drawn as connectors — implicit in a loop bracket's
   * return path (body → loop) or replaced by a chip on the bracket (loop → body
   * "For Each" and loop → after "After Last"). Keys are `${from}->${to}`.
   */
  suppressedEdges: Set<string>;
  /**
   * X of the main spine's axis (the Start/root trunk), in content coordinates.
   * The viewport centers this on screen so the flow reads centered the way it
   * does in Flow Builder — rather than centering the full bounding box, which
   * the right-side fault lane and fan-out branches would drag off-center.
   */
  spineCenterX: number;
}

/**
 * Every element card has a uniform footprint — icon + label + type only (Flow
 * Builder parity), so all cards share NODE_H. End is the small terminal circle;
 * a collapsed 264 group reserves its own taller/wider container footprint;
 * orchestrator stages grow with their step count so every step row is visible.
 */
export function sizeFor(node: { kind: FlowNodeKind; steps?: FlowStageStep[] }): {
  w: number;
  h: number;
} {
  if (node.kind === 'end') {
    return { w: END_SIZE, h: END_SIZE };
  }
  if (node.kind === 'group') {
    return { w: GROUP_COLLAPSED_W, h: GROUP_COLLAPSED_H };
  }
  if (node.kind === 'stage' && node.steps && node.steps.length > 0) {
    const h =
      STAGE_HEADER_H + STAGE_STEPS_LABEL_H + node.steps.length * STEP_ROW_H + STAGE_BOTTOM_PAD;
    return { w: STAGE_W, h };
  }
  return { w: NODE_W, h: NODE_H };
}

/** Order a node's outgoing edges: primary path first, then default, then fault. */
export function edgeRank(e: { isFault?: boolean; isDefault?: boolean }): number {
  if (e.isFault) {
    return 2;
  }
  if (e.isDefault) {
    return 1;
  }
  return 0;
}
