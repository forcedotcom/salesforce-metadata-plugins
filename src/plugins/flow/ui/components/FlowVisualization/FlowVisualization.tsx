/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow Builder–style renderer for a parsed `.flow-meta.xml`.
 *
 * Everything the read-only visualizer needs — the top-to-bottom layout engine
 * (longest-path layering + barycenter X + the right-side fault lane), the
 * 262 expand/collapse and 264 group transforms, connector routing, the element
 * inspector, the categorized Resources panel, and the toggleable legend — lives
 * here. The algorithms are carried verbatim from the proven prototype; only the
 * chrome icons (inline SVGs, no third-party dependency) and design tokens are
 * adapted to this repo.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { CanvasViewport } from './CanvasViewport';
import { CanvasLegend, LegendItem } from './CanvasLegend';
import { FlowElementIcon } from './FlowElementIcon';
import { SCHEMA_TOKENS as T } from './theme';
import type {
  FlowModelView,
  FlowNodeView,
  FlowEdgeView,
  FlowNodeKind,
  FlowDetailGroupView,
  FlowResourceCategoryView,
  FlowResourceView,
} from '../../../types/FlowData';

/* --------------------------- Inline chrome icons --------------------------- */

/**
 * Small stroke-based chrome glyphs (chevrons, toolbox category icons, panel
 * controls), inlined as SVGs following lucide's geometry so we carry no icon
 * dependency. Each accepts lucide-style `size` / `color` / `strokeWidth` props;
 * `color` defaults to `currentColor` so the parent drives it. Element glyphs
 * are unaffected — they still come from `FlowElementIcon`.
 */
interface ChromeIconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}
function chromeSvg(
  { size = 16, color = 'currentColor', strokeWidth = 2 }: ChromeIconProps,
  children: React.ReactNode
) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

const ChevronDown = (p: ChromeIconProps) => chromeSvg(p, <path d="m6 9 6 6 6-6" />);
const ChevronRight = (p: ChromeIconProps) => chromeSvg(p, <path d="m9 18 6-6-6-6" />);
const ChevronLeft = (p: ChromeIconProps) => chromeSvg(p, <path d="m15 18-6-6 6-6" />);
const X = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </>
  );
const Maximize2 = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <polyline points="15 3 21 3 21 9" />
      <polyline points="9 21 3 21 3 15" />
      <line x1="21" x2="14" y1="3" y2="10" />
      <line x1="3" x2="10" y1="21" y2="14" />
    </>
  );
const Minimize2 = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <polyline points="4 14 10 14 10 20" />
      <polyline points="20 10 14 10 14 4" />
      <line x1="14" x2="21" y1="10" y2="3" />
      <line x1="3" x2="10" y1="21" y2="14" />
    </>
  );
const Database = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M3 5V19A9 3 0 0 0 21 19V5" />
      <path d="M3 12A9 3 0 0 0 21 12" />
    </>
  );
const FileText = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <path d="M10 9H8" />
      <path d="M16 13H8" />
      <path d="M16 17H8" />
    </>
  );
const Flag = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
      <line x1="4" x2="4" y1="22" y2="15" />
    </>
  );
const GitBranch = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <line x1="6" x2="6" y1="3" y2="15" />
      <circle cx="18" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M18 9a9 9 0 0 1-9 9" />
    </>
  );
const Hash = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <line x1="4" x2="20" y1="9" y2="9" />
      <line x1="4" x2="20" y1="15" y2="15" />
      <line x1="10" x2="8" y1="3" y2="21" />
      <line x1="16" x2="14" y1="3" y2="21" />
    </>
  );
const LayoutGrid = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <rect width="7" height="7" x="3" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="14" rx="1" />
      <rect width="7" height="7" x="3" y="14" rx="1" />
    </>
  );
const ListChecks = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <path d="m3 17 2 2 4-4" />
      <path d="m3 7 2 2 4-4" />
      <path d="M13 6h8" />
      <path d="M13 12h8" />
      <path d="M13 18h8" />
    </>
  );
const Sigma = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <path d="M18 7V5a1 1 0 0 0-1-1H6.5a.5.5 0 0 0-.4.8l4.5 6a2 2 0 0 1 0 2.4l-4.5 6a.5.5 0 0 0 .4.8H17a1 1 0 0 0 1-1v-2" />
  );
const Terminal = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <polyline points="4 17 10 11 4 5" />
      <line x1="12" x2="20" y1="19" y2="19" />
    </>
  );
const TypeIcon = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <polyline points="4 7 4 4 20 4 20 7" />
      <line x1="9" x2="15" y1="20" y2="20" />
      <line x1="12" x2="12" y1="4" y2="20" />
    </>
  );
const Zap = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />
  );

/* ------------------------------- Component --------------------------------- */

interface FlowVisualizationProps {
  fileName?: string;
  pluginName?: string;
  model?: FlowModelView;
  error?: string;
}

const NODE_W = 260;
const NODE_H = 64;
const END_SIZE = 40;
const LAYER_GAP = 70;
const COL_GAP = 56;
const PAD_TOP = 60;
const PAD_LEFT = 80;
const PAD_BOTTOM = 90;
const PAD_RIGHT = 120;
const GROUP_PAD = 22;
// Collapsed 264 group container footprint. The container wraps a header chip
// (its own row on top) and an inset summary card ("N Elements · connections").
const GROUP_HEADER_H = 34; // header chip band
const GROUP_INNER_PAD = 12; // padding between the container edge and inner card
const GROUP_SUMMARY_CARD_H = 60; // the inset "N Elements" summary card
const GROUP_COLLAPSED_W = NODE_W + 28;
const GROUP_COLLAPSED_H =
  GROUP_HEADER_H + GROUP_INNER_PAD * 2 + GROUP_SUMMARY_CARD_H + 4;
const BRANCH_STUB = 26; // short vertical stub before branches fan out from a fork
const LABEL_DROP = 16; // how far below the fan-out an outcome chip rides its column
// Collapsed-fault stub: a short dashed hop off the element's right edge that
// terminates in the "Fault" badge (target + downstream hidden). Flow Builder
// keeps the badge visible so the fault path stays discoverable when folded.
const FAULT_STUB_LEN = 48;
const FAULT_BADGE_W = 56; // ~"Fault" + chevron chip half-width reservation

/**
 * Salesforce Flow Builder groups elements into categories and colors them by
 * category; we mirror that for familiarity. Each color is a themed token, so
 * the tiles re-paint correctly across VS Code Dark+/Light+/High Contrast.
 */
function kindColor(kind: FlowNodeKind): string {
  switch (kind) {
    case 'start':
      return T.flowStart;
    case 'end':
      return T.statusNegative;
    case 'screen':
      return T.flowInteraction;
    case 'action':
      return T.flowAction;
    case 'subflow':
      return T.flowOrchestration;
    case 'recordCreate':
    case 'recordUpdate':
    case 'recordLookup':
    case 'recordDelete':
      return T.flowData;
    case 'decision':
    case 'loop':
    case 'assignment':
    case 'collectionProcessor':
    case 'wait':
    case 'transform':
    case 'customError':
      return T.flowLogic;
    default:
      return T.flowLogic;
  }
}

/**
 * The element's icon tile, shaped the way Flow Builder shapes its nodes:
 * - Start / End → circle (terminals)
 * - Decision → rhombus (the classic flowchart diamond)
 * - everything else → rounded square
 *
 * The rhombus is a 45°-rotated square with the glyph counter-rotated so it
 * stays upright. Used on the canvas node, the sidebar detail header, and the
 * legend so the shape language is identical everywhere.
 */
type TileShape = 'circle' | 'rhombus' | 'square';
function tileShape(kind: FlowNodeKind): TileShape {
  if (kind === 'start' || kind === 'end') return 'circle';
  if (kind === 'decision') return 'rhombus';
  return 'square';
}

