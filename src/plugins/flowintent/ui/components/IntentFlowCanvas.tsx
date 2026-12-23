/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { CanvasViewport } from '@shared/ui/components/CanvasViewport';
import type { EdgeKind, IntentFlow } from '../../types/index.js';
import { computeIntentFlowLayout, type LayoutedEdge } from '../layout/computeIntentFlowLayout.js';
import { useMeasuredNodeHeights } from '../useMeasuredNodeHeights.js';
import { NodeCard, NodeMeasurementLayer } from './NodeCard.js';
import { EdgeLayer, EndpointLayer } from './Edge.js';
import { GroupBox } from './GroupBox.js';

type IntentFlowCanvasProps = { data: IntentFlow };

const EDGE_KIND_LABEL: Record<EdgeKind, string> = {
  sequence: 'sequence',
  branch: 'branch',
  'loop-back': 'loop back',
  fault: 'fault',
};

/** Exact fingerprint of every field consumed by the layout engine. */
export function intentFlowLayoutSignature(data: IntentFlow): string {
  return JSON.stringify({ nodes: data.nodes, edges: data.edges, groups: data.groups ?? [] });
}

/**
 * Structural fingerprint of the graph: node identity + type, edge topology, and
 * group membership — everything that changes the SHAPE of the diagram, and
 * nothing that is merely text (labels, intents, descriptions) or a measured
 * dimension. It drives the viewport's `resetKey`, so adding / removing / rewiring
 * nodes, edges or groups re-fits the view, while editing a label leaves the
 * user's pan and zoom untouched. Deliberately narrower than
 * {@link intentFlowLayoutSignature}, which is text-inclusive because the layout
 * engine reflows on any text change.
 */
export function intentFlowStructuralSignature(data: IntentFlow): string {
  return JSON.stringify({
    nodes: data.nodes.map((node) => [node.id, node.type]),
    edges: data.edges.map((edge) => [edge.from, edge.to, edge.kind ?? 'sequence']),
    groups: (data.groups ?? []).map((group) => [group.id, group.memberNodeIds]),
  });
}

/**
 * Flow-level text alternative to the diagram. Screen-reader users get only a
 * flat sequence of per-node card texts from the graph itself, with no holistic
 * narrative — this prose supplies that narrative (PR#45 [6546411]).
 *
 * The visible, prose `flowDescription` is restored here. The `intentSummary`
 * BULLETS stay omitted (product trim, Session 11); when `flowDescription` is
 * absent we fall back to rendering `intentSummary`'s content as PROSE (joined),
 * NOT a re-added `<ul>`, so a text alternative still exists. Returns null when
 * neither field is present (graceful degradation to per-node card text). All
 * user text renders as React children (auto-escaped).
 */
function flowNarrative(data: IntentFlow): string | undefined {
  if (data.flowDescription && data.flowDescription.trim().length > 0) {
    return data.flowDescription;
  }
  if (data.intentSummary && data.intentSummary.length > 0) {
    // Join the bullets into a single prose paragraph — the content survives as
    // the text alternative without reintroducing the trimmed list markup.
    return data.intentSummary.join(' ');
  }
  return undefined;
}

/**
 * Header block: title icon, title, an optional flow-type badge, and — restored
 * for a11y — the flow-level narrative prose (see {@link flowNarrative}).
 */
function Header({ data }: IntentFlowCanvasProps): React.ReactElement {
  const narrative = flowNarrative(data);
  return (
    <header id="intent-header">
      <h1>
        <span className="intent-icon" aria-hidden="true">
          {/* Decorative compass mark for the diagram title. */}
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
            <path d="M12 12 L16 8 L13 13 L8 16 Z" fill="currentColor" />
          </svg>
        </span>
        <span className="intent-title">{data.flowLabel}</span>
        {data.flowType ? <span className="flow-type-badge">{data.flowType}</span> : null}
      </h1>
      {narrative ? <p className="intent-description">{narrative}</p> : null}
    </header>
  );
}

