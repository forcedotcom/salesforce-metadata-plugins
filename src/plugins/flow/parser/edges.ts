/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Edge materialization pass.
 *
 * `EdgeBuilder` owns the mutable state that used to live as closures inside the
 * old `buildModel`:
 *   - a monotonic end-id counter (one End node per terminal branch),
 *   - the running `edges` array (with `prepend` support for Start edges),
 *   - the `resolve()` helper that either returns an existing node id or mints
 *     a fresh End node when a branch dead-ends.
 *
 * `wireElementEdges` walks the authored elements and emits branch-aware
 * connectors (decision outcomes, loop branches, wait events, faults, linear
 * successors). `wireStartEdges` handles the synthetic Start node's outgoing
 * fan-out (explicit connector, scheduledPaths, or indegree-0 fallback).
 */

import type { FlowEdge, FlowNode } from '../types/FlowData.js';
import { ELEMENT_TYPES } from './elementTypes.js';
import { CONNECTOR_LABELS } from './flowLabels.js';
import {
  XmlValue,
  arr,
  connectorIsGoTo,
  connectorTarget,
  str,
  unwrapRule,
} from './xmlPrimitives.js';

/**
 * Accumulates edges and mints per-branch End nodes on demand. Constructed once
 * per flow; the produced `edges` and freshly-minted end nodes are folded into
 * the model in `buildModel`.
 */
export class EdgeBuilder {
  readonly edges: FlowEdge[] = [];
  private endSeq = 0;

  constructor(
    readonly knownIds: Set<string>,
    private readonly nodes: FlowNode[],
    private readonly endIdBase: string
  ) {}

  addEdge(
    from: string,
    target: string | undefined,
    extra?: Partial<FlowEdge>,
    prepend = false
  ): void {
    const edge: FlowEdge = { from, to: this.resolve(target), ...extra };
    if (prepend) {
      this.edges.unshift(edge);
    } else {
      this.edges.push(edge);
    }
  }

  /**
   * Resolve a target reference to a real node id. A missing target, or one
   * pointing at "End"/an unknown element, terminates the branch — so we mint a
   * fresh End node for it rather than funneling every branch into one sink.
   */
  private resolve(target: string | undefined): string {
    return target && this.knownIds.has(target) ? target : this.mintEnd();
  }

  private mintEnd(): string {
    const id = `${this.endIdBase}_${++this.endSeq}`;
    this.nodes.push({
      id,
      kind: 'end',
      label: 'End',
      typeLabel: 'End',
      metaTypeLabel: 'End',
      details: [],
      autoLabel: false,
    });
    return id;
  }
}

/**
 * Collect every node id that has a structural home on the main spine — i.e., it
 * is reachable from Start by following only non-fault, non-GoTo connectors that
 * resolve to a known element. Used to detect when a `<faultConnector>` points
 * at such a node so we can promote it to a GoTo chip instead of drawing a fault
 * line back onto the spine.
 *
 * This covers two shapes:
 *  1. A `<faultConnector>` pointing at the same node as its own element's
 *     `<connector>` (fault "falls through" to the success path).
 *  2. Multiple elements sharing an error-handler screen that ALSO sits on the
 *     main spine (e.g., reached via a decision's default outcome) — the fault
 *     edges would otherwise all bend back onto the spine and overlap the
 *     shared handler and each other.
 *
 * The reachability restriction matters: raw references (authored `<isGoTo>`
 * connectors, unresolved target names, or edges from a disconnected subgraph
 * that never lands on the spine) would falsely promote a fault whose target
 * has no structural placement, so the target and its downstream subtree would
 * disappear from the canvas instead of rendering in the fault lane.
 */
