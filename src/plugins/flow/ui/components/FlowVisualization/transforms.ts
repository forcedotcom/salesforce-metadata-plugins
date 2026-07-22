/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * View-model transforms driven by the sidebar's expand/collapse state.
 *
 * Two independent kinds of collapse, composed in `visibleModel`:
 *
 *  - **Group collapse** (264) — replace a group's members with a single summary
 *    node and reroute crossing edges to it.
 *  - **Branch collapse** (262 Decision/Loop) — hide everything strictly between a
 *    branching element and its immediate post-dominator ("merge point"), then
 *    stitch a synthetic connector to the merge point so the spine stays whole.
 *  - **Fault collapse** — keep the fault edge as a stub-badge off the source and
 *    fold away any node reachable ONLY through that fault edge.
 *
 * The utility functions (`rootIds`, `branchMergePoint`) are exported so the
 * layout pass and the sidebar's collapse-toggle affordance can share them.
 */

import type {
  FlowEdgeView,
  FlowModelView,
  FlowNodeKind,
  FlowNodeView,
} from '../../../types/FlowData.js';

/** Group `edges` by their `from` id in a single pass. */
export function buildOutgoingIndex(edges: FlowEdgeView[]): Map<string, FlowEdgeView[]> {
  const idx = new Map<string, FlowEdgeView[]>();
  for (const e of edges) {
    let bucket = idx.get(e.from);
    if (!bucket) {
      bucket = [];
      idx.set(e.from, bucket);
    }
    bucket.push(e);
  }
  return idx;
}

/** Entry points: prefer Start nodes; else any node with no incoming edge. */
export function rootIds(model: FlowModelView): string[] {
  const starts = model.nodes.filter((n) => n.kind === 'start').map((n) => n.id);
  if (starts.length) {
    return starts;
  }
  const hasIncoming = new Set(model.edges.map((e) => e.to));
  return model.nodes.filter((n) => !hasIncoming.has(n.id)).map((n) => n.id);
}

/**
 * Immediate post-dominator of a branching element: the first node where ALL of
 * its non-fault outgoing branches re-converge. Returns undefined when the
 * branches don't reconverge (each ends in its own End). Runs over a
 * pre-computed outgoing index so callers can reuse it across many sources
 * without paying O(E) per call.
 */
