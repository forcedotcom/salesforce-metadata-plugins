/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * The transformed canvas: a single fixed-size box positioned by CanvasViewport's
 * (pan, zoom), containing every placed piece of the diagram.
 *
 * Draw order matters (z-order is implicit in the JSX order):
 *   1. Group boxes (expanded 264 containers) — sit behind everything.
 *   2. Edges + non-fault edge labels (SVG layer).
 *   3. Node cards (element tiles / End marker / collapsed-group summary).
 *   4. Group header chips — drawn AFTER edges so the opaque chip occludes the
 *      incoming connector instead of the line poking through it.
 *   5. Fault badges — HTML overlays sitting atop the cards; the SVG connector
 *      layer is pointer-events:none so this stays clickable.
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';
import { CORNER_R, edgeGeometry, roundedPath } from '../routing';
import type { Layout } from '../layout';
import type { FlowModelView } from '../../../../types/FlowData';
import { GroupBox, GroupHeader } from './GroupBox';
import { Edge, EdgeLabel } from './Edge';
import { NodeView } from './NodeView';
import { FaultBadge } from './FaultBadge';
import { LoopBracket } from './LoopBracket';
import { GoToChip } from './GoToChip';
import { FAULT_BADGE_W, FAULT_STUB_LEN } from '../layout/types';

/**
 * GoTo chip placement relative to the source card's exit slot.
 *
 * - `GOTO_ORPHAN_STUB` — chip top y-offset when the source has no other drawn
 *   outgoing branch. Short vertical stub so the chip hangs just below the card.
 * - `GOTO_FANOUT_SIDE_STUB` — horizontal stub length when the source ALSO has
 *   drawn branches. In that case the GoTo chip routes to the RIGHT of the
 *   source card (mid-height) instead of stacking below with the outcome
 *   labels — otherwise the chip lands on top of a sibling outcome's label
 *   chip and the two overlap.
 * - `GOTO_CHIP_STACK` — vertical gap between stacked GoTo chips from the
 *   same source (rare — a Decision with multiple GoTo outcomes).
 */
const GOTO_ORPHAN_STUB = 6;
const GOTO_FANOUT_SIDE_STUB = 24;
const GOTO_CHIP_STACK = 22;

export interface CanvasProps {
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
  /** Called when a stage step row is clicked — opens its details in the sidebar. */
  onSelectStep?: (stageId: string, stepName: string) => void;
  /** `{stageId, stepName}` for the currently-selected step row, if any. */
  selectedStep?: { stageId: string; stepName: string } | null;
  onToggleCollapse: (id: string) => void;
  onToggleFault: (id: string) => void;
  onToggleGroup: (id: string) => void;
}