function collectStructuralSpineTargets(
  flow: Record<string, unknown>,
  knownIds: Set<string>
): Set<string> {
  // Build a resolved, non-fault, non-GoTo adjacency map: source id → target ids.
  const outgoing = new Map<string, string[]>();
  // Track every element that is the target of ANY connector (fault included) so
  // the fallback root selection below matches `wireStartEdges` — which counts
  // materialized fault edges when deciding indegree-0 entry points. Without
  // this, a fault-only target looks like a spine root here (its fault-incoming
  // is invisible in the non-fault adjacency map) and any fault edge landing on
  // it gets promoted to GoTo; `wireStartEdges` then declines to connect Start
  // to it, orphaning the target and its downstream subtree.
  const anyIncoming = new Set<string>();
  const push = (from: string, connector: XmlValue): void => {
    if (!connector || typeof connector !== 'object') {
      return;
    }
    if (connectorIsGoTo(connector)) {
      return;
    }
    const target = connectorTarget(connector);
    if (!target || !knownIds.has(target)) {
      return;
    }
    const list = outgoing.get(from);
    if (list) {
      list.push(target);
    } else {
      outgoing.set(from, [target]);
    }
  };
  const markIncoming = (connector: XmlValue): void => {
    if (!connector || typeof connector !== 'object') {
      return;
    }
    if (connectorIsGoTo(connector)) {
      return;
    }
    const target = connectorTarget(connector);
    if (target && knownIds.has(target)) {
      anyIncoming.add(target);
    }
  };
  // Synthetic Start's outgoing (declared connector, scheduledPaths, or legacy
  // startElementReference) — the entry points to the spine.
  const startId = '__START__';
  const startEl = flow.start as Record<string, unknown> | undefined;
  const declaredStart: string[] = [];
  if (startEl) {
    const main = connectorTarget(startEl.connector);
    if (main && knownIds.has(main)) {
      declaredStart.push(main);
    }
    for (const p of arr(startEl.scheduledPaths as XmlValue)) {
      const t = connectorTarget((p as Record<string, unknown>).connector);
      if (t && knownIds.has(t)) {
        declaredStart.push(t);
      }
    }
  }
  const legacyStart = str(flow.startElementReference);
  if (legacyStart && knownIds.has(legacyStart)) {
    declaredStart.push(legacyStart);
  }
  if (declaredStart.length) {
    outgoing.set(startId, declaredStart);
  }
  const elementIds: string[] = [];
  for (const { tag, kind } of ELEMENT_TYPES) {
    for (const el of arr(flow[tag] as XmlValue)) {
      if (!el || typeof el !== 'object') {
        continue;
      }
      const record = el as Record<string, unknown>;
      const from = str(record.name);
      if (!from) {
        continue;
      }
      elementIds.push(from);
      if (kind === 'decision') {
        for (const rule of arr(record.rules as XmlValue)) {
          push(from, unwrapRule(rule).connector);
        }
        push(from, record.defaultConnector);
      } else if (kind === 'loop') {
        push(from, record.nextValueConnector);
        push(from, record.noMoreValuesConnector);
      } else if (kind === 'wait') {
        for (const evt of arr(record.waitEvents as XmlValue)) {
          push(from, (evt as Record<string, unknown>).connector);
        }
        push(from, record.defaultConnector);
      } else {
        push(from, record.connector);
      }
      // Fault connectors don't feed the spine adjacency (they aren't structural
      // successors), but they DO count as incoming when picking fallback roots —
      // `wireStartEdges` sees the materialized fault edge and won't seed Start
      // to a fault-only target. Mirror that here.
      markIncoming(record.faultConnector as XmlValue);
    }
  }
  // Seed the BFS. Prefer the authored Start fan-out; when Start declares no
  // outgoing (common in autolaunched flows), mirror `wireStartEdges` and treat
  // every indegree-0 element as an entry point. Indegree here MUST include
  // fault-incoming edges — the runtime graph that `wireStartEdges` sees does,
  // and disagreement between the two paths caused fault-only targets to be
  // treated as spine roots here (promoting their fault to GoTo) while
  // `wireStartEdges` refused to seed Start to them, orphaning the target.
  if (!outgoing.has(startId)) {
    for (const targets of outgoing.values()) {
      for (const t of targets) {
        anyIncoming.add(t);
      }
    }
    const entries = elementIds.filter((id) => !anyIncoming.has(id));
    const seeds = entries.length > 0 ? entries : elementIds.slice(0, 1);
    if (seeds.length) {
      outgoing.set(startId, seeds);
    }
  }
  const reachable = new Set<string>();
  const queue: string[] = [startId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const next of outgoing.get(cur) ?? []) {
      if (reachable.has(next)) {
        continue;
      }
      reachable.add(next);
      queue.push(next);
    }
  }
  return reachable;
}

