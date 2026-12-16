/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { CanvasViewport } from '@shared/components/CanvasViewport';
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

/**
 * The scaled/translated diagram contents. Split out and memoised so a pan or
 * zoom — which re-runs the CanvasViewport render prop on every pointermove,
 * wheel tick or key press — only updates the wrapper's `transform`, not the
 * whole node/edge subtree. `layout` is referentially stable across pan/zoom
 * (it's a useMemo keyed on the layout signature), so React.memo short-circuits
 * the re-render of the cards and SVG paths.
 */
const IntentCanvasContent = React.memo(function IntentCanvasContent({
  layout,
}: {
  layout: ReturnType<typeof computeIntentFlowLayout>;
}): React.ReactElement {
  return (
    <>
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
    </>
  );
});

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
  // Host updates deserialize fresh objects even when their layout content is
  // unchanged. The exact signature above lets React retain the prior layout
  // input without treating same-length but differently wrapped text as equal.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const layoutData = React.useMemo(() => data, [layoutSignature]);
  const layout = React.useMemo(
    () => computeIntentFlowLayout(layoutData, { nodeHeights }),
    [layoutData, nodeHeights]
  );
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
         * The diagram is an interactive viewport: drag (or arrow keys) to pan,
         * modifier-wheel / pinch (or +/-) to zoom, 0 to fit, and it fits the
         * whole flow to view on load. The `.intent-canvas` box keeps its raw
         * layout dimensions and is scaled / translated by the viewport's
         * (zoom, pan) — layout coordinates and the off-screen height measurement
         * are unaffected (the transform is purely visual).
         *
         * `resetKey` combines the graph's content signature with its measured
         * size, so the view re-fits whenever the flow's content OR dimensions
         * change — every live edit from the flow-builder that alters the graph,
         * and node heights settling after first paint — but only until the user
         * first pans or zooms. While untouched, the preview tracks the AI-built
         * flow so the whole result stays in view; once the user takes over, their
         * zoom/pan is preserved across updates (CanvasViewport handles this),
         * until they hit the fit control. Pinned by the @update e2e in
         * flowintent.e2e.ts.
         *
         * The visually-hidden text alternatives above stay OUTSIDE the
         * transformed box so screen-reader output is never scaled.
         */}
        <CanvasViewport
          contentWidth={layout.canvasWidth}
          contentHeight={layout.canvasHeight}
          zoomControlsVariant="pill"
          // Distinct from the <main> name ("Flow diagram: <label>") so the two
          // are not announced identically (WCAG 2.4.6 Headings and labels).
          ariaLabel={`Pan and zoom ${data.flowLabel}`}
          resetKey={`${layoutSignature}|${layout.canvasWidth}x${layout.canvasHeight}`}
        >
          {({ zoom, pan }) => (
            // No `will-change: transform`: on a large layer the browser keeps a
            // rasterised bitmap and scales it, so text/edges blur when zoomed in
            // (bad for low-vision users). With the memoised child below, only
            // this wrapper's transform changes per pan, so compositing stays
            // cheap without the hint.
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
              }}
            >
              <IntentCanvasContent layout={layout} />
            </div>
          )}
        </CanvasViewport>
      </main>
    </div>
  );
}