function ShapedTile({ kind, size, glyph }: { kind: FlowNodeKind; size: number; glyph: number }) {
  const shape = tileShape(kind);
  const borderRadius = shape === 'circle' ? '50%' : T.radiusMd;
  // All shapes share the same `size` outer footprint. The inner colored box is
  // scaled per shape so they read as equal visual weight: a square's straight
  // edges fill more than a circle, so it's inset slightly; a rotated square's
  // diagonal is its width, so box = size/√2 makes the diamond's points land
  // exactly on the same footprint as the circle's diameter.
  const factor = shape === 'rhombus' ? 1 / Math.SQRT2 : shape === 'square' ? 0.9 : 1;
  const box = Math.round(size * factor);
  return (
    <span
      style={{
        flexShrink: 0,
        width: size,
        height: size,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <span
        style={{
          width: box,
          height: box,
          borderRadius,
          backgroundColor: kindColor(kind),
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: shape === 'rhombus' ? 'rotate(45deg)' : undefined,
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            transform: shape === 'rhombus' ? 'rotate(-45deg)' : undefined,
          }}
        >
          <FlowElementIcon kind={kind} size={glyph} color={T.textInverse} />
        </span>
      </span>
    </span>
  );
}

interface Placed {
  node: FlowNodeView;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number; // center x
}

interface PlacedGroup {
  id: string;
  label: string;
  count: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Layout {
  width: number;
  height: number;
  placed: Placed[];
  byId: Map<string, Placed>;
  groups: PlacedGroup[];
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
 * Builder parity), so all cards share NODE_H. End is the small terminal circle.
 */
function sizeFor(node: FlowNodeView): { w: number; h: number } {
  if (node.kind === 'end') return { w: END_SIZE, h: END_SIZE };
  // A collapsed 264 group renders as its own container: a header chip on top
  // plus a boxed "N Elements · connections" summary card inside. That's taller
  // and a touch wider than a normal element card, so it reserves its own
  // footprint (mirrors the spec's Collapsed container).
  if (node.kind === 'group') return { w: GROUP_COLLAPSED_W, h: GROUP_COLLAPSED_H };
  return { w: NODE_W, h: NODE_H };
}

/** Order a node's outgoing edges: primary path first, then default, then fault. */
function edgeRank(e: FlowEdgeView): number {
  if (e.isFault) return 2;
  if (e.isDefault) return 1;
  return 0;
}

function rootIds(model: FlowModelView): string[] {
  const starts = model.nodes.filter((n) => n.kind === 'start').map((n) => n.id);
  return starts.length
    ? starts
    : model.nodes.filter((n) => !model.edges.some((e) => e.to === n.id)).map((n) => n.id);
}

/**
 * The merge point of a branching element: the first node where ALL of its
 * outgoing branches re-converge (its immediate post-dominator). Collapsing the
 * element folds every branch away and reroutes a single connector straight to
 * this node — mirroring Flow Builder's auto-layout collapse (262). Returns
 * undefined when the branches don't reconverge (e.g. each ends in its own End),
 * in which case collapse simply hides the whole subtree.
 */
function branchMergePoint(model: FlowModelView, sourceId: string): string | undefined {
  const out = model.edges.filter((e) => e.from === sourceId && !e.isFault);
  if (out.length < 2) return undefined;

  // For each branch, the set of nodes reachable from it (without re-entering
  // the source). The merge point is the earliest node common to all branches.
  const reachPerBranch = out.map((e) => {
    const seen = new Set<string>();
    const q = [e.to];
    while (q.length) {
      const id = q.shift()!;
      if (seen.has(id) || id === sourceId) continue;
      seen.add(id);
      for (const o of model.edges) {
        if (o.from === id && !o.isFault && o.to !== sourceId) q.push(o.to);
      }
    }
    return seen;
  });

  // Candidates: nodes reachable from every branch. Pick the one closest to the
  // source (smallest BFS distance over non-fault edges).
  let common: Set<string> = new Set(reachPerBranch[0]);
  for (let i = 1; i < reachPerBranch.length; i++) {
    const s = reachPerBranch[i];
    common = new Set([...common].filter((id) => s.has(id)));
  }
  if (common.size === 0) return undefined;

  const dist = new Map<string, number>();
  const q: Array<[string, number]> = [[sourceId, 0]];
  while (q.length) {
    const [id, d] = q.shift()!;
    if (dist.has(id)) continue;
    dist.set(id, d);
    for (const o of model.edges) if (o.from === id && !o.isFault) q.push([o.to, d + 1]);
  }
  let best: string | undefined;
  let bestD = Infinity;
  for (const id of common) {
    const d = dist.get(id) ?? Infinity;
    if (d < bestD) {
      bestD = d;
      best = id;
    }
  }
  return best;
}

/**
 * Apply 262 expand/collapse to the model. Two independent concerns:
 *
 *  - **Branch collapse** (`collapsedBranches`) — Decisions/Loops with ≥2 outcomes
 *    that reconverge. Hide every node strictly between the element and its merge
 *    point, then add a synthetic connector straight to the merge point so the
 *    spine stays continuous.
 *
 *  - **Fault collapse** (`collapsedFaults`) — fault-owning elements. Flow Builder
 *    keeps the "Fault" badge on the canvas while hiding the fault branch's
 *    downstream content. So we RETAIN the fault edge (marked `isFaultStub` so it
 *    renders as a short dashed stub + badge off the source) but make it
 *    non-traversable, hiding any node reachable ONLY through it.
 *
 * Nodes still reachable by an independent path are never hidden.
 */
function applyCollapse(
  model: FlowModelView,
  collapsedBranches: Set<string>,
  collapsedFaults: Set<string>
): FlowModelView {
  if (collapsedBranches.size === 0 && collapsedFaults.size === 0) return model;

  const idset = new Set(model.nodes.map((n) => n.id));
  const syntheticEdges: FlowEdgeView[] = [];
  // Branch sources whose real out-edges are replaced by a synthetic reroute.
  const suppressedFrom = new Set<string>();

  for (const id of collapsedBranches) {
    if (!idset.has(id)) continue;
    const merge = branchMergePoint(model, id);
    if (merge) {
      suppressedFrom.add(id);
      syntheticEdges.push({ from: id, to: merge, label: undefined });
    } else {
      // No reconvergence — fall back to suppressing this element's outgoing
      // branches entirely (branches that each dead-end).
      suppressedFrom.add(id);
    }
  }

  // Which edges survive branch collapse: drop the real outgoing edges of any
  // collapsed branch source, then add the synthetic reroutes.
  const keptEdges = model.edges.filter((e) => {
    if (suppressedFrom.has(e.from)) {
      const hasMerge = syntheticEdges.some((s) => s.from === e.from);
      if (hasMerge) return false; // branching collapse: all real out-edges gone
      return !e.isFault; // dead-end branch collapse: keep main path, drop fault
    }
    return true;
  });
  const allEdges = [...keptEdges, ...syntheticEdges];

  // A fault edge whose source is fault-collapsed is retained but NOT traversed
  // during reachability, so its target/downstream fold away while the edge
  // itself survives to render as a stub + badge.
  const isCollapsedFaultEdge = (e: FlowEdgeView) =>
    !!e.isFault && collapsedFaults.has(e.from) && idset.has(e.from);

  // Reachability from roots over the surviving edges → anything unreachable is
  // hidden (the folded-away subtree). Collapsed fault edges are non-traversable.
  const reachable = new Set<string>();
  const q = [...rootIds(model)];
  while (q.length) {
    const cur = q.shift()!;
    if (reachable.has(cur)) continue;
    reachable.add(cur);
    for (const e of allEdges) {
      if (e.from !== cur || reachable.has(e.to)) continue;
      if (isCollapsedFaultEdge(e)) continue; // don't walk through a collapsed fault
      q.push(e.to);
    }
  }

  // Keep an edge if both ends are visible, OR it's a collapsed fault edge whose
  // source is visible — the latter becomes a stub (target now hidden). Mark the
  // stub flag only when the target actually dropped out (a fault target that is
  // also reachable via a normal path stays a normal fault edge).
  const edges: FlowEdgeView[] = [];
  for (const e of allEdges) {
    if (!reachable.has(e.from)) continue;
    if (reachable.has(e.to)) {
      edges.push(e);
    } else if (isCollapsedFaultEdge(e)) {
      edges.push({ ...e, isFaultStub: true });
    }
  }

  return {
    ...model,
    nodes: model.nodes.filter((n) => reachable.has(n.id)),
    edges,
  };
}

/**
 * Apply 264 group collapse. Each collapsed group's member elements are removed
 * and replaced by a single synthetic summary node (kind 'group'); edges that
 * crossed the group boundary are rerouted to/from that summary node so the
 * spine stays connected.
 */
function applyGroupCollapse(model: FlowModelView, collapsedGroups: Set<string>): FlowModelView {
  if (!model.groups || collapsedGroups.size === 0) return model;

  let nodes = model.nodes;
  let edges = model.edges;
  let groups = model.groups;

  for (const group of model.groups) {
    if (!collapsedGroups.has(group.id)) continue;
    const members = new Set(group.memberIds);
    const present = group.memberIds.filter((id) => nodes.some((n) => n.id === id));
    if (present.length === 0) continue;

    const summaryId = `__group__${group.id}`;

    // Count connections crossing the group boundary (on the pre-reroute edge
    // set, before de-duplication) so the collapsed container can report
    // "N incoming, M outgoing connections" the way the spec's summary card does.
    let incomingCount = 0;
    let outgoingCount = 0;
    for (const e of edges) {
      const fromIn = members.has(e.from);
      const toIn = members.has(e.to);
      if (fromIn && toIn) continue;
      if (toIn) incomingCount += 1;
      if (fromIn) outgoingCount += 1;
    }

    const summaryNode: FlowNodeView = {
      id: summaryId,
      kind: 'group' as FlowNodeKind,
      label: group.label,
      typeLabel: 'Group',
      metaTypeLabel: group.groupType ?? 'Group',
      detail: `${present.length} element${present.length === 1 ? '' : 's'}`,
      groupConnections: { incoming: incomingCount, outgoing: outgoingCount },
    };

    const rerouted: FlowEdgeView[] = [];
    const seen = new Set<string>();
    for (const e of edges) {
      const fromIn = members.has(e.from);
      const toIn = members.has(e.to);
      if (fromIn && toIn) continue; // internal edge — folded away
      if (!fromIn && !toIn) {
        rerouted.push(e);
        continue;
      }
      const from = fromIn ? summaryId : e.from;
      const to = toIn ? summaryId : e.to;
      if (from === to) continue;
      const key = `${from}->${to}:${e.label ?? ''}:${e.isFault ? 'f' : ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      rerouted.push({ ...e, from, to });
    }

    nodes = [...nodes.filter((n) => !members.has(n.id)), summaryNode];
    edges = rerouted;
    // Keep the group in the list (so its summary can be expanded again) but it
    // no longer paints a container box while collapsed.
    groups = groups.map((g) => g);
  }

  return { ...model, nodes, edges, groups };
}

/** Full view transform: group collapse first, then branch/fault collapse. */
export function visibleModel(
  model: FlowModelView,
  collapsedBranches: Set<string>,
  collapsedFaults: Set<string>,
  collapsedGroups: Set<string>
): FlowModelView {
  return applyCollapse(
    applyGroupCollapse(model, collapsedGroups),
    collapsedBranches,
    collapsedFaults
  );
}

/** Bounding boxes for any groups whose members are placed. */
function placeGroups(model: FlowModelView, byId: Map<string, Placed>): PlacedGroup[] {
  if (!model.groups || model.groups.length === 0) return [];
  const out: PlacedGroup[] = [];
  for (const g of model.groups) {
    const members = g.memberIds.map((id) => byId.get(id)).filter((p): p is Placed => Boolean(p));
    if (members.length === 0) continue;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const m of members) {
      minX = Math.min(minX, m.x);
      minY = Math.min(minY, m.y);
      maxX = Math.max(maxX, m.x + m.w);
      maxY = Math.max(maxY, m.y + m.h);
    }
    // The container reserves a full-width header-bar band on top (attached to
    // the box, spec parity) — so the top padding is the header height, and the
    // member nodes start below it.
    out.push({
      id: g.id,
      label: g.label,
      count: members.length,
      x: minX - GROUP_PAD,
      y: minY - GROUP_PAD - GROUP_HEADER_H,
      w: maxX - minX + GROUP_PAD * 2,
      h: maxY - minY + GROUP_PAD * 2 + GROUP_HEADER_H,
    });
  }
  return out;
}

// Right-side lane geometry for fault branches.
const FAULT_LANE_GAP = 90; // gap between the main spine and the fault lane

/**
 * Structured layout — the single layout this read-only visualizer uses.
 *
 * The MAIN flow (everything reachable WITHOUT taking a fault edge) is laid out
 * top-to-bottom on a clean vertical spine: each element sits in its own row,
 * branch outcomes (decision/loop) fan out horizontally within their row.
 *
 * FAULT branches are kept out of the spine and parked in a compact lane to the
 * right: each fault target (and the small chain hanging off it) is placed at
 * the same row as the element that faults, so a short horizontal "Fault" hop
 * connects them. This keeps error handling readable-but-secondary instead of
 * stretching long diagonals across the canvas.
 */
function computeLayout(model: FlowModelView): Layout {
  const ids = model.nodes.map((n) => n.id);
  const idset = new Set(ids);
  const incoming = new Map<string, FlowEdgeView[]>();
  const outgoing = new Map<string, FlowEdgeView[]>();
  for (const id of ids) {
    incoming.set(id, []);
    outgoing.set(id, []);
  }
  for (const e of model.edges) {
    if (!idset.has(e.from) || !idset.has(e.to)) continue;
    outgoing.get(e.from)!.push(e);
    incoming.get(e.to)!.push(e);
  }

  // 1. Partition nodes: "main" = reachable from start without ever crossing a
  //    fault edge; "fault" = only reachable via a fault edge.
  const starts = model.nodes.filter((n) => n.kind === 'start').map((n) => n.id);
  const roots = starts.length ? starts : ids.filter((id) => incoming.get(id)!.length === 0);
  const mainSet = new Set<string>();
  {
    const q = [...roots];
    while (q.length) {
      const id = q.shift()!;
      if (mainSet.has(id)) continue;
      mainSet.add(id);
      for (const e of outgoing.get(id)!) {
        if (e.isFault) continue; // don't follow fault edges into the main spine
        if (!mainSet.has(e.to)) q.push(e.to);
      }
    }
  }

  // 2. Layer (row) assignment via longest path over NON-fault edges only, so a
  //    fault target's depth never pushes the main spine around.
  const layer = new Map<string, number>();
  const visiting = new Set<string>();
  const depth = (id: string): number => {
    if (layer.has(id)) return layer.get(id)!;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    let max = 0;
    for (const e of incoming.get(id)!) {
      if (e.from === id || e.isFault) continue;
      max = Math.max(max, depth(e.from) + 1);
    }
    visiting.delete(id);
    layer.set(id, max);
    return max;
  };
  for (const id of ids) depth(id);

  // Fault subtrees: a fault target should sit at the SAME row as the element
  // that faults (so the horizontal "Fault" hop is level), and anything hanging
  // off it (e.g. Error → End) steps DOWN one row each. Walk each fault target's
  // subtree over non-fault edges and re-stamp rows from the faulting element's
  // row, overriding the longest-path numbers (which are meaningless for nodes
  // only reachable through a fault edge).
  const faultParent = new Map<string, string>();
  for (const e of model.edges) if (e.isFault) faultParent.set(e.to, e.from);
  for (const [target, source] of faultParent) {
    const baseRow = layer.get(source) ?? 0;
    const stamped = new Set<string>();
    const walk = (id: string, row: number) => {
      if (stamped.has(id) || mainSet.has(id)) return;
      stamped.add(id);
      layer.set(id, row);
      for (const e of outgoing.get(id) ?? []) {
        if (e.isFault) continue;
        walk(e.to, row + 1);
      }
    };
    walk(target, baseRow);
  }

  // 3. DFS order for stable left-to-right sibling ordering on the main spine.
  const order = new Map<string, number>();
  let seq = 0;
  const seen = new Set<string>();
  const dfs = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    order.set(id, seq++);
    const outs = [...outgoing.get(id)!].sort((a, b) => edgeRank(a) - edgeRank(b));
    for (const e of outs) if (!e.isFault) dfs(e.to);
  };
  for (const r of roots) dfs(r);
  for (const id of ids) if (!seen.has(id)) dfs(id);

  // 4. X position. Main spine, laid out so a branching element sits CENTERED
  //    over its children (Flow Builder parity) instead of left-aligned above the
  //    first branch. A single top-down barycenter pass packs children rightward
  //    from the fork, which biases the whole spine left; we instead relax the
  //    positions with alternating down/up passes:
  //      - down pass: each node wants the average of its parents' x;
  //      - up pass:   each node wants the average of its children's x;
  //    after each pass every row is re-centered on the barycenter it wanted, so
  //    overlap resolution never pushes the row permanently to the right.
  const cx = new Map<string, number>();
  const slot = NODE_W + COL_GAP;
  const mainLayers = new Map<number, FlowNodeView[]>();
  for (const n of model.nodes) {
    if (!mainSet.has(n.id)) continue;
    const l = layer.get(n.id) ?? 0;
    (mainLayers.get(l) ?? mainLayers.set(l, []).get(l)!).push(n);
  }
  const mainLayerKeys = [...mainLayers.keys()].sort((a, b) => a - b);
  for (const k of mainLayerKeys) {
    mainLayers.get(k)!.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  }

  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

  /** Position one row at its per-node desired x, resolving overlaps while
   *  keeping the row's mean anchored on the mean of the desired positions (so
   *  the packing doesn't drift the row left or right of its true barycenter). */
  const placeRow = (row: FlowNodeView[], desired: number[]) => {
    const xs: number[] = [];
    let lastX = -Infinity;
    for (let i = 0; i < row.length; i++) {
      const x = Math.max(desired[i], lastX + slot);
      xs[i] = x;
      lastX = x;
    }
    // Anchor the packed row back onto the barycenter it asked for. Only the
    // resolved (finite) desired positions count toward the anchor.
    const known = desired.filter((v) => Number.isFinite(v));
    if (known.length) {
      const shift =
        avg(known) - avg(xs.filter((_, i) => Number.isFinite(desired[i])));
      for (let i = 0; i < xs.length; i++) xs[i] += shift;
    }
    for (let i = 0; i < row.length; i++) cx.set(row[i].id, xs[i]);
  };

  // Seed: top-down from parents (roots fall back to their slot index).
  for (const k of mainLayerKeys) {
    const row = mainLayers.get(k)!;
    const desired = row.map((n, i) => {
      const ps = incoming
        .get(n.id)!
        .filter((e) => !e.isFault)
        .map((e) => cx.get(e.from))
        .filter((v): v is number => v !== undefined);
      return ps.length ? avg(ps) : i * slot;
    });
    placeRow(row, desired);
  }

  // Relax: alternate up (center over children) and down (align under parents)
  // a few times. This converges the spine to a symmetric layout quickly.
  const desiredFromChildren = (n: FlowNodeView) => {
    const cs = outgoing
      .get(n.id)!
      .filter((e) => !e.isFault)
      .map((e) => cx.get(e.to))
      .filter((v): v is number => v !== undefined);
    return cs.length ? avg(cs) : cx.get(n.id) ?? 0;
  };
  const desiredFromParents = (n: FlowNodeView) => {
    const ps = incoming
      .get(n.id)!
      .filter((e) => !e.isFault)
      .map((e) => cx.get(e.from))
      .filter((v): v is number => v !== undefined);
    return ps.length ? avg(ps) : cx.get(n.id) ?? 0;
  };
  for (let pass = 0; pass < 4; pass++) {
    // Up pass — deepest rows first, so children are settled before parents.
    for (let ki = mainLayerKeys.length - 1; ki >= 0; ki--) {
      const row = mainLayers.get(mainLayerKeys[ki])!;
      placeRow(row, row.map(desiredFromChildren));
    }
    // Down pass — shallowest first, so parents are settled before children.
    for (const k of mainLayerKeys) {
      const row = mainLayers.get(k)!;
      placeRow(row, row.map(desiredFromParents));
    }
  }

  let minCx = Infinity;
  let maxMainCx = -Infinity;
  for (const v of cx.values()) {
    minCx = Math.min(minCx, v);
    maxMainCx = Math.max(maxMainCx, v);
  }
  if (!Number.isFinite(minCx)) {
    minCx = 0;
    maxMainCx = 0;
  }

  // The fault lane sits just right of the widest main element. Every fault
  // node shares this single lane column; chained fault nodes (Error → End) are
  // separated vertically by their row, so they don't overlap.
  const laneCx = maxMainCx - minCx + slot + FAULT_LANE_GAP;
  for (const n of model.nodes) {
    if (mainSet.has(n.id)) continue;
    cx.set(n.id, laneCx);
  }

  // 5. Place. Each row's top is stacked below the previous row's TALLEST card
  //    plus LAYER_GAP, so the gap between cards is always clear regardless of
  //    how many detail lines a card renders.
  const allLayerKeys = [...new Set(model.nodes.map((n) => layer.get(n.id) ?? 0))].sort(
    (a, b) => a - b
  );
  const rowHeight = new Map<number, number>();
  for (const n of model.nodes) {
    const k = layer.get(n.id) ?? 0;
    rowHeight.set(k, Math.max(rowHeight.get(k) ?? NODE_H, sizeFor(n).h));
  }
  const rowY = new Map<number, number>();
  let cursorY = PAD_TOP;
  for (const k of allLayerKeys) {
    rowY.set(k, cursorY);
    cursorY += (rowHeight.get(k) ?? NODE_H) + LAYER_GAP;
  }

  const placed: Placed[] = [];
  const byId = new Map<string, Placed>();
  for (const n of model.nodes) {
    const { w, h } = sizeFor(n);
    const center = PAD_LEFT + (cx.get(n.id) ?? 0) - minCx + NODE_W / 2;
    // Row top is uniform; shorter nodes (End) center within the row band.
    const rowTop = rowY.get(layer.get(n.id) ?? 0) ?? PAD_TOP;
    const y = h < NODE_H ? rowTop + (NODE_H - h) / 2 : rowTop;
    const p: Placed = { node: n, x: center - w / 2, y, w, h, cx: center };
    placed.push(p);
    byId.set(n.id, p);
  }

  // Fault-align pass: a fault target (and the small chain hanging off it) sits
  // in its own lane to the right of the faulting element. Shift that target so
  // its vertical CENTER matches the source's center, so the center-to-center
  // fault hop is a dead-straight horizontal line regardless of differing card
  // heights. Move the target's whole fault subtree by the same delta to keep
  // its internal spacing.
  for (const e of model.edges) {
    if (!e.isFault) continue;
    const from = byId.get(e.from);
    const target = byId.get(e.to);
    if (!from || !target) continue;
    const delta = from.y + from.h / 2 - (target.y + target.h / 2);
    if (Math.abs(delta) < 0.5) continue;
    // Collect the fault subtree (target + everything reachable from it over
    // non-fault edges) so chained fault nodes (Error → End) move together.
    const subtree = new Set<string>();
    const q = [e.to];
    while (q.length) {
      const id = q.shift()!;
      if (subtree.has(id)) continue;
      subtree.add(id);
      for (const o of model.edges) if (o.from === id && !o.isFault) q.push(o.to);
    }
    for (const id of subtree) {
      const p = byId.get(id);
      if (p) p.y += delta;
    }
  }

  let maxRight = 0;
  let maxBottom = 0;
  for (const p of placed) {
    maxRight = Math.max(maxRight, p.cx + NODE_W / 2);
    maxBottom = Math.max(maxBottom, p.y + p.h);
  }

  // Reserve room for collapsed-fault stubs: their badge hangs off the source's
  // right edge with no target box, so it isn't covered by the node bounds above.
  // Without this the far-right badge clips and centerView (uses layout.width)
  // mis-centers.
  for (const e of model.edges) {
    if (!e.isFaultStub) continue;
    const from = byId.get(e.from);
    if (!from) continue;
    maxRight = Math.max(maxRight, from.x + from.w + FAULT_STUB_LEN + FAULT_BADGE_W);
  }

  // Spine axis for centering: the trunk the flow hangs off. Use the roots'
  // (Start) centers — averaged if there are several — falling back to the mean
  // of all main-spine node centers, then the content midpoint.
  const rootCenters = roots
    .map((id) => byId.get(id)?.cx)
    .filter((v): v is number => v !== undefined);
  let spineCenterX: number;
  if (rootCenters.length) {
    spineCenterX = rootCenters.reduce((a, b) => a + b, 0) / rootCenters.length;
  } else {
    const mainCenters = placed
      .filter((p) => mainSet.has(p.node.id))
      .map((p) => p.cx);
    spineCenterX = mainCenters.length
      ? mainCenters.reduce((a, b) => a + b, 0) / mainCenters.length
      : (maxRight + PAD_RIGHT) / 2;
  }

  return {
    width: maxRight + PAD_RIGHT,
    height: maxBottom + PAD_BOTTOM,
    placed,
    byId,
    groups: placeGroups(model, byId),
    spineCenterX,
  };
}

/**
 * Legend rows are icon-led: each swatch is the real element tile (category
 * color + the actual SLDS glyph) exactly as it renders on canvas. Color alone
 * can't carry the legend — three categories sit in the blue/violet range and
 * are near-indistinguishable as bare swatches — so the glyph is what the reader
 * matches on, with color reinforcing the category. Each category row uses a
 * representative element's icon (e.g. Decision's signpost stands for Logic).
 */
function LegendTile({ kind }: { kind: FlowNodeKind }) {
  return <ShapedTile kind={kind} size={26} glyph={14} />;
}

/**
 * Canonical kind order for the legend, grouped the way Flow Builder groups its
 * palette (terminals, interaction, logic, data, action, subflow). Only kinds
 * present in the current flow get a row — see `buildLegend`.
 */
const LEGEND_KIND_ORDER: FlowNodeKind[] = [
  'start',
  'screen',
  'decision',
  'loop',
  'assignment',
  'collectionProcessor',
  'wait',
  'transform',
  'customError',
  'recordLookup',
  'recordCreate',
  'recordUpdate',
  'recordDelete',
  'action',
  'subflow',
  'end',
];

/** Fallback labels for kinds whose nodes may not carry a `typeLabel`. */
const KIND_LABEL: Partial<Record<FlowNodeKind, string>> = {
  start: 'Start',
  end: 'End',
};

/**
 * Build the legend from the elements actually present in this flow: one row per
 * distinct kind (icon-led, labeled with that kind's own type label), ordered by
 * category. Connector / Fault Path rows appear only when such edges exist, so
 * the legend never advertises something the diagram doesn't contain.
 */
function buildLegend(model: FlowModelView): LegendItem[] {
  const present = new Set<FlowNodeKind>(model.nodes.map((n) => n.kind));
  const labelFor = (kind: FlowNodeKind): string =>
    KIND_LABEL[kind] ?? model.nodes.find((n) => n.kind === kind)?.typeLabel ?? kind;

  const items: LegendItem[] = LEGEND_KIND_ORDER.filter((k) => present.has(k)).map((kind) => ({
    label: labelFor(kind),
    swatch: { type: 'node', element: <LegendTile kind={kind} /> },
  }));

  if (model.edges.some((e) => !e.isFault)) {
    items.push({ label: 'Connector', swatch: { type: 'line', color: T.edgeNeutral } });
  }
  if (model.edges.some((e) => e.isFault)) {
    items.push({
      label: 'Fault Path',
      swatch: { type: 'line', color: T.statusNegative, dashed: true },
    });
  }
  return items;
}

export function FlowVisualization({ model, error }: FlowVisualizationProps) {
  // Closed by default — the canvas is the focus on open; Flow Information is
  // revealed on demand (the "Flow Information" button, or by clicking an
  // element to inspect it).
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Two independent 262 collapse concerns, keyed by source-element id:
  //  - branch collapse folds a Decision/Loop's reconverging branches to the
  //    merge point (toggle lives on the element card);
  //  - fault collapse folds a fault path's downstream while keeping the "Fault"
  //    badge visible as a stub (toggle lives on the badge).
  const [collapsedBranches, setCollapsedBranches] = useState<Set<string>>(new Set());
  const [collapsedFaults, setCollapsedFaults] = useState<Set<string>>(new Set());
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  // A 264 group container can be "selected" (blue focus ring) independently of
  // element selection — mirrors Flow Builder, where selecting the container
  // opens its property panel. Read-only here, so it just drives the ring.
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  // Reset per-file UI state when the source changes — including collapsing the
  // sidebar, so each newly-opened flow starts on the canvas.
  useEffect(() => {
    setSelectedId(null);
    setSelectedGroupId(null);
    setCollapsedBranches(new Set());
    setCollapsedFaults(new Set());
    setCollapsedGroups(new Set());
    setSidebarOpen(false);
  }, [model?.sourcePath]);

  // Fault owners (fault collapse, toggled on the "Fault" badge) and branching
  // elements whose ≥2 non-fault outcomes re-converge (branch collapse, toggled
  // on the element card). The two are independent — a node can be both.
  const { faultSources, branchSources } = useMemo(() => {
    const fault = new Set<string>();
    const branch = new Set<string>();
    if (!model) return { faultSources: fault, branchSources: branch };
    const outByFrom = new Map<string, FlowEdgeView[]>();
    for (const e of model.edges) {
      (outByFrom.get(e.from) ?? outByFrom.set(e.from, []).get(e.from)!).push(e);
    }
    for (const [from, outs] of outByFrom) {
      if (outs.some((e) => e.isFault)) fault.add(from);
      const branchOuts = outs.filter((e) => !e.isFault).length;
      if (branchOuts >= 2 && branchMergePoint(model, from)) branch.add(from);
    }
    return { faultSources: fault, branchSources: branch };
  }, [model]);

  // The model after applying collapse transforms — drives both layout and the
  // rendered nodes/edges (so synthetic reroute + group-summary edges show).
  const viewModel = useMemo(
    () =>
      model ? visibleModel(model, collapsedBranches, collapsedFaults, collapsedGroups) : undefined,
    [model, collapsedBranches, collapsedFaults, collapsedGroups]
  );

  const layout = useMemo(() => (viewModel ? computeLayout(viewModel) : undefined), [viewModel]);

  const selectedNode = useMemo(
    () => model?.nodes.find((n) => n.id === selectedId) ?? null,
    [model, selectedId]
  );

  // Legend reflects only the elements present in this flow.
  const legendItems = useMemo(() => (model ? buildLegend(model) : []), [model]);

  const toggleInSet =
    (setter: React.Dispatch<React.SetStateAction<Set<string>>>) => (id: string) =>
      setter((prev) => {
        const next = new Set(prev);
        next.has(id) ? next.delete(id) : next.add(id);
        return next;
      });

  const toggleCollapse = toggleInSet(setCollapsedBranches);
  const toggleFault = toggleInSet(setCollapsedFaults);
  const toggleGroup = toggleInSet(setCollapsedGroups);

  // "Collapse/Expand All" folds branches and fault paths together.
  const collapsibleTotal = branchSources.size + faultSources.size;
  const allCollapsed =
    collapsibleTotal > 0 &&
    collapsedBranches.size >= branchSources.size &&
    collapsedFaults.size >= faultSources.size;
  const toggleAll = () => {
    setCollapsedBranches(allCollapsed ? new Set() : new Set(branchSources));
    setCollapsedFaults(allCollapsed ? new Set() : new Set(faultSources));
  };

  const toolbar =
    model && collapsibleTotal > 0 ? (
      <div style={{ display: 'flex', gap: 8 }}>
        <ToolbarButton
          icon={allCollapsed ? <Maximize2 size={14} /> : <Minimize2 size={14} />}
          label={allCollapsed ? 'Expand All' : 'Collapse All'}
          onClick={toggleAll}
          title="Expand or collapse all branches and fault paths"
        />
      </div>
    ) : undefined;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        backgroundColor: T.canvasBg,
        color: T.textPrimary,
        fontFamily: T.fontFamily,
      }}
    >
      <Header model={model} />
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        {model && sidebarOpen ? (
          <FlowInfoSidebar
            model={model}
            selectedNode={selectedNode}
            onClearSelection={() => setSelectedId(null)}
            onClose={() => setSidebarOpen(false)}
          />
        ) : null}
        <div
          style={{
            flex: 1,
            position: 'relative',
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <CanvasViewport
            contentWidth={layout?.width}
            contentCenterX={layout?.spineCenterX}
            resetKey={model?.sourcePath ?? ''}
            overlayTopRight={toolbar}
            zoomControlsVariant="pill"
            legend={model && legendItems.length ? <CanvasLegend items={legendItems} /> : null}
            onBackgroundClick={() => {
              setSelectedId(null);
              setSelectedGroupId(null);
            }}
          >
            {({ zoom, pan }) =>
              error ? (
                <ErrorState message={error} />
              ) : layout && model && viewModel ? (
                <Canvas
                  layout={layout}
                  model={viewModel}
                  zoom={zoom}
                  pan={pan}
                  selectedId={selectedId}
                  selectedGroupId={selectedGroupId}
                  collapsedBranches={collapsedBranches}
                  branchSources={branchSources}
                  collapsedFaults={collapsedFaults}
                  onSelect={(id) => {
                    setSelectedId(id);
                    setSelectedGroupId(null);
                    setSidebarOpen(true);
                  }}
                  onSelectGroup={(id) => {
                    setSelectedGroupId(id);
                    setSelectedId(null);
                  }}
                  onToggleCollapse={toggleCollapse}
                  onToggleFault={toggleFault}
                  onToggleGroup={(id) => {
                    // Selecting the group's container as we fold/unfold keeps the
                    // focus ring on it — "focus is back on the group" per spec.
                    setSelectedGroupId(id);
                    setSelectedId(null);
                    toggleGroup(id);
                  }}
                />
              ) : (
                <EmptyState />
              )
            }
          </CanvasViewport>
          {!sidebarOpen ? (
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              style={{
                position: 'absolute',
                top: 16,
                left: 16,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                backgroundColor: T.bgElevated,
                color: T.textPrimary,
                border: `1px solid ${T.borderDefault}`,
                borderRadius: T.radiusMd,
                padding: '7px 12px',
                fontSize: 12,
                fontWeight: 600,
                fontFamily: T.fontFamily,
                cursor: 'pointer',
                zIndex: 5,
              }}
            >
              <ChevronRight size={14} />
              Flow Information
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function ToolbarButton({
  icon,
  label,
  onClick,
  primary,
  title,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  primary?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? label}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        backgroundColor: primary ? T.interactivePrimary : T.bgElevated,
        color: primary ? T.interactivePrimaryFg : T.textPrimary,
        border: primary ? 'none' : `1px solid ${T.borderDefault}`,
        borderRadius: T.radiusMd,
        padding: '8px 14px',
        fontSize: 13,
        fontWeight: 600,
        fontFamily: T.fontFamily,
        cursor: 'pointer',
        boxShadow: T.shadowMd,
      }}
    >
      {icon}
      {label}
    </button>
  );
}

function Header({ model }: { model?: FlowModelView }) {
  return (
    <div style={{ flexShrink: 0, borderBottom: `1px solid ${T.panelBorder}` }}>
      {/*
        No filename sub-bar here: the VS Code host already renders the file path
        chrome above the webview, so repeating it (as an older revision did) just
        duplicated the same line. The data-model (schema) visualizer likewise
        renders no filename header. We show only the flow title row.
      */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '14px 18px',
          backgroundColor: T.panelBg,
        }}
      >
        <span style={{ fontSize: 20, fontWeight: 700, color: T.textBright }}>
          {model?.label ?? 'Flow'}
        </span>
        <span
          style={{
            padding: '3px 12px',
            borderRadius: T.radiusFull,
            backgroundColor: T.bgSurface,
            border: `1px solid ${T.borderDefault}`,
            fontSize: 12,
            fontWeight: 600,
            color: T.textSecondary,
          }}
        >
          Flow
        </span>
        {model?.status ? (
          <span style={{ fontSize: 12, color: T.textMuted }}>{model.status}</span>
        ) : null}
      </div>
    </div>
  );
}

/* ----------------------------- Sidebar ----------------------------- */

function FlowInfoSidebar({
  model,
  selectedNode,
  onClearSelection,
  onClose,
}: {
  model: FlowModelView;
  selectedNode: FlowNodeView | null;
  onClearSelection: () => void;
  onClose: () => void;
}) {
  return (
    <div
      style={{
        // Docked in its own column, but styled as a floating card — inset by a
        // margin, rounded, with a shadow so it lifts off the canvas.
        width: 312,
        flexShrink: 0,
        margin: 12,
        border: `1px solid ${T.panelBorder}`,
        borderRadius: T.radiusLg,
        backgroundColor: T.panelBg,
        boxShadow: T.shadowXl,
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 16px',
          backgroundColor: T.panelBg,
          borderBottom: `1px solid ${T.separator}`,
          // Follow the card's rounded top as content scrolls under the header.
          borderTopLeftRadius: T.radiusLg,
          borderTopRightRadius: T.radiusLg,
        }}
      >
        <span style={{ fontSize: 15, fontWeight: 700, color: T.textBright }}>
          {selectedNode ? 'Element Details' : 'Flow Information'}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          style={{
            background: 'none',
            border: 'none',
            color: T.textMuted,
            cursor: 'pointer',
            padding: 2,
            display: 'flex',
          }}
        >
          <X size={18} />
        </button>
      </div>

      {/*
        Two distinct modes (mirrors Flow Builder): selecting an element swaps the
        panel to that element's inspector with a "back to flow" affordance.
        Deselected, it shows flow-level info. We never stack both — repeating the
        flow-level sections under every element selection was confusing.
      */}
      {selectedNode ? (
        <SelectedElement node={selectedNode} onBack={onClearSelection} />
      ) : (
        <>
          {/* Start configuration is no longer a flow-level section — it lives
              in the Start element's inspector (click the Start node), so it
              follows the same element-details pattern as everything else. */}
          <FlowPropertiesSection model={model} />
          <ResourcesSection model={model} />
        </>
      )}
    </div>
  );
}

function SelectedElement({ node, onBack }: { node: FlowNodeView; onBack: () => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {/* Back to flow-level info. */}
      <button
        type="button"
        onClick={onBack}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          background: 'none',
          border: 'none',
          borderBottom: `1px solid ${T.separator}`,
          color: T.interactivePrimary,
          cursor: 'pointer',
          fontSize: 12,
          fontWeight: 600,
          fontFamily: T.fontFamily,
          padding: '10px 16px',
          textAlign: 'left',
        }}
      >
        <ChevronLeft size={14} />
        Back to flow
      </button>

      {/* Element identity header. */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '14px 16px',
          borderBottom: `1px solid ${T.separator}`,
        }}
      >
        <ShapedTile kind={node.kind} size={34} glyph={18} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: T.textBright, lineHeight: 1.25 }}>
            {node.label}
          </div>
          <div style={{ fontSize: 11, color: T.textMuted }}>{node.typeLabel}</div>
        </div>
      </div>

      <div style={{ padding: '14px 16px' }}>
        {/* Core properties first, mirroring Flow Builder's element panel:
            Label, API Name, Description. The API name is the element's `id`. */}
        <PropertiesGroup node={node} />
        {(node.details ?? []).map((g, i) => (
          <DetailGroup key={`${g.title}-${i}`} group={g} />
        ))}
      </div>
    </div>
  );
}

/**
 * The leading "Properties" group every element shows — Label, API Name, and
 * (full-width) Description, matching Flow Builder's element configuration
 * panel. Label/API Name use the same two-column row as DetailGroup; the
 * description gets its own full-width block since it can run long.
 */
function PropertiesGroup({ node }: { node: FlowNodeView }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div
        style={{
          fontSize: 10.5,
          fontWeight: 700,
          letterSpacing: 0.5,
          textTransform: 'uppercase',
          color: T.textMuted,
          marginBottom: 5,
        }}
      >
        Properties
      </div>
      <PropRow label="Label" value={node.label} />
      {/* Synthetic nodes (group summaries, the Start bookend) carry a prefixed
          id that isn't a real API name, so only show API Name for genuine
          elements. */}
      {node.kind !== 'group' && node.kind !== 'start' ? (
        <PropRow label="API Name" value={node.id} />
      ) : null}
      {node.description ? (
        <div style={{ marginTop: 6 }}>
          <div style={{ fontSize: 11.5, color: T.textMuted, marginBottom: 2 }}>Description</div>
          <div
            style={{
              fontSize: 12.5,
              color: T.textPrimary,
              lineHeight: 1.5,
              wordBreak: 'break-word',
            }}
          >
            {node.description}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** One label/value row inside the Properties group (matches DetailGroup rows). */
function PropRow({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: 10,
        fontSize: 12,
        padding: '3px 0',
        borderBottom: `1px solid ${T.separator}`,
      }}
    >
      <span style={{ color: T.textSecondary, fontFamily: T.fontFamilyMono }}>{label}</span>
      <span
        style={{
          color: T.textPrimary,
          fontFamily: T.fontFamilyMono,
          textAlign: 'right',
          wordBreak: 'break-word',
        }}
      >
        {value}
      </span>
    </div>
  );
}

function DetailGroup({ group }: { group: FlowDetailGroupView }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div
        style={{
          fontSize: 10.5,
          fontWeight: 700,
          letterSpacing: 0.5,
          textTransform: 'uppercase',
          color: T.textMuted,
          marginBottom: 5,
        }}
      >
        {group.title}
      </div>
      {(group.rows ?? []).map((r, i) => (
        <div
          key={`${r.label}-${i}`}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 10,
            fontSize: 12,
            padding: '3px 0',
            borderBottom: `1px solid ${T.separator}`,
          }}
        >
          <span
            style={{ color: T.textSecondary, fontFamily: T.fontFamilyMono, wordBreak: 'break-word' }}
          >
            {r.label}
          </span>
          {r.value ? (
            <span
              style={{
                color: T.textPrimary,
                fontFamily: T.fontFamilyMono,
                textAlign: 'right',
                wordBreak: 'break-word',
              }}
            >
              {r.value}
            </span>
          ) : null}
        </div>
      ))}
      {group.note ? (
        <div style={{ fontSize: 11, color: T.textMuted, fontStyle: 'italic', marginTop: 4 }}>
          {group.note}
        </div>
      ) : null}
    </div>
  );
}

function FlowPropertiesSection({ model }: { model: FlowModelView }) {
  const [open, setOpen] = useState(true);
  return (
    <Section title="Flow Properties" open={open} onToggle={() => setOpen((v) => !v)}>
      <PropLine label="Label" value={model.label} />
      {model.description ? <PropLine label="Description" value={model.description} /> : null}
      {model.processType ? <PropLine label="Type" value={model.processType} /> : null}
      {model.apiVersion ? <PropLine label="API Version" value={model.apiVersion} /> : null}
      {model.status ? <PropLine label="Status" value={model.status} /> : null}
      {model.interviewLabel ? (
        <PropLine label="Interview Label" value={model.interviewLabel} />
      ) : null}
      {model.canvasMode ? (
        <PropLine
          label="Canvas"
          value={model.canvasMode === 'AUTO_LAYOUT_CANVAS' ? 'Auto-Layout' : 'Free-Form'}
        />
      ) : null}
    </Section>
  );
}

// Toolbox category display order + titles (mirrors Flow Builder's Manager tab).
const RESOURCE_CATEGORY_ORDER: Array<{ key: FlowResourceCategoryView; title: string }> = [
  { key: 'actionOutput', title: 'Actions' },
  { key: 'apexVariable', title: 'Apex-Defined Variables' },
  { key: 'collectionVariable', title: 'Collection Variables' },
  { key: 'constant', title: 'Constants' },
  { key: 'decisionOutcome', title: 'Decision Outcomes' },
  { key: 'formula', title: 'Formulas' },
  { key: 'recordOutput', title: 'Record Outputs' },
  { key: 'recordVariable', title: 'Record (Single) Variables' },
  { key: 'choice', title: 'Choices' },
  { key: 'textTemplate', title: 'Text Templates' },
  { key: 'stage', title: 'Stages' },
  { key: 'variable', title: 'Variables' },
];

/** Per-category glyph, echoing Flow Builder's Toolbox icons. */
function ResourceIcon({ category }: { category: FlowResourceCategoryView }) {
  const p = { size: 15, color: T.textMuted, strokeWidth: 2 } as const;
  switch (category) {
    case 'actionOutput':
      return <Zap {...p} />;
    case 'apexVariable':
      return <Terminal {...p} />;
    case 'recordVariable':
    case 'recordOutput':
      return <Database {...p} />;
    case 'decisionOutcome':
      return <GitBranch {...p} />;
    case 'formula':
      return <Sigma {...p} />;
    case 'constant':
      return <Hash {...p} />;
    case 'choice':
      return <ListChecks {...p} />;
    case 'textTemplate':
      return <FileText {...p} />;
    case 'stage':
      return <Flag {...p} />;
    case 'collectionVariable':
    case 'variable':
    default:
      return <TypeIcon {...p} />;
  }
}

function ResourcesSection({ model }: { model: FlowModelView }) {
  const resources = model.resources ?? [];

  const byCat = new Map<FlowResourceCategoryView, typeof resources>();
  for (const r of resources) {
    const list = byCat.get(r.category) ?? [];
    list.push(r);
    byCat.set(r.category, list);
  }

  if (resources.length === 0) {
    return (
      <Section title="Resources" open onToggle={() => {}}>
        <EmptyHint text="No resources." />
      </Section>
    );
  }

  return (
    <div style={{ borderBottom: `1px solid ${T.separator}` }}>
      <div
        style={{
          padding: '12px 16px 4px 16px',
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: 0.6,
          textTransform: 'uppercase',
          color: T.textMuted,
        }}
      >
        Resources
      </div>
      {RESOURCE_CATEGORY_ORDER.map(({ key, title }) => {
        const items = byCat.get(key);
        if (!items || items.length === 0) return null;
        return <ResourceCategory key={key} category={key} title={title} items={items} />;
      })}
    </div>
  );
}

/**
 * One collapsible category group — header row (chevron + title + count) with a
 * list of icon+name rows underneath. Matches the Flow Builder Toolbox: the row
 * shows only the resource name; its type/details live in the click target.
 */
function ResourceCategory({
  category,
  title,
  items,
}: {
  category: FlowResourceCategoryView;
  title: string;
  items: FlowResourceView[];
}) {
  const [open, setOpen] = useState(true);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 16px',
          background: 'none',
          border: 'none',
          color: T.textPrimary,
          cursor: 'pointer',
          fontSize: 12.5,
          fontWeight: 600,
          fontFamily: T.fontFamily,
          textAlign: 'left',
        }}
      >
        {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        <span>{title}</span>
        <span style={{ color: T.textMuted, fontWeight: 500 }}>({items.length})</span>
      </button>
      {open
        ? items.map((r, i) => <ResourceRow key={`${category}-${r.name}-${i}`} resource={r} />)
        : null}
    </div>
  );
}

function Section({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div style={{ borderBottom: `1px solid ${T.separator}` }}>
      <button
        type="button"
        onClick={onToggle}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '12px 16px',
          background: 'none',
          border: 'none',
          color: T.textPrimary,
          cursor: 'pointer',
          fontSize: 13,
          fontWeight: 600,
          fontFamily: T.fontFamily,
        }}
      >
        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        {title}
      </button>
      {open ? <div style={{ padding: '0 16px 14px 16px' }}>{children}</div> : null}
    </div>
  );
}

function PropLine({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div style={{ marginBottom: 8, fontSize: 12.5, lineHeight: 1.5 }}>
      <span style={{ color: T.textMuted }}>{label}: </span>
      <span style={{ color: T.textSecondary, fontFamily: mono ? T.fontFamilyMono : undefined }}>
        {value}
      </span>
    </div>
  );
}

/**
 * One resource row, Flow-Builder style: a category icon + the resource name,
 * nothing else. The datatype / IO / source is folded into the hover tooltip
 * (the equivalent of Flow Builder's `>` detail affordance) so the list stays a
 * clean, scannable single column instead of a wall of chips and sublines.
 */
function ResourceRow({ resource }: { resource: FlowResourceView }) {
  const tip = [resource.dataType, resource.detail].filter(Boolean).join(' · ') || resource.name;
  return (
    <div
      title={tip}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 9,
        padding: '5px 16px 5px 34px',
        cursor: 'default',
      }}
    >
      <span style={{ flexShrink: 0, display: 'flex' }}>
        <ResourceIcon category={resource.category} />
      </span>
      <span
        style={{
          fontSize: 12.5,
          color: T.textPrimary,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          minWidth: 0,
        }}
      >
        {resource.name}
      </span>
    </div>
  );
}

function EmptyHint({ text }: { text: string }) {
  return <div style={{ fontSize: 12, color: T.textMuted }}>{text}</div>;
}

/* ----------------------------- Canvas ----------------------------- */

interface CanvasProps {
  layout: Layout;
  model: FlowModelView;
  zoom: number;
  pan: { x: number; y: number };
  selectedId: string | null;
  /** Which 264 group container is selected (blue focus ring), if any. */
  selectedGroupId: string | null;
  /** Branch-collapse state + which nodes own the card chevron (Decision/Loop). */
  collapsedBranches: Set<string>;
  branchSources: Set<string>;
  /** Fault-collapse state (toggled on the "Fault" badge, not the card). */
  collapsedFaults: Set<string>;
  onSelect: (id: string) => void;
  onSelectGroup: (id: string) => void;
  onToggleCollapse: (id: string) => void;
  onToggleFault: (id: string) => void;
  onToggleGroup: (id: string) => void;
}

function Canvas({
  layout,
  model,
  zoom,
  pan,
  selectedId,
  selectedGroupId,
  collapsedBranches,
  branchSources,
  collapsedFaults,
  onSelect,
  onSelectGroup,
  onToggleCollapse,
  onToggleFault,
  onToggleGroup,
}: CanvasProps) {
  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: layout.width,
        height: layout.height,
        transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        transformOrigin: '0 0',
        willChange: 'transform',
      }}
    >
      {/* Expanded group containers sit behind everything (the box wraps the
          member nodes). The header chip is drawn later, after the edges. */}
      {layout.groups.map((g) => (
        <GroupBox key={g.id} group={g} selected={g.id === selectedGroupId} />
      ))}

      <svg
        width={layout.width}
        height={layout.height}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'visible' }}
      >
        <defs>
          <marker
            id="fd-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={T.edgeNeutral} />
          </marker>
          <marker
            id="fd-arrow-fault"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={T.statusNegative} />
          </marker>
        </defs>
        {model.edges.map((e, i) => (
          <Edge
            key={`${e.from}-${e.to}-${i}`}
            edge={e}
            from={layout.byId.get(e.from)}
            to={layout.byId.get(e.to)}
            boxes={layout.placed}
          />
        ))}
        {/* Labels render in a second pass, on top of every connector, so no
            line is ever drawn over an outcome chip. Fault edges are skipped —
            their label lives on the interactive HTML "Fault" badge overlay. */}
        {model.edges.map((e, i) => {
          if (!e.label || e.isFault) return null;
          const from = layout.byId.get(e.from);
          const to = layout.byId.get(e.to);
          if (!from || !to) return null;
          const { lx, ly } = edgeGeometry(e, from, to, layout.placed);
          return <EdgeLabel key={`lbl-${e.from}-${e.to}-${i}`} x={lx} y={ly} text={e.label} />;
        })}
      </svg>

      {layout.placed.map((p) => {
        // A collapsed group renders as its own boxed container (header chip +
        // inset summary card). The chevron in the header re-expands it; clicking
        // the body selects the container (focus ring / property panel).
        const groupId = p.node.kind === 'group' ? p.node.id.replace(/^__group__/, '') : undefined;
        return (
          <NodeView
            key={p.node.id}
            placed={p}
            selected={
              groupId ? groupId === selectedGroupId : p.node.id === selectedId
            }
            collapsible={branchSources.has(p.node.id)}
            isCollapsed={collapsedBranches.has(p.node.id)}
            isGroupSummary={p.node.kind === 'group'}
            onSelect={groupId ? () => onSelectGroup(groupId) : onSelect}
            onExpandGroup={groupId ? () => onToggleGroup(groupId) : undefined}
            onToggleCollapse={onToggleCollapse}
          />
        );
      })}

      {/* Group header chips last, so the opaque chip occludes the connector
          entering the group instead of the line crossing over it. */}
      {layout.groups.map((g) => (
        <GroupHeader
          key={`gh-${g.id}`}
          group={g}
          onCollapse={() => onToggleGroup(g.id)}
          onSelect={() => onSelectGroup(g.id)}
        />
      ))}

      {/* Interactive "Fault" badges — one per fault edge, always shown (Flow
          Builder parity). The SVG connector layer is pointer-events:none, so the
          clickable chevron chip is an HTML overlay in the same coordinate space.
          Rendered after cards so it sits on top. */}
      {model.edges.map((e, i) => {
        if (!e.isFault) return null;
        const from = layout.byId.get(e.from);
        if (!from) return null;
        const to = layout.byId.get(e.to);
        const { lx, ly } = edgeGeometry(e, from, to, layout.placed);
        return (
          <FaultBadge
            key={`fault-${e.from}-${e.to}-${i}`}
            x={lx}
            y={ly}
            collapsed={collapsedFaults.has(e.from)}
            onToggle={() => onToggleFault(e.from)}
          />
        );
      })}
    </div>
  );
}

/**
 * The interactive "Fault" badge — Flow Builder's fault-path collapse control.
 * Always visible (expanded and collapsed); the chevron shows the state
 * (down = expanded, right = collapsed). An HTML `<button>` overlay (not SVG) so
 * it can receive clicks — the connector layer is pointer-events:none. Mirrors
 * GroupHeader's styling with the fault-red accent.
 */
function FaultBadge({
  x,
  y,
  collapsed,
  onToggle,
}: {
  x: number;
  y: number;
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      data-no-pan
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      title={collapsed ? 'Expand fault path' : 'Collapse fault path'}
      style={{
        position: 'absolute',
        top: y,
        left: x,
        transform: 'translate(-50%, -50%)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '4px 10px',
        borderRadius: T.radiusFull,
        // Match the element cards' fill (bgSurface), not the lighter bgElevated,
        // so the badge reads as the same gray as the nodes it sits beside.
        backgroundColor: T.bgSurface,
        border: `1px solid ${T.statusNegative}`,
        // canvas-colored moat so the dashed connector reads as separated.
        boxShadow: `0 0 0 3px ${T.canvasBg}`,
        fontSize: 11.5,
        fontWeight: 700,
        color: T.statusNegative,
        fontFamily: T.fontFamily,
        whiteSpace: 'nowrap',
        cursor: 'pointer',
      }}
    >
      Fault
      {collapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
    </button>
  );
}

/** Blue focus ring painted around a selected 264 group container (the "Selected
 *  = Property Panel opened" state from the spec). A 1px surface-colored gap
 *  separates the ring from the box, matching the mock. */
const GROUP_RING_SHADOW = `0 0 0 1px ${T.canvasBg}, 0 0 0 3px ${T.focusBorder}`;

/** The group container body — sits BEHIND the connectors (drawn before the SVG).
 *  A solid rounded box wrapping the member nodes; the header bar is drawn
 *  separately (GroupHeader) AFTER the edges so the incoming connector is
 *  occluded by the bar instead of crossing it. Gains a blue focus ring when the
 *  container is selected. */
function GroupBox({ group, selected }: { group: PlacedGroup; selected?: boolean }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: group.x,
        top: group.y,
        width: group.w,
        height: group.h,
        borderRadius: T.radiusLg,
        border: `1px solid ${selected ? T.focusBorder : T.borderDefault}`,
        backgroundColor: 'rgba(120,120,140,0.06)',
        boxShadow: selected ? GROUP_RING_SHADOW : T.shadowSm,
      }}
    />
  );
}

/** The group's header bar + collapse toggle. Rendered AFTER the edges so its
 *  opaque backing fully covers the connector behind it — the line reads as
 *  entering the header, never poking out above it. A filled bar spanning the
 *  container's top edge (Flow Builder / spec parity): chevron-down + name in
 *  white on the accent fill, with the member count on the right. Clicking the
 *  chevron collapses; clicking the bar body selects the container. */
function GroupHeader({
  group,
  onCollapse,
  onSelect,
}: {
  group: PlacedGroup;
  onCollapse: () => void;
  onSelect: () => void;
}) {
  return (
    <div
      data-no-pan
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      title={group.label}
      style={{
        position: 'absolute',
        top: group.y,
        left: group.x,
        width: group.w,
        height: GROUP_HEADER_H,
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '0 12px',
        borderTopLeftRadius: T.radiusLg,
        borderTopRightRadius: T.radiusLg,
        backgroundColor: T.flowAction,
        fontSize: 12,
        fontWeight: 700,
        color: T.textInverse,
        fontFamily: T.fontFamily,
        cursor: 'pointer',
      }}
    >
      <button
        type="button"
        data-no-pan
        onClick={(e) => {
          e.stopPropagation();
          onCollapse();
        }}
        title="Collapse group"
        style={{
          flexShrink: 0,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 18,
          height: 18,
          padding: 0,
          border: 'none',
          background: 'transparent',
          color: T.textInverse,
          cursor: 'pointer',
        }}
      >
        <ChevronDown size={14} />
      </button>
      <span
        style={{
          flex: 1,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {group.label}
      </span>
      <span style={{ flexShrink: 0, opacity: 0.85, fontWeight: 600 }}>{group.count}</span>
    </div>
  );
}

/** Half the clearance a routed line keeps from a node box. */
const ROUTE_CLEAR = 14;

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
    if (exclude.has(b.node.id)) return false;
    return x > b.x - ROUTE_CLEAR && x < b.x + b.w + ROUTE_CLEAR && b.y < hi - 1 && b.y + b.h > lo + 1;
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
  if (!verticalHitsBox(preferred, y1, y2, boxes, exclude)) return preferred;
  // Candidate gutters: midpoints of the gaps between column edges, sorted by
  // distance from the preferred x so the detour stays as small as possible.
  const edges: number[] = [];
  for (const b of boxes) {
    edges.push(b.x - COL_GAP / 2, b.x + b.w + COL_GAP / 2);
  }
  const candidates = Array.from(new Set(edges)).sort(
    (a, c) => Math.abs(a - preferred) - Math.abs(c - preferred)
  );
  for (const x of candidates) {
    if (!verticalHitsBox(x, y1, y2, boxes, exclude)) return x;
  }
  // Nothing clear inside the diagram — park to the far right.
  const rightmost = boxes.reduce((m, b) => Math.max(m, b.x + b.w), 0);
  return rightmost + COL_GAP;
}

/** Geometry for one connector: its SVG path plus where a label chip sits. */
function edgeGeometry(
  edge: FlowEdgeView,
  from: Placed,
  to: Placed | undefined,
  boxes: Placed[] = []
) {
  let d: string;
  let lx: number;
  let ly: number;

  if (edge.isFaultStub || (edge.isFault && !to)) {
    // Collapsed fault path: no target box remains. Draw a short dashed hop off
    // the source's right edge that dead-ends in the "Fault" badge, so the fault
    // path stays discoverable while its downstream content is hidden.
    const sx = from.x + from.w;
    const sy = from.y + from.h / 2;
    const ex = sx + FAULT_STUB_LEN;
    d = `M ${sx} ${sy} L ${ex} ${sy}`;
    lx = ex + FAULT_BADGE_W / 2;
    ly = sy;
  } else if (edge.isFault && to) {
    // Fault paths leave the source's RIGHT edge and enter the target's LEFT
    // edge as ONE straight horizontal hop into the right-side fault lane.
    // Source and target share a row but can differ in height (variable card
    // heights), so their centers don't line up — drawing center-to-center
    // produced a crooked little step. Instead we pin the hop to the SOURCE's
    // vertical center and enter the target at that same Y, clamped to stay
    // inside the target box. That keeps the line dead straight.
    // Center-to-center horizontal hop. The fault target's card is vertically
    // aligned to the source's center during placement (see the fault-align
    // pass in computeLayout), so both centers share a Y and this stays a dead-
    // straight horizontal line.
    const sx = from.x + from.w;
    const sy = from.y + from.h / 2;
    const ex = to.x;
    const ey = to.y + to.h / 2;
    if (Math.abs(sy - ey) < 1) {
      d = `M ${sx} ${sy} L ${ex} ${sy}`;
    } else {
      // Safety net if alignment couldn't fully match (e.g. target also has a
      // parent on the spine): clean orthogonal elbow, never a diagonal.
      const midX = sx + Math.max(20, (ex - sx) / 2);
      d = `M ${sx} ${sy} L ${midX} ${sy} L ${midX} ${ey} L ${ex} ${ey}`;
    }
    lx = (sx + ex) / 2;
    ly = sy;
  } else if (!to) {
    // Non-fault edge with a hidden target (shouldn't normally reach render).
    const sx = from.x + from.w / 2;
    const sy = from.y + from.h;
    d = `M ${sx} ${sy} L ${sx} ${sy}`;
    lx = sx;
    ly = sy;
  } else {
    // Main connectors mirror Flow Builder's auto-layout: a short stub leaves
    // the decision, branches FAN OUT early on one clean bar, then each drops
    // straight down its own column into its target. The outcome label rides
    // that vertical drop at a fixed height just below the fan-out — so sibling
    // outcomes (Yes / No) line up as a row and each chip threads one straight
    // segment, unmistakably tied to its branch.
    const sx = from.x + from.w / 2;
    const sy = from.y + from.h;
    const ex = to.x + to.w / 2;
    const ey = to.y;
    if (Math.abs(sx - ex) < 2) {
      d = `M ${sx} ${sy} L ${ex} ${ey}`;
      lx = ex;
      ly = Math.min(sy + BRANCH_STUB + LABEL_DROP, ey - 2);
    } else {
      // The vertical leg ideally drops down the target's column, but if that
      // column has nodes between the two rows the line would cut through them.
      // Route the leg down a clear gutter instead and step in along the row-gap
      // band just above the target (clear of node boxes).
      const exclude = new Set([from.node.id, to.node.id]);
      const turnY = sy + BRANCH_STUB;
      const gutterX = clearGutterX(ex, turnY, ey, boxes, exclude);
      if (gutterX === ex) {
        d = `M ${sx} ${sy} L ${sx} ${turnY} L ${ex} ${turnY} L ${ex} ${ey}`;
      } else {
        // stub down → over to gutter → down the gutter → into the row-gap band
        // above the target → over to the target column → down into it.
        const approachY = ey - Math.min(LAYER_GAP / 2, 24);
        d =
          `M ${sx} ${sy} L ${sx} ${turnY} L ${gutterX} ${turnY} ` +
          `L ${gutterX} ${approachY} L ${ex} ${approachY} L ${ex} ${ey}`;
      }
      // Anchor every sibling label to the same height, on its own column.
      lx = ex;
      ly = Math.min(turnY + LABEL_DROP, ey - 2);
    }
  }

  return { d, lx, ly };
}

function Edge({
  edge,
  from,
  to,
  boxes,
}: {
  edge: FlowEdgeView;
  from?: Placed;
  to?: Placed;
  boxes: Placed[];
}) {
  // A collapsed fault edge renders as a stub off the source with no target box.
  if (!from || (!to && !edge.isFaultStub)) return null;

  const stroke = edge.isFault ? T.statusNegative : T.edgeNeutral;
  const marker = edge.isFault ? 'url(#fd-arrow-fault)' : 'url(#fd-arrow)';
  const dash = edge.isFault ? '5 4' : undefined;
  const { d } = edgeGeometry(edge, from, to, boxes);

  return (
    <path
      d={d}
      stroke={stroke}
      strokeWidth={1.6}
      fill="none"
      strokeDasharray={dash}
      markerEnd={marker}
    />
  );
}

function EdgeLabel({ x, y, text, fault }: { x: number; y: number; text: string; fault?: boolean }) {
  const w = Math.max(30, text.length * 7 + 16);
  const h = 20;
  // Neutral, opaque chip that reads on any IDE theme: it borrows the elevated
  // surface + border + primary text used everywhere else, so it follows
  // Dark+/Light+/High-Contrast automatically. Fault labels get a red accent.
  const fill = T.bgElevated;
  const border = fault ? T.statusNegative : T.borderStrong;
  const color = fault ? T.statusNegative : T.textPrimary;
  const moat = 4; // canvas-colored halo so neighbouring connectors keep clear
  return (
    <g>
      {/* Moat: a canvas-colored backing slightly larger than the chip, so any
          connector running alongside reads as separated rather than grazing. */}
      <rect
        x={x - w / 2 - moat}
        y={y - h / 2 - moat}
        width={w + moat * 2}
        height={h + moat * 2}
        rx={4 + moat}
        fill={T.canvasBg}
      />
      <rect
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={4}
        fill={fill}
        stroke={border}
        strokeWidth={1}
      />
      <text
        x={x}
        y={y + 1}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={11}
        fontWeight={700}
        fontFamily={T.fontFamily}
        fill={color}
      >
        {text}
      </text>
    </g>
  );
}

function NodeView({
  placed,
  selected,
  collapsible,
  isCollapsed,
  isGroupSummary,
  onSelect,
  onExpandGroup,
  onToggleCollapse,
}: {
  placed: Placed;
  selected: boolean;
  collapsible: boolean;
  isCollapsed: boolean;
  isGroupSummary?: boolean;
  onSelect: (id: string) => void;
  /** Only for a collapsed group summary — re-expands the group. */
  onExpandGroup?: () => void;
  onToggleCollapse: (id: string) => void;
}) {
  const { node } = placed;

  // A collapsed 264 group renders as its own container (spec parity): a filled
  // header bar with a chevron-right (expand) + name + count, and an inset
  // summary card reporting element and boundary-connection counts. Clicking the
  // chevron re-expands; clicking the container body selects it (focus ring).
  if (isGroupSummary) {
    const conns = node.groupConnections;
    const connText = conns
      ? `${conns.incoming} incoming, ${conns.outgoing} outgoing connections`
      : undefined;
    return (
      <div
        data-no-pan
        onClick={() => onSelect(node.id)}
        title={node.label}
        style={{
          position: 'absolute',
          left: placed.x,
          top: placed.y,
          width: placed.w,
          minHeight: placed.h,
          boxSizing: 'border-box',
          backgroundColor: 'rgba(120,120,140,0.06)',
          border: `1px solid ${selected ? T.focusBorder : T.borderDefault}`,
          borderRadius: T.radiusLg,
          boxShadow: selected ? GROUP_RING_SHADOW : T.shadowSm,
          cursor: 'pointer',
        }}
      >
        <ConnDot top />
        <ConnDot />
        {/* Header bar — filled accent, chevron-right = expand. */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            height: GROUP_HEADER_H,
            padding: '0 12px',
            boxSizing: 'border-box',
            borderTopLeftRadius: T.radiusLg,
            borderTopRightRadius: T.radiusLg,
            backgroundColor: T.flowAction,
            color: T.textInverse,
          }}
        >
          <button
            type="button"
            data-no-pan
            onClick={(e) => {
              e.stopPropagation();
              onExpandGroup?.();
            }}
            title="Expand group"
            style={{
              flexShrink: 0,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 18,
              height: 18,
              padding: 0,
              border: 'none',
              background: 'transparent',
              color: T.textInverse,
              cursor: 'pointer',
            }}
          >
            <ChevronRight size={14} />
          </button>
          <span
            style={{
              flex: 1,
              minWidth: 0,
              fontSize: 12,
              fontWeight: 700,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {node.label}
          </span>
          <span style={{ flexShrink: 0, opacity: 0.85, fontSize: 12, fontWeight: 600 }}>
            {placed.node.detail?.match(/^\d+/)?.[0] ?? ''}
          </span>
        </div>
        {/* Inset summary card — "N Elements" + boundary connections. */}
        <div style={{ padding: GROUP_INNER_PAD }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              height: GROUP_SUMMARY_CARD_H,
              padding: '0 12px',
              boxSizing: 'border-box',
              backgroundColor: T.bgSurface,
              border: `1px solid ${T.borderDefault}`,
              borderRadius: T.radiusMd,
            }}
          >
            <span
              style={{
                flexShrink: 0,
                width: 34,
                height: 34,
                borderRadius: T.radiusMd,
                backgroundColor: T.flowOrchestration,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: T.textInverse,
              }}
            >
              <LayoutGrid size={18} />
            </span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: T.textBright,
                  lineHeight: 1.2,
                }}
              >
                {node.detail
                  ? node.detail.replace(/^(\d+) element/, '$1 Element')
                  : 'Elements'}
              </div>
              {connText ? (
                <div
                  style={{
                    fontSize: 11,
                    fontStyle: 'italic',
                    color: T.textSecondary,
                    marginTop: 2,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {connText}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (node.kind === 'end') {
    return (
      <div
        style={{
          position: 'absolute',
          left: placed.x,
          top: placed.y,
          width: placed.w,
          height: placed.h,
          borderRadius: '50%',
          backgroundColor: T.statusNegative,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: `0 0 0 4px ${T.canvasBg}, ${T.shadowMd}`,
        }}
        title="End"
      >
        <FlowElementIcon kind="end" size={16} color={T.textInverse} />
      </div>
    );
  }

  return (
    <div
      data-no-pan
      onClick={() => onSelect(node.id)}
      style={{
        position: 'absolute',
        left: placed.x,
        top: placed.y,
        width: placed.w,
        minHeight: placed.h,
        backgroundColor: T.bgSurface,
        border: `1px solid ${selected ? T.interactivePrimary : T.borderDefault}`,
        outline: selected ? `1px solid ${T.interactivePrimary}` : 'none',
        borderRadius: T.radiusMd,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '0 14px 0 10px',
        boxSizing: 'border-box',
        boxShadow: selected ? T.shadowXl : T.panelShadow,
        cursor: 'pointer',
      }}
      title={node.description ?? node.label}
    >
      <ConnDot top />
      <ConnDot />
      {/* Collapse toggle: a distinct boxed button INSIDE the card's left edge —
          its own bordered tile (not a bare chevron) so it reads as a separate
          click target from the card body (card click → inspector; this → fold
          the branches). stopPropagation keeps the two from triggering each
          other. */}
      {collapsible ? (
        <button
          type="button"
          data-no-pan
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapse(node.id);
          }}
          title={isCollapsed ? 'Expand branches' : 'Collapse branches'}
          style={{
            flexShrink: 0,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 24,
            height: 24,
            marginLeft: -2,
            borderRadius: T.radiusSm,
            border: 'none',
            backgroundColor: 'transparent',
            color: T.textSecondary,
            cursor: 'pointer',
          }}
        >
          {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
        </button>
      ) : null}
      <ShapedTile kind={node.kind} size={42} glyph={20} />
      {/* Card face is uniform across every element: icon + label + type only
          (Flow Builder parity). Full configuration is progressive-disclosure —
          it lives in the inspector on click — so cards never vary in height or
          become a wall of text (PM feedback #1). */}
      <div style={{ minWidth: 0, flex: 1, padding: '8px 0' }}>
        <div
          style={{
            fontSize: 13.5,
            fontWeight: 700,
            color: T.textBright,
            lineHeight: 1.2,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            minWidth: 0,
          }}
        >
          {node.label}
        </div>
        <div style={{ fontSize: 11, color: T.textMuted, marginTop: 1 }}>{node.typeLabel}</div>
      </div>
    </div>
  );
}

function ConnDot({ top }: { top?: boolean }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        transform: 'translateX(-50%)',
        [top ? 'top' : 'bottom']: -4,
        width: 8,
        height: 8,
        borderRadius: '50%',
        backgroundColor: T.textMuted,
        border: `2px solid ${T.canvasBg}`,
      }}
    />
  );
}

function EmptyState() {
  return (
    <div
      style={{
        display: 'flex',
        height: '100%',
        minHeight: 300,
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 13,
        color: T.textSecondary,
        fontFamily: T.fontFamily,
      }}
    >
      Select a .flow-meta.xml file to render the flow.
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <div
      style={{
        display: 'flex',
        height: '100%',
        minHeight: 300,
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 24px',
        fontFamily: T.fontFamily,
      }}
    >
      <div
        style={{
          borderRadius: T.radiusMd,
          // Themed error surface — a translucent wash of the fault/negative
          // token so it follows Dark+/Light+/High-Contrast like everything else.
          border: `1px solid ${T.statusNegative}`,
          backgroundColor: T.bgElevated,
          padding: '12px 16px',
          fontSize: 13,
          color: T.statusNegative,
        }}
      >
        {message}
      </div>
    </div>
  );
}