/** Second pass: branch-aware connectors per element kind. */
export function wireElementEdges(flow: Record<string, unknown>, builder: EdgeBuilder): void {
  const structuralTargets = collectStructuralSpineTargets(flow, builder.knownIds);
  for (const { tag, kind } of ELEMENT_TYPES) {
    for (const el of arr(flow[tag] as XmlValue)) {
      if (!el || typeof el !== 'object') {
        continue;
      }
      const record = el as Record<string, unknown>;
      const id = str(record.name);
      if (!id) {
        continue;
      }
      // Skip `<stages>` entries that aren't canvas stages (no `<stageSteps>`) —
      // those are non-canvas orchestrator resources authored on classic flows,
      // not nodes participating in the diagram. Mirrors the nodes pass.
      if (tag === 'stages' && !arr(record.stageSteps as XmlValue).length) {
        continue;
      }

      // Fault connector applies to most data/action elements. A fault connector
      // may itself carry `<isGoTo>true</isGoTo>` — the target already lives
      // elsewhere on the canvas (e.g., a decision's default outcome), so the
      // fault path renders as a `→ Target` chip on the source rather than
      // dragging the target into the fault lane. Flow Builder ALSO renders the
      // fault as a `→ Target` chip whenever the fault target already sits on
      // the main spine (Start-reachable via non-fault, non-GoTo connectors) —
      // either the source element's own success path (fault "falls through"),
      // or a shared error handler also reached from e.g. a decision's default
      // outcome. Without auto-promotion those fault edges bend back onto the
      // spine and stack on top of the shared target. Auto-promote them to GoTo
      // so each one renders as a chip on its own source card. The reachability
      // gate matters — promoting on a raw name match would drop targets that
      // computeLayout never places on the spine.
      const faultTarget = connectorTarget(record.faultConnector);
      if (faultTarget) {
        const faultIsGoTo =
          connectorIsGoTo(record.faultConnector) || structuralTargets.has(faultTarget);
        builder.addEdge(id, faultTarget, {
          label: CONNECTOR_LABELS.fault,
          isFault: true,
          ...(faultIsGoTo ? { isGoTo: true } : {}),
        });
      }

      if (kind === 'decision') {
        for (const rule of arr(record.rules as XmlValue)) {
          const ruleRecord = unwrapRule(rule);
          const isGoTo = connectorIsGoTo(ruleRecord.connector);
          builder.addEdge(id, connectorTarget(ruleRecord.connector), {
            label: str(ruleRecord.label) ?? str(ruleRecord.name),
            ...(isGoTo ? { isGoTo: true } : {}),
          });
        }
        const defaultIsGoTo = connectorIsGoTo(record.defaultConnector);
        builder.addEdge(id, connectorTarget(record.defaultConnector), {
          label: str(record.defaultConnectorLabel) ?? CONNECTOR_LABELS.defaultOutcome,
          isDefault: true,
          ...(defaultIsGoTo ? { isGoTo: true } : {}),
        });
        continue;
      }

      if (kind === 'loop') {
        const nextIsGoTo = connectorIsGoTo(record.nextValueConnector);
        builder.addEdge(id, connectorTarget(record.nextValueConnector), {
          label: CONNECTOR_LABELS.loopForEach,
          ...(nextIsGoTo ? { isGoTo: true } : {}),
        });
        const noMoreIsGoTo = connectorIsGoTo(record.noMoreValuesConnector);
        builder.addEdge(id, connectorTarget(record.noMoreValuesConnector), {
          label: CONNECTOR_LABELS.loopAfterLast,
          isDefault: true,
          ...(noMoreIsGoTo ? { isGoTo: true } : {}),
        });
        continue;
      }

      if (kind === 'wait') {
        for (const evt of arr(record.waitEvents as XmlValue)) {
          const evtRecord = evt as Record<string, unknown>;
          const evtIsGoTo = connectorIsGoTo(evtRecord.connector);
          builder.addEdge(id, connectorTarget(evtRecord.connector), {
            label: str(evtRecord.label) ?? str(evtRecord.name),
            ...(evtIsGoTo ? { isGoTo: true } : {}),
          });
        }
        // Wait's default path. Emit an edge whenever EITHER
        // `<defaultConnector>` OR `<defaultConnectorLabel>` is authored — Flow
        // Builder renders the Default Path branch (dead-ending in an End
        // marker if no target) whenever the label is set, matching the
        // visible branches in the Auto-Layout Canvas.
        const waitDefault = connectorTarget(record.defaultConnector);
        const waitDefaultLabel = str(record.defaultConnectorLabel);
        if (waitDefault || waitDefaultLabel) {
          const waitDefaultIsGoTo = connectorIsGoTo(record.defaultConnector);
          builder.addEdge(id, waitDefault, {
            label: waitDefaultLabel ?? CONNECTOR_LABELS.defaultPath,
            isDefault: true,
            ...(waitDefaultIsGoTo ? { isGoTo: true } : {}),
          });
        }
        continue;
      }

      // Linear elements: a single `<connector>`. If absent, the element is a
      // terminal leaf and flows into the synthetic End node.
      const linearIsGoTo = connectorIsGoTo(record.connector);
      builder.addEdge(
        id,
        connectorTarget(record.connector),
        linearIsGoTo ? { isGoTo: true } : undefined
      );
    }
  }
}

