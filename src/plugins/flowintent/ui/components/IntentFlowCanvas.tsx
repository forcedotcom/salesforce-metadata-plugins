/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { CanvasViewport } from '@shared/ui/components/CanvasViewport';
import type { EdgeKind, IntentFlow } from '../../types/index.js';
import {
  computeIntentFlowLayout,
  type LayoutedEdge,
  type LayoutedNode,
} from '../layout/computeIntentFlowLayout.js';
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
 * Visit forward paths in edge order, finishing a branch before its siblings.
 * A merge becomes available after all of its incoming paths have been visited.
 * Loop-back edges revisit an earlier step and do not affect Tab order.
 */
export function indexBranchNavigation(data: IntentFlow) {
  const graph = new Map(data.nodes.map(({ id }) => [id, { targets: [] as string[], incoming: 0 }]));
  const up = new Map<string, IntentFlow['edges'][number]>();
  const down = new Map<string, IntentFlow['edges'][number]>();
  for (const edge of data.edges) {
    if (edge.kind === 'loop-back') {
      continue;
    }
    const from = graph.get(edge.from);
    const to = graph.get(edge.to);
    if (!from || !to) {
      throw new Error(`Flow Intent edge ${edge.from} -> ${edge.to} references an unknown node.`);
    }
    from.targets.push(edge.to);
    to.incoming += 1;
    // Keep payload order among equally preferred paths, with fault paths as fallbacks.
    const incoming = up.get(edge.to);
    if (!incoming || (incoming.kind === 'fault' && edge.kind !== 'fault')) {
      up.set(edge.to, edge);
    }
    const outgoing = down.get(edge.from);
    if (!outgoing || (outgoing.kind === 'fault' && edge.kind !== 'fault')) {
      down.set(edge.from, edge);
    }
  }

  const ready = data.nodes
    .filter(({ id }) => graph.get(id)?.incoming === 0)
    .map(({ id }) => id)
    .reverse();
  const order: string[] = [];
  while (ready.length > 0) {
    const id = ready.pop()!;
    order.push(id);
    // Push in reverse so the first available branch is visited next.
    const { targets } = graph.get(id) ?? { targets: [] };
    for (let index = targets.length - 1; index >= 0; index -= 1) {
      const target = targets[index];
      const node = graph.get(target);
      if (node && (node.incoming -= 1) === 0) {
        ready.push(target);
      }
    }
  }
  if (order.length !== data.nodes.length) {
    // A non-loop cycle leaves nodes unvisited; fail loudly rather than drop their cards.
    throw new Error('Flow Intent edges contain a cycle that is not a loop-back.');
  }
  return { order, up, down };
}

type BranchNavigation = ReturnType<typeof indexBranchNavigation>;

/** Tab and sideways arrows leave the last ArrowDown arrival at a merge intact. */
export function resolveArrowUpTarget(
  id: string,
  navigation: BranchNavigation,
  arrivals: ReadonlyMap<string, string>
): string | undefined {
  // Without a recorded arrival, prefer the first non-fault parent in payload order.
  return arrivals.get(id) ?? navigation.up.get(id)?.from;
}

/** Destination card id for a navigation key, or undefined when the key should be left alone. */
export function resolveNavigationTarget(
  key: string,
  id: string,
  navigation: BranchNavigation,
  arrivals: ReadonlyMap<string, string>,
  sideways: ReadonlyMap<string, { left?: string; right?: string }>
): string | undefined {
  switch (key) {
    case 'ArrowUp':
      return resolveArrowUpTarget(id, navigation, arrivals);
    case 'ArrowDown':
      return navigation.down.get(id)?.to;
    case 'ArrowLeft':
      return sideways.get(id)?.left;
    case 'ArrowRight':
      return sideways.get(id)?.right;
    case 'Home':
      return navigation.order[0];
    case 'End':
      return navigation.order[navigation.order.length - 1];
    default:
      return undefined;
  }
}

export function indexCanvasRows(nodes: LayoutedNode[], tabOrder: string[]) {
  const nodesById = new Map<string, LayoutedNode>();
  const rows = new Map<number, LayoutedNode[]>();
  for (const node of nodes) {
    nodesById.set(node.id, node);
    const row = rows.get(node.rowIndex);
    if (row) {
      row.push(node);
    } else {
      rows.set(node.rowIndex, [node]);
    }
  }

  const sideways = new Map<string, { left?: string; right?: string }>();
  for (const row of rows.values()) {
    row.sort((a, b) => a.x - b.x);
    let left: string | undefined;
    for (let first = 0; first < row.length; ) {
      const { x, id } = row[first];
      let next = first + 1;
      // Cards sharing a horizontal position have the same left and right neighbors.
      while (row[next]?.x === x) {
        next += 1;
      }
      const right = row[next]?.id;
      for (let index = first; index < next; index += 1) {
        sideways.set(row[index].id, { left, right });
      }
      left = id;
      first = next;
    }
  }

  const orderedNodes = tabOrder.map((id) => {
    const node = nodesById.get(id);
    if (!node) {
      throw new Error(`Flow Intent step ${id} is missing from the layout.`);
    }
    return node;
  });
  return { orderedNodes, sideways };
}