export function branchMergePoint(
  model: FlowModelView,
  sourceId: string,
  outgoing: Map<string, FlowEdgeView[]> = buildOutgoingIndex(model.edges)
): string | undefined {
  const out = (outgoing.get(sourceId) ?? []).filter((e) => !e.isFault);
  if (out.length < 2) {
    return undefined;
  }

  // For each branch, BFS the set of nodes reachable without re-entering source.
  // The merge point is the earliest node common to every branch.
  const reachPerBranch = out.map((e) => {
    const seen = new Set<string>();
    const q = [e.to];
    while (q.length) {
      const id = q.shift()!;
      if (seen.has(id) || id === sourceId) {
        continue;
      }
      seen.add(id);
      for (const o of outgoing.get(id) ?? []) {
        if (!o.isFault && o.to !== sourceId) {
          q.push(o.to);
        }
      }
    }
    return seen;
  });

  let common = new Set(reachPerBranch[0]);
  for (let i = 1; i < reachPerBranch.length; i++) {
    common = new Set([...common].filter((id) => reachPerBranch[i].has(id)));
  }
  if (common.size === 0) {
    return undefined;
  }

  // Pick the candidate closest to the source (smallest BFS distance over
  // non-fault edges).
  const dist = new Map<string, number>();
  const bfs: Array<[string, number]> = [[sourceId, 0]];
  while (bfs.length) {
    const [id, d] = bfs.shift()!;
    if (dist.has(id)) {
      continue;
    }
    dist.set(id, d);
    for (const o of outgoing.get(id) ?? []) {
      if (!o.isFault) {
        bfs.push([o.to, d + 1]);
      }
    }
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
 * Apply 262 expand/collapse: reroute collapsed branches to their merge point,
 * fold fault-collapsed subtrees, and drop everything now unreachable.
 *
 * Two flavors of branch collapse, keyed off the source's kind:
 *   - Loop     — suppress the non-default (For Each) outgoing; keep the
 *                default (After Last) so the spine continues past the loop.
 *   - Decision — reroute to the merge point when branches reconverge; when
 *                they don't, suppress every non-fault outgoing so the diverging
 *                subtrees fold away.
 */
export function applyCollapse(
  model: FlowModelView,
  collapsedBranches: Set<string>,
  collapsedFaults: Set<string>
): FlowModelView {
  if (collapsedBranches.size === 0 && collapsedFaults.size === 0) {
    return model;
  }

  const idset = new Set(model.nodes.map((n) => n.id));
  const nodeById = new Map(model.nodes.map((n) => [n.id, n]));
  const outgoing = buildOutgoingIndex(model.edges);
  const syntheticEdges: FlowEdgeView[] = [];
  const suppressedFrom = new Set<string>();
  // Loop collapse suppresses ONLY the For-Each edge (the non-default outgoing),
  // preserving the After-Last default so the spine continues past the loop.
  const loopCollapsed = new Set<string>();

  // Fault-subtree fold: for every collapsed fault source, gather the fault
  // target and every node reachable from it via non-fault, non-GoTo edges. The
  // fault stub survives (badge stays visible on the source), but the whole
  // downstream branch folds — including targets that would otherwise remain
  // visible via an alternate incoming edge. Matches Flow Builder's fault
  // collapse, which treats the entire fault branch as one unit.
  const faultHidden = new Set<string>();
  for (const source of collapsedFaults) {
    if (!idset.has(source)) continue;
    for (const e of outgoing.get(source) ?? []) {
      if (!e.isFault || e.isGoTo) continue;
      // Walk non-fault descendants of the fault target.
      const stack = [e.to];
      while (stack.length) {
        const cur = stack.pop()!;
        if (faultHidden.has(cur) || cur === source) continue;
        faultHidden.add(cur);
        for (const o of outgoing.get(cur) ?? []) {
          if (o.isFault || o.isGoTo) continue;
          if (faultHidden.has(o.to) || o.to === source) continue;
          stack.push(o.to);
        }
      }
    }
  }

  for (const id of collapsedBranches) {
    if (!idset.has(id)) {
      continue;
    }
    const node = nodeById.get(id);
    if (node?.kind === 'loop') {
      // Loop: fold the For-Each body away; the After-Last default outgoing
      // stays so the spine continues past the loop.
      loopCollapsed.add(id);
      continue;
    }
    const merge = branchMergePoint(model, id, outgoing);
    if (merge) {
      suppressedFrom.add(id);
      syntheticEdges.push({ from: id, to: merge, label: undefined });
    } else {
      // No reconvergence — fall back to suppressing this element's non-fault
      // outgoing branches entirely (each dead-ends).
      suppressedFrom.add(id);
    }
  }

  const keptEdges = model.edges.filter((e) => {
    if (loopCollapsed.has(e.from)) {
      // Preserve the After-Last (default) outgoing so the spine continues;
      // drop the For-Each so the body becomes unreachable and folds away.
      // Fault edges from the loop are handled by the normal collapse rules
      // below — they keep flowing to their fault target unless the badge is
      // separately collapsed.
      if (e.isFault) return true;
      return !!e.isDefault;
    }
    if (suppressedFrom.has(e.from)) {
      // Fault edges are handled separately (they render as stubs when the
      // fault badge is collapsed, and route normally otherwise). Every
      // non-fault outgoing gets suppressed — either replaced by the synthetic
      // merge hop or dropped entirely when there's no reconvergence.
      return !!e.isFault;
    }
    return true;
  });
  const allEdges = [...keptEdges, ...syntheticEdges];

  // Fault edges whose source is fault-collapsed are RETAINED (they render as a
  // stub + badge) but not traversable, so their target/downstream fold away.
  const isCollapsedFaultEdge = (e: FlowEdgeView) =>
    !!e.isFault && collapsedFaults.has(e.from) && idset.has(e.from);

  // Rebuild an outgoing index over the surviving edges for reachability.
  const survivingOutgoing = buildOutgoingIndex(allEdges);
  const reachable = new Set<string>();
  const q = [...rootIds(model)].filter((id) => !faultHidden.has(id));
  while (q.length) {
    const cur = q.shift()!;
    if (reachable.has(cur)) {
      continue;
    }
    reachable.add(cur);
    for (const e of survivingOutgoing.get(cur) ?? []) {
      if (reachable.has(e.to) || isCollapsedFaultEdge(e) || faultHidden.has(e.to)) {
        continue;
      }
      q.push(e.to);
    }
  }

  const edges: FlowEdgeView[] = [];
  for (const e of allEdges) {
    if (!reachable.has(e.from)) {
      continue;
    }
    // Collapsed fault edges ALWAYS render as a stub — even when the fault
    // target survives via a non-fault path (a Decision branch that lands on
    // the same downstream node). The stub keeps the fault hop distinct from
    // the main flow so "collapse" is visibly honored on every fault path.
    if (isCollapsedFaultEdge(e)) {
      edges.push({ ...e, isFaultStub: true });
    } else if (reachable.has(e.to)) {
      edges.push(e);
    }
  }

  return {
    ...model,
    nodes: model.nodes.filter((n) => reachable.has(n.id)),
    edges,
  };
}

/**
 * Apply 264 group collapse: for each collapsed group, replace its members with
 * a single synthetic 'group' summary node and reroute crossing edges to it.
 */
export function applyGroupCollapse(
  model: FlowModelView,
  collapsedGroups: Set<string>
): FlowModelView {
  if (!model.groups || collapsedGroups.size === 0) {
    return model;
  }

  let nodes = model.nodes;
  let edges = model.edges;

  for (const group of model.groups) {
    if (!collapsedGroups.has(group.id)) {
      continue;
    }
    const members = new Set(group.memberIds);
    const present = group.memberIds.filter((id) => nodes.some((n) => n.id === id));
    if (present.length === 0) {
      continue;
    }

    const summaryId = `__group__${group.id}`;

    let incomingCount = 0;
    let outgoingCount = 0;
    for (const e of edges) {
      const fromIn = members.has(e.from);
      const toIn = members.has(e.to);
      if (fromIn && toIn) {
        continue;
      }
      if (toIn) {
        incomingCount += 1;
      }
      if (fromIn) {
        outgoingCount += 1;
      }
    }

    const summaryNode: FlowNodeView = {
      id: summaryId,
      kind: 'group' as FlowNodeKind,
      label: group.label,
      typeLabel: 'Group',
      metaTypeLabel: group.groupType ?? 'Group',
      detail: `${present.length} element${present.length === 1 ? '' : 's'}`,
      details: [],
      autoLabel: false,
      groupConnections: { incoming: incomingCount, outgoing: outgoingCount },
    };

    const rerouted: FlowEdgeView[] = [];
    const seen = new Set<string>();
    for (const e of edges) {
      const fromIn = members.has(e.from);
      const toIn = members.has(e.to);
      if (fromIn && toIn) {
        continue;
      }
      if (!fromIn && !toIn) {
        rerouted.push(e);
        continue;
      }
      const from = fromIn ? summaryId : e.from;
      const to = toIn ? summaryId : e.to;
      if (from === to) {
        continue;
      }
      const key = `${from}->${to}:${e.label ?? ''}:${e.isFault ? 'f' : ''}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      rerouted.push({ ...e, from, to });
    }

    nodes = [...nodes.filter((n) => !members.has(n.id)), summaryNode];
    edges = rerouted;
  }

  return { ...model, nodes, edges };
}

/**
 * Merge End sinks per Decision: for each Decision, walk each of its non-fault,
 * non-GoTo outcome branches down its linear main chain (single non-fault,
 * non-GoTo outgoing at each step) until it terminates at an `end`-kind node.
 * Collapse two or more such branch-terminal Ends into a single shared End so
 * the Decision reads as fanning into one End circle rather than N — matching
 * how Flow Builder groups terminal outcomes.
 *
 * "Linear main chain" means: skip past intermediate elements (Create Records,
 * Actions, Assignments, etc.) as long as the branch keeps flowing in a single
 * direction on non-fault edges. If a branch splits again mid-way, joins another
 * branch, or dead-ends at a non-End, we don't merge that arm — its terminal
 * doesn't converge cleanly.
 *
 * Scope stays per-Decision: Ends reached from different Decisions remain
 * distinct so each Decision's convergence stays visually local.
 */
export function mergeDecisionEndSinks(model: FlowModelView): FlowModelView {
  const kindById = new Map(model.nodes.map((n) => [n.id, n.kind]));
  const decisionIds = model.nodes.filter((n) => n.kind === 'decision').map((n) => n.id);
  if (decisionIds.length === 0) {
    return model;
  }
  const outgoing = buildOutgoingIndex(model.edges);

  // Walk one main-chain step from `id`: if it has exactly one non-fault,
  // non-GoTo outgoing edge, return its target. Otherwise stop (branches,
  // dead-end, or GoTo/fault-only).
  function mainSuccessor(id: string): string | undefined {
    const outs = (outgoing.get(id) ?? []).filter((e) => !e.isFault && !e.isGoTo);
    return outs.length === 1 ? outs[0].to : undefined;
  }

  // Follow the linear main chain from `startId` until an End is reached; give
  // up on any non-linear step. Returns the terminal End id, or undefined.
  function terminalEnd(startId: string): string | undefined {
    const seen = new Set<string>();
    let cur: string | undefined = startId;
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      if (kindById.get(cur) === 'end') return cur;
      cur = mainSuccessor(cur);
    }
    return undefined;
  }

  // Aliases: End node id → canonical End id it should collapse into.
  const alias = new Map<string, string>();
  for (const dId of decisionIds) {
    const endTargets: string[] = [];
    for (const e of outgoing.get(dId) ?? []) {
      if (e.isFault || e.isGoTo) continue;
      const endId = terminalEnd(e.to);
      if (!endId) continue;
      const resolved = alias.get(endId) ?? endId;
      endTargets.push(resolved);
    }
    if (endTargets.length < 2) continue;
    const canonical = endTargets[0];
    for (const t of endTargets) {
      if (t === canonical) continue;
      alias.set(t, canonical);
    }
  }
  if (alias.size === 0) {
    return model;
  }

  const resolve = (id: string): string => alias.get(id) ?? id;
  const edges = model.edges.map((e) => (alias.has(e.to) ? { ...e, to: resolve(e.to) } : e));

  // Drop aliased End nodes that no longer have any incoming edges. An End with
  // surviving edges (e.g. an explicit End referenced from outside these
  // Decisions) stays, but its Decision-branch edges have already been merged
  // into the canonical End.
  const referenced = new Set<string>();
  for (const e of edges) {
    referenced.add(e.from);
    referenced.add(e.to);
  }
  const nodes = model.nodes.filter((n) => !(alias.has(n.id) && !referenced.has(n.id)));
  return { ...model, nodes, edges };
}

/** Full view transform: group collapse first, then branch/fault collapse. */
export function visibleModel(
  model: FlowModelView,
  collapsedBranches: Set<string>,
  collapsedFaults: Set<string>,
  collapsedGroups: Set<string>
): FlowModelView {
  return mergeDecisionEndSinks(
    applyCollapse(applyGroupCollapse(model, collapsedGroups), collapsedBranches, collapsedFaults)
  );
}

/**
 * Classify every source id in one pass over the original model's edges:
 *   - `faultSources`  — has any fault out-edge
 *   - `branchSources` — every Decision and every Loop that carries at least one
 *     non-fault outgoing edge. Decision merge-point rerouting still happens
 *     inside `applyCollapse` when a reconvergence exists; when it doesn't, the
 *     collapse falls back to hiding the diverging subtrees so the chevron
 *     stays honored either way. Loops always fold their For-Each body.
 *
 * Used to drive the canvas's collapse-toggle affordances. Computing both from
 * a shared outgoing index avoids two full edge scans on every model change.
 */
export function collectCollapseSources(model: FlowModelView | undefined): {
  faultSources: Set<string>;
  branchSources: Set<string>;
} {
  const faultSources = new Set<string>();
  const branchSources = new Set<string>();
  if (!model) {
    return { faultSources, branchSources };
  }
  const kindById = new Map(model.nodes.map((n) => [n.id, n.kind]));
  const outgoing = buildOutgoingIndex(model.edges);
  for (const [from, outs] of outgoing) {
    if (outs.some((e) => e.isFault)) {
      faultSources.add(from);
    }
    const kind = kindById.get(from);
    if (kind !== 'decision' && kind !== 'loop') {
      continue;
    }
    const hasNonFaultOut = outs.some((e) => !e.isFault && !e.isGoTo);
    if (hasNonFaultOut) {
      branchSources.add(from);
    }
  }
  return { faultSources, branchSources };
}