/**
 * Third pass: fan-out from the synthetic Start node. Prefer the explicit
 * `<start><connector>` or legacy `<startElementReference>`. Otherwise (common
 * in autolaunched flows that omit a start node), every element with no
 * incoming edge is an entry point.
 */
export function wireStartEdges(
  flow: Record<string, unknown>,
  nodes: FlowNode[],
  builder: EdgeBuilder,
  startId: string
): void {
  const startEl = flow.start as Record<string, unknown> | undefined;
  const declaredStart = connectorTarget(startEl?.connector) ?? str(flow.startElementReference);
  // Record-triggered flows can also fan out from Start via <scheduledPaths>
  // (each an async branch). These are peer outcomes of Start, not fault edges —
  // they need to be edges on the main spine so downstream elements land on it
  // instead of being pushed into the fault lane.
  const scheduledPaths = arr(startEl?.scheduledPaths as XmlValue)
    .map((p) => p as Record<string, unknown>)
    .map((p) => ({
      target: connectorTarget(p.connector),
      label: str(p.label) ?? str(p.name) ?? str(p.pathType) ?? CONNECTOR_LABELS.scheduledPath,
    }))
    .filter((p): p is { target: string; label: string } => Boolean(p.target));

  if (declaredStart) {
    // If there are scheduled paths, label the main connector so the two
    // branches read as sibling outcomes (Flow Builder's "Run Immediately" vs.
    // "Run Asynchronously"). Prepend all Start edges so they render first.
    for (const p of [...scheduledPaths].reverse()) {
      builder.addEdge(startId, p.target, { label: p.label }, /* prepend */ true);
    }
    builder.addEdge(
      startId,
      declaredStart,
      scheduledPaths.length ? { label: CONNECTOR_LABELS.runImmediately } : undefined,
      /* prepend */ true
    );
    return;
  }

  if (scheduledPaths.length) {
    for (const p of [...scheduledPaths].reverse()) {
      builder.addEdge(startId, p.target, { label: p.label }, /* prepend */ true);
    }
    return;
  }

  const hasIncoming = new Set(builder.edges.map((e) => e.to));
  const entries = nodes.filter(
    (n) => n.kind !== 'start' && n.kind !== 'end' && !hasIncoming.has(n.id)
  );
  // Prepend so Start edges render first; fall back to the first element if
  // the graph is fully cyclic and nothing has indegree 0.
  const targets =
    entries.length > 0
      ? entries
      : nodes.filter((n) => n.kind !== 'start' && n.kind !== 'end').slice(0, 1);
  for (const entry of targets.reverse()) {
    builder.addEdge(startId, entry.id, undefined, true);
  }
}