/** Text alternative for the visual SVG connector layer. */
function FlowConnections({
  data,
  edges,
}: IntentFlowCanvasProps & { edges: LayoutedEdge[] }): React.ReactElement | null {
  if (edges.length === 0) {
    return null;
  }
  const labelsById = new Map(data.nodes.map((node) => [node.id, node.label]));
  return (
    <section className="visually-hidden flow-connections" aria-labelledby="flow-connections-title">
      <h2 id="flow-connections-title">Flow connections</h2>
      <ul>
        {edges.map((edge, index) => {
          const source = labelsById.get(edge.from) ?? 'Unknown source';
          const destination = labelsById.get(edge.to) ?? 'Unknown destination';
          const kind = EDGE_KIND_LABEL[edge.kind ?? 'sequence'];
          return (
            <li className="flow-connection" key={`${edge.from}-${edge.to}-${index}`}>
              {source} connects to {destination}
              {edge.label ? ` via ${edge.label}` : ''}. Connection type: {kind}.
              {edge.isFaultPath && edge.kind !== 'fault' ? ' On a fault path.' : ''}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Text alternative for visual group outlines and their member relationships. */
function FlowGroups({ data }: IntentFlowCanvasProps): React.ReactElement | null {
  if (!data.groups || data.groups.length === 0) {
    return null;
  }
  const labelsById = new Map(data.nodes.map((node) => [node.id, node.label]));
  return (
    <section className="visually-hidden flow-groups" aria-labelledby="flow-groups-title">
      <h2 id="flow-groups-title">Flow groups</h2>
      <ul>
        {data.groups.map((group) => {
          const memberLabels = group.memberNodeIds.map(
            (memberId) => labelsById.get(memberId) ?? 'Unknown member'
          );
          return (
            <li className="flow-group" key={group.id}>
              {group.description}. Members: {memberLabels.join(', ')}.
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * The full FlowIntent read-only diagram: a header plus an absolutely-positioned
 * canvas. Layout is computed client-side here (the parser emits typed data
 * only). Paint order matches z-index intent: group outlines (back), connector
 * lines, node cards, then endpoint dots (front) so dots are never clipped.
 */
export function IntentFlowCanvas({ data }: IntentFlowCanvasProps): React.ReactElement {
  const { nodeHeights, registerNode } = useMeasuredNodeHeights(data.nodes);
  const layoutSignature = React.useMemo(() => intentFlowLayoutSignature(data), [data]);
  const structuralSignature = React.useMemo(() => intentFlowStructuralSignature(data), [data]);
  // Host updates deserialize fresh objects even when their layout content is
  // unchanged. The exact signature above lets React retain the prior layout
  // input without treating same-length but differently wrapped text as equal.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const layoutData = React.useMemo(() => data, [layoutSignature]);
  const layout = React.useMemo(
    () => computeIntentFlowLayout(layoutData, { nodeHeights }),
    [layoutData, nodeHeights]
  );
  // Fit the whole flow to view once per graph SHAPE, using the REAL measured
  // card heights. `nodeHeights` is empty until the off-screen measurement pass
  // runs (and empties again briefly whenever a text edit forces a re-measure),
  // so latch "heights are known for THIS shape" in a ref. The latch survives a
  // text edit's transient re-measure — keeping the user's pan/zoom — and only
  // clears when the shape itself changes (structuralSignature flips), which
  // re-arms the fit. Until it is set, contentWidth/Height are withheld so the
  // viewport fits against measured (not estimated) dimensions; the measurement
  // runs in a layout effect before paint, so there is no unfitted flash.
  const measuredStructureRef = React.useRef<string | null>(null);
  if (nodeHeights.size > 0) {
    measuredStructureRef.current = structuralSignature;
  }
  const dimensionsReady = measuredStructureRef.current === structuralSignature;
  return (
    <div className="flow-intent-app">
      <NodeMeasurementLayer nodes={data.nodes} registerNode={registerNode} />
      <Header data={data} />
      {/*
       * `<main>` names the diagram as the primary content region (SC 1.3.1) with
       * an accessible name derived from the flow label. The node cards are a
       * LIST: the cards are non-interactive (no handlers), so nothing needs to be
       * focusable (SC 2.1.1 is about interactive functionality); list semantics
       * make the node sequence perceivable and navigable to screen readers. Edge
       * / endpoint SVGs stay `aria-hidden`; the adjacent visually-hidden
       * connection list exposes the same source, destination, label, and kind
       * semantics without duplicating the SVG geometry.
       */}
      <main id="intent-root" aria-label={`Flow diagram: ${data.flowLabel}`}>
        <FlowGroups data={data} />
        <FlowConnections data={data} edges={layout.edges} />
        {/*
         * The diagram is an interactive viewport: drag or arrow-key to pan,
         * modifier-wheel / pinch or +/- to zoom, 0 to fit, and it fits the whole
         * flow to view on load. The focusable viewport gives keyboard-only users
         * a way to reach off-screen content (WCAG 2.1.1) now that the page itself
         * no longer scrolls. The
         * `.intent-canvas` box keeps its raw layout dimensions and is scaled /
         * translated by the viewport's (zoom, pan) — layout coordinates and the
         * off-screen height measurement are unaffected (the transform is purely
         * visual). `resetKey` is the STRUCTURAL signature, so the view re-fits
         * when the graph's shape changes (nodes/edges/groups added, removed or
         * rewired) but a text edit — which reflows the layout but not the shape —
         * leaves the user's pan and zoom alone. contentWidth/Height are withheld
         * until card heights are measured so the one-time fit uses real
         * dimensions; `refitOnContentResize` then re-fits once more if those
         * heights settle later (the webview font loading after first paint
         * changes measured card heights), but only until the user first pans or
         * zooms. The visually-hidden text alternatives above stay OUTSIDE
         * the transformed box so screen-reader output is never scaled.
         */}
        <CanvasViewport
          contentWidth={dimensionsReady ? layout.canvasWidth : undefined}
          contentHeight={dimensionsReady ? layout.canvasHeight : undefined}
          zoomControlsVariant="pill"
          resetKey={structuralSignature}
          ariaLabel={`Flow diagram: ${data.flowLabel}`}
          refitOnContentResize
        >
          {({ zoom, pan }) => (
            <div
              className="intent-canvas"
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: `${layout.canvasWidth}px`,
                height: `${layout.canvasHeight}px`,
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: '0 0',
                willChange: 'transform',
              }}
            >
              {layout.groups.map((g) => (
                <GroupBox key={g.id} group={g} />
              ))}
              <EdgeLayer
                edges={layout.edges}
                trunks={layout.trunks}
                width={layout.canvasWidth}
                height={layout.canvasHeight}
              />
              <ul className="node-card-list" role="list">
                {layout.nodes.map((n) => (
                  <NodeCard key={n.id} node={n} />
                ))}
              </ul>
              <EndpointLayer
                edges={layout.edges}
                ports={layout.ports}
                trunks={layout.trunks}
                width={layout.canvasWidth}
                height={layout.canvasHeight}
              />
            </div>
          )}
        </CanvasViewport>
      </main>
    </div>
  );
}