export function Canvas({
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
  onSelectStep,
  selectedStep,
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

      {/* Loop brackets: rounded enclosure around every Loop's body, drawn
          behind edges/cards so the bracket reads as wrapping them. The chips
          on the top corners ("For Each" / "After Last") stand in for the
          outcome labels on the loop's outgoing edges. */}
      {layout.loops.map((l) => (
        <LoopBracket key={`loop-${l.loopId}`} loop={l} />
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
        {(() => {
          // The outcome-label chips on a loop's two outgoing edges are replaced
          // by chips on the loop bracket's top corners. Track those edge keys
          // to skip their labels below (the edges themselves are still drawn —
          // they route into and out of the bracket).
          const loopOutcomeEdgeKeys = new Set<string>();
          for (const loop of layout.loops) {
            for (const e of model.edges) {
              if (e.from !== loop.loopId) continue;
              if (e.isFault) continue;
              loopOutcomeEdgeKeys.add(`${e.from}->${e.to}`);
            }
          }
          // Sibling context per edge: when multiple non-fault edges share the
          // same (from, to), each gets its own arrival lane on the target so
          // every outcome has a distinct arrow. Fault edges route into the
          // fault lane, not the target card, so they don't participate.
          const totals = new Map<string, number>();
          const perGroup = new Map<string, (typeof model.edges)[number][]>();
          for (const e of model.edges) {
            if (e.isFault) continue;
            if (e.isGoTo) continue;
            const key = `${e.from}->${e.to}`;
            if (layout.suppressedEdges.has(key)) continue;
            totals.set(key, (totals.get(key) ?? 0) + 1);
            const bucket = perGroup.get(key);
            if (bucket) bucket.push(e);
            else perGroup.set(key, [e]);
          }
          // The label chip width formula in EdgeLabel is `max(30, len*7 + 16)`.
          // Fan the sibling arrival lanes wide enough that the widest chip in
          // a group fits with a small breathing gap — otherwise "Critical"
          // gets occluded by "High" when they land side by side.
          const CHIP_MIN_GAP = 6;
          const chipWidth = (text: string) => Math.max(30, text.length * 7 + 16);
          const laneGapFor = (key: string): number => {
            const bucket = perGroup.get(key);
            if (!bucket) return 0;
            let widest = 0;
            for (const e of bucket) {
              if (!e.label) continue;
              widest = Math.max(widest, chipWidth(e.label));
            }
            return widest + CHIP_MIN_GAP;
          };
          // Fan-out awareness: count the non-fault, non-GoTo, non-suppressed
          // outgoing edges PER SOURCE. Routing uses this to distinguish a
          // fan-out branch (elbow near source) from a join edge (elbow near
          // target) — see `EdgeSiblingContext.sourceOutgoingCount`.
          const outgoingCount = new Map<string, number>();
          for (const e of model.edges) {
            if (e.isFault) continue;
            if (e.isGoTo) continue;
            if (layout.suppressedEdges.has(`${e.from}->${e.to}`)) continue;
            outgoingCount.set(e.from, (outgoingCount.get(e.from) ?? 0) + 1);
          }
          const nextIndex = new Map<string, number>();
          const siblingsFor = (e: (typeof model.edges)[number]) => {
            if (e.isFault) return undefined;
            const key = `${e.from}->${e.to}`;
            const total = totals.get(key) ?? 1;
            const sourceOut = outgoingCount.get(e.from) ?? 1;
            // Emit a sibling context even for single-edge (from,to) pairs
            // when the source itself fans out — routing needs sourceOut to
            // pick the near-source elbow. laneGap/index are meaningless here
            // (only one edge to this target), but siblingCount=1 keeps
            // lane offset at zero so we don't shift the arrival x.
            if (total <= 1 && sourceOut <= 1) return undefined;
            const idx = nextIndex.get(key) ?? 0;
            nextIndex.set(key, idx + 1);
            return {
              siblingIndex: idx,
              siblingCount: total,
              laneGap: laneGapFor(key),
              sourceOutgoingCount: sourceOut,
            };
          };
          return (
            <>
              {model.edges.map((e, i) => {
                if (layout.suppressedEdges.has(`${e.from}->${e.to}`)) return null;
                // GoTo edges are jump references — the renderer draws an
                // inline chip near the source instead of a real connector.
                if (e.isGoTo) return null;
                return (
                  <Edge
                    key={`${e.from}-${e.to}-${i}`}
                    edge={e}
                    from={layout.byId.get(e.from)}
                    to={layout.byId.get(e.to)}
                    boxes={layout.placed}
                    siblings={siblingsFor(e)}
                  />
                );
              })}
              {/* Labels render in a second pass so no connector line is drawn
                  over an outcome chip. Fault edges' labels live on the HTML
                  "Fault" badge overlay, so they're skipped here. Each label
                  is anchored to its own edge geometry (fanned arrival lane)
                  so it sits above its own arrow, not the sibling's. */}
              {(() => {
                const labelIndex = new Map<string, number>();
                return model.edges.map((e, i) => {
                  if (!e.label || e.isFault) return null;
                  if (e.isGoTo) return null;
                  const key = `${e.from}->${e.to}`;
                  if (layout.suppressedEdges.has(key)) return null;
                  // Loop outcome edges keep their arrow but drop the outcome
                  // chip — the equivalent chip lives on the bracket top edge.
                  if (loopOutcomeEdgeKeys.has(key)) return null;
                  const from = layout.byId.get(e.from);
                  const to = layout.byId.get(e.to);
                  if (!from || !to) return null;
                  const total = totals.get(key) ?? 1;
                  const idx = labelIndex.get(key) ?? 0;
                  labelIndex.set(key, idx + 1);
                  const sourceOut = outgoingCount.get(e.from) ?? 1;
                  const sib =
                    total > 1 || sourceOut > 1
                      ? {
                          siblingIndex: idx,
                          siblingCount: total,
                          laneGap: laneGapFor(key),
                          sourceOutgoingCount: sourceOut,
                        }
                      : undefined;
                  const { lx, ly } = edgeGeometry(e, from, to, layout.placed, sib);
                  return (
                    <EdgeLabel key={`lbl-${e.from}-${e.to}-${i}`} x={lx} y={ly} text={e.label} />
                  );
                });
              })()}
            </>
          );
        })()}
        {/* Loop body-return: every body element whose non-fault outgoing edge
            points back to the loop feeds a shared convergence rail below the
            deepest body node; the spine then wraps LEFT around the body with
            rounded corners, rises to the loop card's mid-height, and lands
            on the loop card's LEFT edge — closing the "iterate" path back
            to the loop. Single-return loops degenerate cleanly: the
            convergence rail collapses to a point. */}
        {layout.loops.map((loop) => {
          const returnEdges = model.edges.filter(
            (e) =>
              e.to === loop.loopId &&
              loop.bodyIds.has(e.from) &&
              !e.isFault &&
              !e.isGoTo
          );
          if (returnEdges.length === 0) return null;
          const sources = returnEdges
            .map((e) => layout.byId.get(e.from))
            .filter((p): p is NonNullable<typeof p> => p !== undefined);
          if (sources.length === 0) return null;
          const loopCard = layout.byId.get(loop.loopId);
          if (!loopCard) return null;
          const spineX = loop.forEachChip.x;
          const CONVERGE_GAP = 24;
          const WRAP_GAP_BELOW = 20;
          const deepest = sources.reduce((m, p) => Math.max(m, p.y + p.h), 0);
          const convergeY = deepest + CONVERGE_GAP;
          const wrapY = convergeY + WRAP_GAP_BELOW;
          const wrapX = loop.x;
          const targetX = loopCard.x;
          const targetY = loopCard.y + loopCard.h / 2;
          const R = 12;
          // Rounded-corner path: down from spine → curve left → over to wrapX
          // → curve up → up to targetY → curve right → into loop card left.
          const spine = [
            `M ${spineX} ${convergeY}`,
            `V ${wrapY - R}`,
            `A ${R} ${R} 0 0 1 ${spineX - R} ${wrapY}`,
            `H ${wrapX + R}`,
            `A ${R} ${R} 0 0 1 ${wrapX} ${wrapY - R}`,
            `V ${targetY + R}`,
            `A ${R} ${R} 0 0 1 ${wrapX + R} ${targetY}`,
            `H ${targetX}`,
          ].join(' ');
          // Per-source labels: a body element with a labeled outgoing edge
          // back to the loop (e.g., a Decision's "Default Outcome") deserves
          // its label rendered on the return stub — otherwise the outcome
          // branch is invisible on the canvas even though it exists in the
          // metadata. We label at the top of the vertical stub, just below
          // the source card.
          const labelsBySource = new Map<string, string>();
          for (const re of returnEdges) {
            if (re.label) labelsBySource.set(re.from, re.label);
          }
          return (
            <g key={`loopreturn-${loop.loopId}`}>
              {sources.map((p) => (
                <path
                  key={`loopreturn-${loop.loopId}-${p.node.id}`}
                  d={roundedPath(
                    [
                      { x: p.cx, y: p.y + p.h },
                      { x: p.cx, y: convergeY },
                      { x: spineX, y: convergeY },
                    ],
                    CORNER_R
                  )}
                  stroke={T.edgeNeutral}
                  strokeWidth={1.6}
                  fill="none"
                />
              ))}
              <path
                d={spine}
                stroke={T.edgeNeutral}
                strokeWidth={1.6}
                fill="none"
              />
              {sources.map((p) => {
                const label = labelsBySource.get(p.node.id);
                if (!label) return null;
                return (
                  <EdgeLabel
                    key={`loopreturn-lbl-${loop.loopId}-${p.node.id}`}
                    x={p.cx}
                    y={p.y + p.h + 14}
                    text={label}
                  />
                );
              })}
            </g>
          );
        })}
        {/* Loop → For Each rail: vertical spine from the loop card's bottom
            down into the body's top card, split into two segments with a
            gap around the "For Each" chip so the chip pill visibly
            interrupts the connector. The lower segment gets the arrowhead,
            landing on the body top card's top edge. */}
        {layout.loops.map((loop) => {
          const loopCard = layout.byId.get(loop.loopId);
          if (!loopCard) return null;
          // Body top card = the body member with the smallest Y (highest on
          // the canvas, i.e., directly under the loop card in the spine).
          let bodyTop: (typeof loopCard) | undefined;
          for (const id of loop.bodyIds) {
            const p = layout.byId.get(id);
            if (!p) continue;
            if (!bodyTop || p.y < bodyTop.y) bodyTop = p;
          }
          if (!bodyTop) return null;
          const sx = loopCard.cx;
          const sy = loopCard.y + loopCard.h;
          const tx = bodyTop.cx;
          const ty = bodyTop.y;
          const chipY = loop.forEachChip.y;
          const CHIP_HALF = 14;
          const chipTop = chipY - CHIP_HALF;
          const chipBottom = chipY + CHIP_HALF;
          const upper = `M ${sx} ${sy} V ${chipTop}`;
          const lower =
            sx === tx
              ? `M ${sx} ${chipBottom} V ${ty}`
              : roundedPath(
                  [
                    { x: sx, y: chipBottom },
                    { x: sx, y: (chipBottom + ty) / 2 },
                    { x: tx, y: (chipBottom + ty) / 2 },
                    { x: tx, y: ty },
                  ],
                  CORNER_R
                );
          return (
            <g key={`foreach-${loop.loopId}`}>
              <path d={upper} stroke={T.edgeNeutral} strokeWidth={1.6} fill="none" />
              <path
                d={lower}
                stroke={T.edgeNeutral}
                strokeWidth={1.6}
                fill="none"
                markerEnd="url(#fd-arrow)"
              />
            </g>
          );
        })}
        {/* Loop → After Last rail. Two segments with a gap around the chip.
            The rail picks a SIDE based on where the target sits: right of
            the loop → exit right + hook left into target; left of the loop
            → exit left + hook right into target. This keeps the rail from
            cutting across the loop's body when After Last lands on a
            column that's on the opposite side of the loop card.
            (1) leaves the loop card, curves down onto the outer lane on
                the chosen side, drops to just ABOVE the "After Last" chip;
            (2) resumes just BELOW the chip, continues down past the body,
                hooks INWARD onto the target's spine column, and lands on
                the target's top edge with an arrowhead. */}
        {layout.loops.map((loop) => {
          if (!loop.afterLastTargetId) return null;
          const loopCard = layout.byId.get(loop.loopId);
          const target = layout.byId.get(loop.afterLastTargetId);
          if (!loopCard || !target) return null;
          const chipY = loop.afterLastChip.y;
          const CHIP_HALF = 14;
          const chipTop = chipY - CHIP_HALF;
          const chipBottom = chipY + CHIP_HALF;
          const tx = target.cx;
          const ty = target.y;
          // After Last always exits the loop's RIGHT side. The return leg
          // then swings inward to the target: right target → hook left,
          // left target → hook right through the outer-right lane.
          const exitRight = true;
          const sx = loopCard.x + loopCard.w;
          const sy = loopCard.y + loopCard.h / 2;
          const railX = exitRight ? loop.x + loop.w : loop.x;
          let bodyBottom = loop.y;
          for (const id of loop.bodyIds) {
            const p = layout.byId.get(id);
            if (!p) continue;
            bodyBottom = Math.max(bodyBottom, p.y + p.h);
          }
          const railY = Math.min(bodyBottom + 40, ty - 20);
          const R = 12;
          const upper = [
            `M ${sx} ${sy}`,
            `H ${railX - R}`,
            `A ${R} ${R} 0 0 1 ${railX} ${sy + R}`,
            `V ${chipTop}`,
          ].join(' ');
          // Lower leg swings inward toward the target. When target sits to
          // the LEFT of the outer-right rail (the common case in wide flows),
          // curve down-then-left (arc sweep 1) and enter the target from
          // above. When it sits to the right, curve down-then-right
          // (arc sweep 0) instead.
          const hookLeft = tx <= railX;
          const lower = hookLeft
            ? [
                `M ${railX} ${chipBottom}`,
                `V ${railY - R}`,
                `A ${R} ${R} 0 0 1 ${railX - R} ${railY}`,
                `H ${tx + R}`,
                `A ${R} ${R} 0 0 0 ${tx} ${railY + R}`,
                `V ${ty}`,
              ].join(' ')
            : [
                `M ${railX} ${chipBottom}`,
                `V ${railY - R}`,
                `A ${R} ${R} 0 0 0 ${railX + R} ${railY}`,
                `H ${tx - R}`,
                `A ${R} ${R} 0 0 1 ${tx} ${railY + R}`,
                `V ${ty}`,
              ].join(' ');
          return (
            <g key={`afterlast-${loop.loopId}`}>
              <path d={upper} stroke={T.edgeNeutral} strokeWidth={1.6} fill="none" />
              <path
                d={lower}
                stroke={T.edgeNeutral}
                strokeWidth={1.6}
                fill="none"
                markerEnd="url(#fd-arrow)"
              />
            </g>
          );
        })}
        {/* GoTo chip stubs: draw a short vertical line from the source card's
            bottom exit slot down to its "→ Target" chip, so the chip reads as
            a branch dropping out of the source instead of floating. In the
            orphan case (source has no other drawn outgoing) the stub is a
            short hop just above the chip; in the fan-out case (Decision with
            some outcomes drawn as branches and one authored as GoTo) the
            stub is drawn ALL THE WAY down past the fan-out bar so the GoTo
            reads as a third branch alongside the real outcomes. Fault-GoTo
            edges route to the RIGHT side (fault lane) with a red stub. */}
        {(() => {
          // Count non-fault, non-GoTo, non-suppressed outgoing edges per source
          // — used to decide whether the source is a fan-out parent (chip
          // routes to the RIGHT) or an orphan (chip drops BELOW).
          const drawnOut = new Map<string, number>();
          for (const e of model.edges) {
            if (e.isFault || e.isGoTo) continue;
            if (layout.suppressedEdges.has(`${e.from}->${e.to}`)) continue;
            drawnOut.set(e.from, (drawnOut.get(e.from) ?? 0) + 1);
          }
          const perSource = new Map<string, number>();
          return model.edges.map((e, i) => {
            if (!e.isGoTo || e.isFault) return null;
            const from = layout.byId.get(e.from);
            if (!from) return null;
            const stackIndex = perSource.get(e.from) ?? 0;
            perSource.set(e.from, stackIndex + 1);
            const hasFanOut = (drawnOut.get(e.from) ?? 0) > 0;
            if (hasFanOut) {
              // Fan-out parent: draw a short horizontal stub off the right
              // edge of the source, mid-height. Multiple GoTo chips from the
              // same source stack vertically along that stub's y.
              const sx = from.x + from.w;
              const sy = from.y + from.h / 2 + stackIndex * GOTO_CHIP_STACK;
              return (
                <line
                  key={`goto-stub-${e.from}-${e.to}-${i}`}
                  x1={sx}
                  y1={sy}
                  x2={sx + GOTO_FANOUT_SIDE_STUB}
                  y2={sy}
                  stroke={T.edgeNeutral}
                  strokeWidth={1.6}
                />
              );
            }
            // Orphan: short vertical stub to the chip's top edge.
            const x = from.cx;
            const y1 = from.y + from.h;
            const y2 = from.y + from.h + GOTO_ORPHAN_STUB + stackIndex * GOTO_CHIP_STACK;
            return (
              <line
                key={`goto-stub-${e.from}-${e.to}-${i}`}
                x1={x}
                y1={y1}
                x2={x}
                y2={y2}
                stroke={T.edgeNeutral}
                strokeWidth={1.6}
              />
            );
          });
        })()}
        {/* Fault-GoTo rails: mirrors a regular fault edge — a dashed red hop
            from the source's right edge into the "Fault" badge, then a second
            dashed red hop with an arrowhead from the badge into the "→ Target"
            chip. Reads visually the same as a fault path that lands on a fault
            node, just with a chip standing in for the target. When the fault
            is collapsed, only the near stub is drawn (the arrowed segment and
            the chip are suppressed to match the regular fault-collapse look). */}
        {model.edges.map((e, i) => {
          if (!e.isGoTo || !e.isFault) return null;
          const from = layout.byId.get(e.from);
          if (!from) return null;
          const sx = from.x + from.w;
          const sy = from.y + from.h / 2;
          const badgeLeft = sx + FAULT_STUB_LEN;
          const badgeRight = badgeLeft + FAULT_BADGE_W;
          const chipLeft = badgeRight + FAULT_STUB_LEN;
          const collapsed = collapsedFaults.has(e.from);
          return (
            <g key={`fault-goto-stub-${e.from}-${e.to}-${i}`}>
              <path
                d={`M ${sx} ${sy} L ${badgeLeft} ${sy}`}
                stroke={T.statusNegative}
                strokeWidth={1.6}
                fill="none"
                strokeDasharray="5 4"
              />
              {!collapsed && (
                <path
                  d={`M ${badgeRight} ${sy} L ${chipLeft} ${sy}`}
                  stroke={T.statusNegative}
                  strokeWidth={1.6}
                  fill="none"
                  strokeDasharray="5 4"
                  markerEnd="url(#fd-arrow-fault)"
                />
              )}
            </g>
          );
        })}
      </svg>

      {layout.placed.map((p) => {
        // A collapsed group renders as its own boxed container (header chip +
        // inset summary card). The chevron in the header re-expands it;
        // clicking the body selects the container (focus ring / property
        // panel).
        const groupId = p.node.kind === 'group' ? p.node.id.replace(/^__group__/, '') : undefined;
        return (
          <NodeView
            key={p.node.id}
            placed={p}
            selected={groupId ? groupId === selectedGroupId : p.node.id === selectedId}
            collapsible={branchSources.has(p.node.id)}
            isCollapsed={collapsedBranches.has(p.node.id)}
            isGroupSummary={p.node.kind === 'group'}
            onSelect={groupId ? () => onSelectGroup(groupId) : onSelect}
            onSelectStep={onSelectStep}
            selectedStepName={
              selectedStep && selectedStep.stageId === p.node.id ? selectedStep.stepName : null
            }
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
          Builder parity). The SVG connector layer is pointer-events:none, so
          the clickable chevron chip is an HTML overlay in the same coordinate
          space. Rendered after cards so it sits on top.

          Fault-GoTo edges also get a badge — the "→ Target" chip sits further
          right and is hidden when collapsed, but the collapse control lives on
          the same fault stub so every fault path is collapsible. */}
      {model.edges.map((e, i) => {
        if (!e.isFault) return null;
        const from = layout.byId.get(e.from);
        if (!from) return null;
        if (e.isGoTo) {
          // Badge sits at the center of the fault-GoTo stub, mirroring the
          // regular fault stub geometry.
          const sx = from.x + from.w;
          const sy = from.y + from.h / 2;
          const lx = sx + FAULT_STUB_LEN + FAULT_BADGE_W / 2;
          return (
            <FaultBadge
              key={`fault-${e.from}-${e.to}-${i}`}
              x={lx}
              y={sy}
              collapsed={collapsedFaults.has(e.from)}
              onToggle={() => onToggleFault(e.from)}
            />
          );
        }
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

      {/* "Go To" jump-reference chips — Flow Builder renders these in place of
          a drawn connector when `<isGoTo>true</isGoTo>` is set on the source's
          outcome connector. The chip sits just below the source card's exit
          slot; clicking it selects the target so users can still navigate the
          jump. The line itself is suppressed in layout so no arrow crosses
          the canvas to reach a target that already lives elsewhere. GoTo
          chips are stacked vertically when a single source has multiple
          outcomes that all jump.

          Fault-GoTo edges (a `faultConnector` with `<isGoTo>true</isGoTo>`)
          get a red, right-side variant — the chip lives in the fault lane
          anchored to the source's right edge, mirroring how the regular
          "Fault" badge sits, so the fault path stays visually distinct from
          normal outcome jumps. */}
      {(() => {
        const perSource = new Map<string, number>();
        // GoTo targets may be hidden (jump-only orphans with no structural
        // home on the canvas), so look their label up from the model — not
        // from `layout.byId`, which excludes hidden nodes.
        const nodeById = new Map(model.nodes.map((n) => [n.id, n]));
        // Same fan-out-detection map used by the stub pass above so the chip
        // y-offset matches the stub end-point.
        const drawnOut = new Map<string, number>();
        for (const e of model.edges) {
          if (e.isFault || e.isGoTo) continue;
          if (layout.suppressedEdges.has(`${e.from}->${e.to}`)) continue;
          drawnOut.set(e.from, (drawnOut.get(e.from) ?? 0) + 1);
        }
        return model.edges.map((e, i) => {
          if (!e.isGoTo) return null;
          const from = layout.byId.get(e.from);
          const targetNode = nodeById.get(e.to);
          if (!from || !targetNode) return null;
          const targetPlaced = layout.byId.get(e.to);
          if (e.isFault) {
            // Fault path is collapsible — when the "Fault" badge is collapsed,
            // suppress the "→ Target" chip so the badge stands alone (matches
            // the regular fault-collapse look).
            if (collapsedFaults.has(e.from)) return null;
            // The "Fault" badge already carries the fault label, so the chip
            // itself just names the target (no `Fault: ` prefix).
            // Right-side variant: chip sits past the badge and the second
            // dashed segment, centered on the source's mid-height.
            const x = from.x + from.w + FAULT_STUB_LEN + FAULT_BADGE_W + FAULT_STUB_LEN;
            const y = from.y + from.h / 2;
            return (
              <GoToChip
                key={`goto-${e.from}-${e.to}-${i}`}
                x={x}
                y={y}
                targetLabel={targetNode.label}
                onSelect={targetPlaced ? () => onSelect(e.to) : undefined}
                variant="right"
                fault
              />
            );
          }
          const label = e.label ? `${e.label}: ${targetNode.label}` : targetNode.label;
          const stackIndex = perSource.get(e.from) ?? 0;
          perSource.set(e.from, stackIndex + 1);
          const hasFanOut = (drawnOut.get(e.from) ?? 0) > 0;
          if (hasFanOut) {
            // Fan-out parent: chip lives to the RIGHT of the source card,
            // its LEFT edge anchored just past the horizontal stub, centered
            // on the stub's mid-height. Keeps the chip out of the outcome
            // label column below the source.
            const x = from.x + from.w + GOTO_FANOUT_SIDE_STUB;
            const y = from.y + from.h / 2 + stackIndex * GOTO_CHIP_STACK;
            return (
              <GoToChip
                key={`goto-${e.from}-${e.to}-${i}`}
                x={x}
                y={y}
                targetLabel={label}
                onSelect={targetPlaced ? () => onSelect(e.to) : undefined}
                variant="right"
              />
            );
          }
          const x = from.cx;
          const y = from.y + from.h + GOTO_ORPHAN_STUB + stackIndex * GOTO_CHIP_STACK;
          return (
            <GoToChip
              key={`goto-${e.from}-${e.to}-${i}`}
              x={x}
              y={y}
              targetLabel={label}
              onSelect={targetPlaced ? () => onSelect(e.to) : undefined}
            />
          );
        });
      })()}
    </div>
  );
}