export function describeBranches(
  nodes: readonly Pick<LayoutedNode, 'id' | 'label'>[],
  edges: readonly Pick<LayoutedEdge, 'from' | 'to' | 'kind' | 'label'>[]
) {
  const labelsById = new Map(nodes.map(({ id, label }) => [id, label]));
  const pathsById = new Map<string, string[]>();
  for (const edge of edges) {
    if (edge.kind === 'loop-back') {
      continue;
    }
    const destination = labelsById.get(edge.to);
    if (destination === undefined) {
      throw new Error(`Flow Intent edge ${edge.from} -> ${edge.to} references an unknown node.`);
    }
    const label = edge.label?.trim() || (edge.kind === 'fault' ? 'Fault' : undefined);
    const path = label && label !== destination ? `${label} leads to ${destination}` : destination;
    const sentence = /[.!?]$/.test(path) ? path : `${path}.`;
    const paths = pathsById.get(edge.from);
    if (paths) {
      paths.push(sentence);
    } else {
      pathsById.set(edge.from, [sentence]);
    }
  }

  const descriptions = new Map<string, string>();
  for (const [id, paths] of pathsById) {
    if (paths.length > 1) {
      descriptions.set(id, `Next steps. ${paths.join(' ')}`);
    }
  }
  return descriptions;
}

/**
 * The full FlowIntent read-only diagram: a header plus an absolutely-positioned
 * canvas. Layout is computed client-side here (the parser emits typed data
 * only). Paint order matches z-index intent: group outlines (back), connector
 * lines, node cards, then endpoint dots (front) so dots are never clipped.
 */
export function IntentFlowCanvas({ data }: IntentFlowCanvasProps): React.ReactElement {
  const keyboardHelpId = React.useId();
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
  const branchNavigation = React.useMemo(() => indexBranchNavigation(layoutData), [layoutData]);
  const { orderedNodes, sideways } = React.useMemo(
    () => indexCanvasRows(layout.nodes, branchNavigation.order),
    [layout.nodes, branchNavigation.order]
  );
  const branchDescriptions = React.useMemo(
    () => describeBranches(layout.nodes, layout.edges),
    [layout.nodes, layout.edges]
  );
  const cardsById = React.useRef(new Map<string, HTMLDivElement>());
  // Remembers which card an ArrowDown came from, per destination, so ArrowUp at
  // a merge returns to the branch you came down. Tied to the navigation index it
  // was recorded for, so a data update starts with a clean slate.
  const arrivals = React.useRef<{ navigation: BranchNavigation; from: Map<string, string> } | null>(
    null
  );
  // Called from event handlers only, never during render.
  const arrivalsFor = (navigation: BranchNavigation): Map<string, string> => {
    const current = arrivals.current;
    if (current && current.navigation === navigation) {
      return current.from;
    }
    const fresh = { navigation, from: new Map<string, string>() };
    arrivals.current = fresh;
    return fresh.from;
  };

  const registerCard = React.useCallback((id: string, card: HTMLDivElement | null) => {
    if (card) {
      cardsById.current.set(id, card);
    } else {
      cardsById.current.delete(id);
    }
  }, []);

  function navigateNodes(event: React.KeyboardEvent<HTMLUListElement>): void {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.defaultPrevented
    ) {
      return;
    }
    const { key, target } = event;
    if (!(target instanceof HTMLDivElement)) {
      return;
    }
    const id = target.dataset.flowIntentNodeId;
    if (id === undefined) {
      return;
    }

    const nextId = resolveNavigationTarget(
      key,
      id,
      branchNavigation,
      arrivalsFor(branchNavigation),
      sideways
    );

    const next = nextId === undefined ? undefined : cardsById.current.get(nextId);
    if (!next) {
      // Nothing to move to: leave the key alone so the list can still scroll.
      return;
    }
    event.preventDefault();
    // The viewport above also pans on arrow keys; a move between cards is not a pan.
    event.stopPropagation();
    if (key === 'ArrowDown') {
      arrivalsFor(branchNavigation).set(next.dataset.flowIntentNodeId!, id);
    }
    next.focus();
  }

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
      <main id="intent-root" aria-label={`Flow diagram: ${data.flowLabel}`}>
        <p id={keyboardHelpId} className="visually-hidden intent-keyboard-help">
          Up and Down follow connections. Left and Right stay on the same row. Home and End jump to
          the first and last step. Tab reaches every step and follows each branch to its end before
          the next branch.
        </p>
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
              <ul
                className="node-card-list"
                role="list"
                aria-describedby={keyboardHelpId}
                onKeyDown={navigateNodes}
              >
                {orderedNodes.map((node) => (
                  <NodeCard
                    key={node.id}
                    node={node}
                    registerCard={registerCard}
                    branchDescription={branchDescriptions.get(node.id)}
                  />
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
