/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Top-to-bottom layout for a collapsed view model.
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
 *
 * Recursive traversals from the previous implementation are rewritten as
 * iterative loops here — the layout runs on the browser thread and large flows
 * can otherwise blow the JS call stack (Chrome ~10k, Safari ~40k). See
 * `dfsIterative` and `stampFaultSubtreeIterative` below.
 */

import type { FlowEdgeView, FlowModelView } from '../../../../types/FlowData.js';
import { placeGroups } from './groups.js';
import {
  COL_GAP,
  FAULT_BADGE_W,
  FAULT_LANE_GAP,
  FAULT_STUB_LEN,
  goToChipWidth,
  LAYER_GAP,
  LOOP_PAD_BOTTOM,
  LOOP_PAD_TOP,
  LOOP_PAD_X,
  Layout,
  NODE_H,
  NODE_W,
  PAD_BOTTOM,
  PAD_LEFT,
  PAD_RIGHT,
  PAD_TOP,
  Placed,
  PlacedLoop,
  edgeRank,
  sizeFor,
} from './types.js';

/** Build a map keyed by every node id with an empty array default. */
function bucketize(
  ids: string[],
  edges: FlowEdgeView[],
  which: 'from' | 'to'
): Map<string, FlowEdgeView[]> {
  const idset = new Set(ids);
  const buckets = new Map<string, FlowEdgeView[]>();
  for (const id of ids) {
    buckets.set(id, []);
  }
  for (const e of edges) {
    if (!idset.has(e.from) || !idset.has(e.to)) {
      continue;
    }
    buckets.get(e[which])!.push(e);
  }
  return buckets;
}

/** Iterative DFS. Marks back-edges (edges into a node currently on the stack). */
function findBackEdges(
  roots: string[],
  ids: string[],
  outgoing: Map<string, FlowEdgeView[]>
): Set<FlowEdgeView> {
  const backEdges = new Set<FlowEdgeView>();
  const onStack = new Set<string>();
  const done = new Set<string>();
  // Explicit stack of (id, next-child-index). "Enter" and "exit" are keyed by
  // the child index: when we exhaust children we pop and clear onStack.
  const walk = (start: string) => {
    if (done.has(start) || onStack.has(start)) {
      return;
    }
    const stack: Array<{ id: string; i: number; outs: FlowEdgeView[] }> = [];
    const enter = (id: string) => {
      onStack.add(id);
      stack.push({
        id,
        i: 0,
        outs: (outgoing.get(id) ?? []).filter((e) => !e.isFault),
      });
    };
    enter(start);
    while (stack.length) {
      const top = stack[stack.length - 1];
      if (top.i < top.outs.length) {
        const e = top.outs[top.i++];
        if (onStack.has(e.to)) {
          backEdges.add(e);
          continue;
        }
        if (done.has(e.to)) {
          continue;
        }
        enter(e.to);
      } else {
        onStack.delete(top.id);
        done.add(top.id);
        stack.pop();
      }
    }
  };
  for (const r of roots) {
    walk(r);
  }
  for (const id of ids) {
    walk(id);
  }
  return backEdges;
}

/** Iterative memoized longest-path depth over non-fault, non-back edges. */
function computeLayers(
  ids: string[],
  incoming: Map<string, FlowEdgeView[]>,
  backEdges: Set<FlowEdgeView>
): Map<string, number> {
  const layer = new Map<string, number>();
  // Post-order traversal via an explicit stack. `phase 0` visits (pushes deps),
  // `phase 1` finalizes (all incoming resolved).
  for (const start of ids) {
    if (layer.has(start)) {
      continue;
    }
    const stack: Array<{ id: string; phase: 0 | 1 }> = [{ id: start, phase: 0 }];
    const visiting = new Set<string>();
    while (stack.length) {
      const top = stack[stack.length - 1];
      if (top.phase === 0) {
        if (layer.has(top.id)) {
          stack.pop();
          continue;
        }
        if (visiting.has(top.id)) {
          // Cycle over non-fault, non-back edges shouldn't happen (back-edges
          // are excluded), but if it does, fall back to 0 to make progress.
          layer.set(top.id, 0);
          visiting.delete(top.id);
          stack.pop();
          continue;
        }
        visiting.add(top.id);
        top.phase = 1;
        for (const e of incoming.get(top.id) ?? []) {
          if (e.from === top.id || e.isFault || backEdges.has(e)) {
            continue;
          }
          if (!layer.has(e.from)) {
            stack.push({ id: e.from, phase: 0 });
          }
        }
      } else {
        let max = 0;
        for (const e of incoming.get(top.id) ?? []) {
          if (e.from === top.id || e.isFault || backEdges.has(e)) {
            continue;
          }
          max = Math.max(max, (layer.get(e.from) ?? 0) + 1);
        }
        layer.set(top.id, max);
        visiting.delete(top.id);
        stack.pop();
      }
    }
  }
  return layer;
}

/** Iteratively stamp `startRow, startRow+1, …` down each fault target's subtree. */
function stampFaultSubtreeIterative(
  target: string,
  baseRow: number,
  outgoing: Map<string, FlowEdgeView[]>,
  mainSet: Set<string>,
  layer: Map<string, number>
): void {
  const stamped = new Set<string>();
  const queue: Array<[string, number]> = [[target, baseRow]];
  while (queue.length) {
    const [id, row] = queue.shift()!;
    if (stamped.has(id) || mainSet.has(id)) {
      continue;
    }
    stamped.add(id);
    layer.set(id, row);
    for (const e of outgoing.get(id) ?? []) {
      if (e.isFault) continue;
      if (e.isGoTo) continue;
      queue.push([e.to, row + 1]);
    }
  }
}

/** Iterative preorder DFS producing a stable left-to-right sibling ordering. */
function computeOrder(
  roots: string[],
  ids: string[],
  outgoing: Map<string, FlowEdgeView[]>
): Map<string, number> {
  const order = new Map<string, number>();
  const seen = new Set<string>();
  let seq = 0;
  const visit = (start: string) => {
    if (seen.has(start)) {
      return;
    }
    const stack: string[] = [start];
    while (stack.length) {
      const id = stack.pop()!;
      if (seen.has(id)) {
        continue;
      }
      seen.add(id);
      order.set(id, seq++);
      const outs = (outgoing.get(id) ?? [])
        .filter((e) => !e.isFault && !e.isGoTo)
        .slice()
        .sort((a, b) => edgeRank(a) - edgeRank(b));
      // Push in reverse so the lowest-rank child pops next (preorder LTR).
      for (let i = outs.length - 1; i >= 0; i--) {
        if (!seen.has(outs[i].to)) {
          stack.push(outs[i].to);
        }
      }
    }
  };
  for (const r of roots) {
    visit(r);
  }
  for (const id of ids) {
    visit(id);
  }
  return order;
}

/**
 * Iterative subtree-width memoization and top-down x placement.
 *
 * Each parent has two disjoint child lists:
 *   - `treeChildren[parent]`   — fan-out children (branch outcomes). Laid out
 *     side-by-side in a horizontal band centered on the parent.
 *   - `postJoinChild[parent]`  — optional single child that represents the
 *     RECONVERGENCE point (all branches merged back). Placed directly under
 *     the parent's center column; its own subtree fans out from there. Its
 *     width is NOT added to the fan-out band — it's overlaid vertically —
 *     so branches don't get pushed sideways by the trailing merged chain.
 *
 * Subtree width is `max(slot, fan-out sum, post-join width)` — whichever axis
 * needs the most horizontal room dominates.
 */
function placeSpanningTree(
  treeRoots: string[],
  treeChildren: Map<string, string[]>,
  postJoinChild: Map<string, string>,
  slot: number
): Map<string, number> {
  const subtreeWidth = new Map<string, number>();
  const allChildrenOf = (id: string): string[] => {
    const out = [...(treeChildren.get(id) ?? [])];
    const pj = postJoinChild.get(id);
    if (pj) out.push(pj);
    return out;
  };
  // Post-order (children before parent) via explicit stack.
  for (const root of treeRoots) {
    if (subtreeWidth.has(root)) {
      continue;
    }
    const stack: Array<{ id: string; phase: 0 | 1 }> = [{ id: root, phase: 0 }];
    while (stack.length) {
      const top = stack[stack.length - 1];
      if (top.phase === 0) {
        top.phase = 1;
        for (const c of allChildrenOf(top.id)) {
          if (!subtreeWidth.has(c)) {
            stack.push({ id: c, phase: 0 });
          }
        }
      } else {
        const fanOut = treeChildren.get(top.id) ?? [];
        const pj = postJoinChild.get(top.id);
        const fanOutSum = fanOut.reduce((acc, c) => acc + (subtreeWidth.get(c) ?? slot), 0);
        const pjWidth = pj ? (subtreeWidth.get(pj) ?? slot) : 0;
        subtreeWidth.set(top.id, Math.max(slot, fanOutSum, pjWidth));
        stack.pop();
      }
    }
  }

  // Top-down x placement via explicit stack.
  const cx = new Map<string, number>();
  let rootCursor = 0;
  for (const root of treeRoots) {
    const width = subtreeWidth.get(root) ?? slot;
    const stack: Array<{ id: string; x: number }> = [{ id: root, x: rootCursor + width / 2 }];
    while (stack.length) {
      const { id, x } = stack.pop()!;
      cx.set(id, x);
      const fanOut = treeChildren.get(id) ?? [];
      const pj = postJoinChild.get(id);
      if (fanOut.length > 0) {
        const totalWidth = fanOut.reduce((acc, c) => acc + (subtreeWidth.get(c) ?? slot), 0);
        let cursor = x - totalWidth / 2;
        // Push children in reverse so leftmost pops first (visual order for debug).
        const positioned: Array<{ id: string; x: number }> = [];
        for (const c of fanOut) {
          const cw = subtreeWidth.get(c) ?? slot;
          positioned.push({ id: c, x: cursor + cw / 2 });
          cursor += cw;
        }
        for (let i = positioned.length - 1; i >= 0; i--) {
          stack.push(positioned[i]);
        }
      }
      // Post-join child sits directly under the parent's center column, in a
      // later row (its own longest-path layer). Anything hanging off it
      // continues to fan out symmetrically from x.
      if (pj) {
        stack.push({ id: pj, x });
      }
    }
    rootCursor += width;
  }
  return cx;
}

/** Iteratively gather every node reachable from `start` over non-fault edges. */
function gatherFaultSubtree(start: string, outgoing: Map<string, FlowEdgeView[]>): Set<string> {
  const subtree = new Set<string>();
  const q: string[] = [start];
  while (q.length) {
    const id = q.shift()!;
    if (subtree.has(id)) {
      continue;
    }
    subtree.add(id);
    for (const e of outgoing.get(id) ?? []) {
      if (e.isFault) continue;
      if (e.isGoTo) continue;
      q.push(e.to);
    }
  }
  return subtree;
}

/**
 * For every Loop element, collect the set of node ids reachable from its
 * `<nextValueConnector>` target that eventually loop back to the Loop itself.
 * Traversal stops at the Loop node and never crosses fault edges — those live
 * outside the bracket geometry. The Loop node itself is NOT part of the body.
 */
function computeLoopBodies(
  model: FlowModelView,
  outgoing: Map<string, FlowEdgeView[]>
): Map<string, Set<string>> {
  const bodies = new Map<string, Set<string>>();
  for (const n of model.nodes) {
    if (n.kind !== 'loop') continue;
    // The For Each branch is the non-default, non-fault outgoing edge. The
    // default (isDefault: true) is the After Last / no-more-values path,
    // which sits OUTSIDE the bracket.
    const outs = outgoing.get(n.id) ?? [];
    const forEach = outs.find((e) => !e.isDefault && !e.isFault && !e.isGoTo);
    if (!forEach) continue;
    const body = new Set<string>();
    const q: string[] = [forEach.to];
    while (q.length) {
      const id = q.shift()!;
      if (id === n.id || body.has(id)) continue;
      body.add(id);
      for (const e of outgoing.get(id) ?? []) {
        if (e.isFault) continue;
        if (e.isGoTo) continue;
        if (e.to === n.id) continue;
        q.push(e.to);
      }
    }
    // Fold in fault subtrees of body members: Flow Builder wraps a body
    // element's fault path inside the same bracket, since the fault happens
    // during a loop iteration. Walk each body member's fault-edge targets and
    // follow their non-fault, non-GoTo downstream chains, stopping at the loop
    // node itself.
    const faultRoots: string[] = [];
    for (const bid of body) {
      for (const e of outgoing.get(bid) ?? []) {
        if (!e.isFault) continue;
        if (e.isGoTo) continue;
        if (e.to === n.id) continue;
        faultRoots.push(e.to);
      }
    }
    const fq: string[] = [...faultRoots];
    while (fq.length) {
      const id = fq.shift()!;
      if (id === n.id || body.has(id)) continue;
      body.add(id);
      for (const e of outgoing.get(id) ?? []) {
        if (e.isFault) continue;
        if (e.isGoTo) continue;
        if (e.to === n.id) continue;
        fq.push(e.to);
      }
    }
    if (body.size > 0) bodies.set(n.id, body);
  }
  return bodies;
}

export function computeLayout(model: FlowModelView): Layout {
  const ids = model.nodes.map((n) => n.id);
  const incoming = bucketize(ids, model.edges, 'to');
  const outgoing = bucketize(ids, model.edges, 'from');

  // 1. Partition: "main" = reachable from Start without ever crossing a fault
  //    OR GoTo edge; fault-lane nodes are anything reachable from a fault edge
  //    target; anything left is a GoTo-only orphan (a jump target with no
  //    structural home) and is hidden from the canvas — the "→ Target" chip on
  //    the source is the sole representation for that path.
  const starts = model.nodes.filter((n) => n.kind === 'start').map((n) => n.id);
  const roots = starts.length ? starts : ids.filter((id) => incoming.get(id)!.length === 0);
  const mainSet = new Set<string>();
  {
    const q = [...roots];
    while (q.length) {
      const id = q.shift()!;
      if (mainSet.has(id)) {
        continue;
      }
      mainSet.add(id);
      for (const e of outgoing.get(id)!) {
        if (e.isFault) {
          continue;
        }
        if (e.isGoTo) {
          continue;
        }
        if (!mainSet.has(e.to)) {
          q.push(e.to);
        }
      }
    }
  }
  // Fault-reachable set: everything you land on by crossing a fault edge (and
  // everything downstream of that over non-fault, non-GoTo edges). Nodes here
  // sit in the right-side fault lane. Anything neither in mainSet nor here is
  // GoTo-only — hidden from the canvas.
  const faultReachable = new Set<string>();
  for (const e of model.edges) {
    if (!e.isFault) continue;
    // A GoTo fault jumps to an element that already has a structural home on
    // the canvas — the target must NOT get pulled into the fault lane.
    if (e.isGoTo) continue;
    const q: string[] = [e.to];
    while (q.length) {
      const id = q.shift()!;
      if (mainSet.has(id) || faultReachable.has(id)) continue;
      faultReachable.add(id);
      for (const oe of outgoing.get(id) ?? []) {
        if (oe.isFault) continue;
        if (oe.isGoTo) continue;
        q.push(oe.to);
      }
    }
  }
  const hidden = new Set<string>();
  for (const n of model.nodes) {
    if (!mainSet.has(n.id) && !faultReachable.has(n.id)) {
      hidden.add(n.id);
    }
  }

  // 2. Row assignment: longest path over non-fault edges. Back-edges (loop
  //    body → loop) are excluded so loop bodies land below the loop element.
  //    GoTo edges are treated the same way — they're jumps to already-placed
  //    elements, not structural spine edges, so they must not pull the target
  //    off its own layout parent's row.
  const backEdges = findBackEdges(roots, ids, outgoing);
  for (const e of model.edges) {
    if (e.isGoTo) backEdges.add(e);
  }
  const layer = computeLayers(ids, incoming, backEdges);

  // Which main-spine nodes descend from a Decision element? These are the
  // "inside a Decision branch" fault sources. Their fault targets land one row
  // BELOW the source and get anchored in the column immediately right of the
  // source (Flow Builder parity — the fault hop reads as an L: right then
  // down into the target's top). Every other fault source keeps the older
  // same-row, far-right-fault-lane placement.
  const inDecisionBranch = new Set<string>();
  {
    // BFS from each Decision's non-fault, non-GoTo, non-back-edge outputs;
    // everything reachable in main-set is "inside a decision branch".
    const decisionIds = model.nodes.filter((n) => n.kind === 'decision').map((n) => n.id);
    const q: string[] = [];
    for (const dId of decisionIds) {
      for (const e of outgoing.get(dId) ?? []) {
        if (e.isFault || e.isGoTo) continue;
        if (!mainSet.has(e.to)) continue;
        q.push(e.to);
      }
    }
    while (q.length) {
      const id = q.shift()!;
      if (inDecisionBranch.has(id)) continue;
      inDecisionBranch.add(id);
      for (const e of outgoing.get(id) ?? []) {
        if (e.isFault || e.isGoTo) continue;
        if (!mainSet.has(e.to)) continue;
        q.push(e.to);
      }
    }
  }

  // Fault subtrees: for fault sources inside a Decision branch, the target
  // sits ONE ROW BELOW the source (L-shape fault edge). For every other fault
  // source the target sits at the SAME row as its source (horizontal "Fault"
  // hop is level), with anything hanging off it stepping down one row.
  // Longest-path rows are meaningless for nodes only reachable through fault
  // edges, so we override them here either way.
  const faultParent = new Map<string, string>();
  for (const e of model.edges) {
    if (e.isFault && !e.isGoTo) {
      faultParent.set(e.to, e.from);
    }
  }
  for (const [target, source] of faultParent) {
    const sourceRow = layer.get(source) ?? 0;
    const baseRow = inDecisionBranch.has(source) ? sourceRow + 1 : sourceRow;
    stampFaultSubtreeIterative(target, baseRow, outgoing, mainSet, layer);
  }

  // Merged End convergence: when `mergeDecisionEndSinks` collapses multiple
  // Decision branches into one End, that End can otherwise land at the same
  // row as a fault-subtree node hanging off one of its predecessors (e.g. a
  // Post Notification fault chain from Create Contact). Push the merged End
  // below the deepest node in any fault subtree reachable from its ancestor
  // chain so the convergence renders CLEARLY below the fault content.
  {
    // Ends with ≥2 non-fault, non-GoTo, non-back-edge main-set predecessors —
    // these are the ones that got merged.
    const isMergedEnd = (id: string): boolean => {
      const node = model.nodes.find((n) => n.id === id);
      if (!node || node.kind !== 'end') return false;
      const preds = (incoming.get(id) ?? []).filter(
        (e) => !e.isFault && !e.isGoTo && !backEdges.has(e) && mainSet.has(e.from)
      );
      return new Set(preds.map((e) => e.from)).size >= 2;
    };
    for (const id of ids) {
      if (!mainSet.has(id) || !isMergedEnd(id)) continue;
      // Walk back over main-set predecessors, collecting the deepest row of any
      // fault subtree hanging off any node in that ancestor chain.
      const visited = new Set<string>();
      const q: string[] = [id];
      let deepestFaultRow = -Infinity;
      while (q.length) {
        const cur = q.shift()!;
        if (visited.has(cur)) continue;
        visited.add(cur);
        for (const oe of outgoing.get(cur) ?? []) {
          if (!oe.isFault || oe.isGoTo) continue;
          // Walk the fault subtree from oe.to and take max layer.
          const fq: string[] = [oe.to];
          const fseen = new Set<string>();
          while (fq.length) {
            const fid = fq.shift()!;
            if (fseen.has(fid) || mainSet.has(fid)) continue;
            fseen.add(fid);
            const l = layer.get(fid);
            if (l !== undefined) deepestFaultRow = Math.max(deepestFaultRow, l);
            for (const foe of outgoing.get(fid) ?? []) {
              if (foe.isFault || foe.isGoTo) continue;
              fq.push(foe.to);
            }
          }
        }
        for (const pe of incoming.get(cur) ?? []) {
          if (pe.isFault || pe.isGoTo || backEdges.has(pe)) continue;
          if (!mainSet.has(pe.from)) continue;
          q.push(pe.from);
        }
      }
      if (!Number.isFinite(deepestFaultRow)) continue;
      const currentRow = layer.get(id) ?? 0;
      const targetRow = deepestFaultRow + 1;
      if (targetRow > currentRow) {
        // Shift the End and everything reachable from it (non-fault) uniformly
        // downward so any trailing spine stays contiguous.
        const delta = targetRow - currentRow;
        const bumped = new Set<string>();
        const bumpQ: string[] = [id];
        while (bumpQ.length) {
          const b = bumpQ.shift()!;
          if (bumped.has(b)) continue;
          bumped.add(b);
          layer.set(b, (layer.get(b) ?? 0) + delta);
          for (const oe of outgoing.get(b) ?? []) {
            if (oe.isFault || backEdges.has(oe) || oe.isGoTo) continue;
            bumpQ.push(oe.to);
          }
        }
      }
    }
  }

  // Loop After-Last targets: the default outgoing of a Loop is the "After Last"
  // branch — everything downstream of it must sit BELOW the entire For-Each
  // body so the branch reads as exiting the bottom of the bracket, not as a
  // horizontal sibling of the body. Longest-path layers can't see this because
  // the body → loop back-edge is excluded; without a nudge the After-Last chain
  // lands at row `loopRow + 1`, right next to the body's top row.
  const loopBodiesEarly = computeLoopBodies(model, outgoing);
  for (const [loopId, body] of loopBodiesEarly) {
    let deepest = layer.get(loopId) ?? 0;
    for (const bid of body) {
      deepest = Math.max(deepest, layer.get(bid) ?? 0);
    }
    const targetRow = deepest + 1;
    const outs = outgoing.get(loopId) ?? [];
    for (const e of outs) {
      if (e.isFault || !e.isDefault) continue;
      const start = e.to;
      const startRow = layer.get(start) ?? 0;
      if (startRow >= targetRow) continue;
      const delta = targetRow - startRow;
      // Walk everything reachable from the After-Last target over non-fault
      // edges and shift each by `delta`, so the whole downstream chain slides
      // uniformly below the loop body.
      const q: string[] = [start];
      const bumped = new Set<string>();
      while (q.length) {
        const id = q.shift()!;
        if (bumped.has(id)) continue;
        bumped.add(id);
        layer.set(id, (layer.get(id) ?? 0) + delta);
        for (const oe of outgoing.get(id) ?? []) {
          if (oe.isFault) continue;
          if (backEdges.has(oe)) continue;
          if (bumped.has(oe.to)) continue;
          q.push(oe.to);
        }
      }
    }
  }

  // 3. Stable left-to-right sibling ordering via preorder DFS.
  const order = computeOrder(roots, ids, outgoing);

  // 4. X position via subtree-block layout: each subtree occupies its own
  //    horizontal band so independent branches never interleave. Build a
  //    spanning tree over mainSet.
  //
  //    Parent selection: a single-predecessor node hangs off that predecessor
  //    as a FAN-OUT child (siblings share a horizontal band).
  //    A JOIN node (≥2 non-fault predecessors — every branch in a Decision
  //    reconverges into it) can't sit in the fan-out band without inflating
  //    one branch's width and shoving siblings sideways. Instead we attach
  //    it as the POST-JOIN child of the lowest common ancestor (the branching
  //    element itself) — the trailing subtree hangs directly below the
  //    ancestor's center column, matching Flow Builder.
  // Column slot widens to the widest node so wider elements (Flow Orchestrator
  // stage containers, ~300px vs the default 260px) still get COL_GAP breathing
  // room from siblings instead of overlapping into the neighbouring column.
  let maxNodeW = NODE_W;
  for (const n of model.nodes) {
    const w = sizeFor(n).w;
    if (w > maxNodeW && w < NODE_W * 2) {
      maxNodeW = w;
    }
  }
  const slot = maxNodeW + COL_GAP;
  const treeChildren = new Map<string, string[]>();
  const postJoinChild = new Map<string, string>();
  const treeParent = new Map<string, string>();
  for (const id of ids) {
    if (mainSet.has(id)) {
      treeChildren.set(id, []);
    }
  }
  // Two-pass: (1) attach single-parent nodes so we have a partial tree, then
  // (2) attach joins to the LCA of their predecessors in that partial tree.
  // Process in longest-path (layer) order so ancestors are wired before their
  // descendants can be queried for LCAs.
  const byLayer = ids
    .filter((id) => mainSet.has(id))
    .sort((a, b) => (layer.get(a) ?? 0) - (layer.get(b) ?? 0));
  const pendingJoins: string[] = [];
  for (const id of byLayer) {
    // Dedupe: a Decision can have multiple labeled edges to the same target
    // (e.g. "Critical" and "High" both routing to the same queue). That's a
    // SINGLE parent-child relationship, not a join — counting each edge would
    // falsely trigger the postJoin path and mis-place the child.
    const preds = Array.from(
      new Set(
        incoming
          .get(id)!
          .filter((e) => !e.isFault && !backEdges.has(e) && mainSet.has(e.from))
          .map((e) => e.from)
      )
    );
    if (preds.length === 0) continue;
    if (preds.length === 1) {
      const parent = preds[0];
      // Loop After-Last: the parent is a Loop AND the incoming edge is the
      // default (After Last) branch. Anchor it as the Loop's post-join child
      // so it sits directly under the Loop's column and its own subtree fans
      // out from there — the branch reads as the spine continuing below the
      // bracket rather than a horizontal sibling of the For-Each body.
      const parentNode = model.nodes.find((n) => n.id === parent);
      const incomingEdge = incoming
        .get(id)!
        .find((e) => e.from === parent && !e.isFault && !backEdges.has(e));
      if (parentNode?.kind === 'loop' && incomingEdge?.isDefault && !postJoinChild.has(parent)) {
        postJoinChild.set(parent, id);
        treeParent.set(id, parent);
        continue;
      }
      treeChildren.get(parent)!.push(id);
      treeParent.set(id, parent);
    } else {
      pendingJoins.push(id);
    }
  }
  // Walk from a node up through treeParent until we hit a root; the LCA of a
  // set of nodes is the first ancestor reached by all of them.
  const ancestorsOf = (start: string): string[] => {
    const chain: string[] = [];
    let cur: string | undefined = start;
    const seen = new Set<string>();
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      chain.push(cur);
      cur = treeParent.get(cur);
    }
    return chain;
  };
  for (const id of pendingJoins) {
    // Dedupe: a Decision can have multiple labeled edges to the same target
    // (e.g. "Critical" and "High" both routing to the same queue). That's a
    // SINGLE parent-child relationship, not a join — counting each edge would
    // falsely trigger the postJoin path and mis-place the child.
    const preds = Array.from(
      new Set(
        incoming
          .get(id)!
          .filter((e) => !e.isFault && !backEdges.has(e) && mainSet.has(e.from))
          .map((e) => e.from)
      )
    );
    // Intersect ancestor chains. Start with preds[0]'s chain as the candidate
    // set; for each remaining pred, keep only its ancestors that also appear
    // there. First ancestor of preds[0] that survives all intersections wins.
    const chains = preds.map((p) => new Set(ancestorsOf(p)));
    const primary = ancestorsOf(preds[0]);
    let lca: string | undefined;
    for (const cand of primary) {
      if (chains.every((s) => s.has(cand))) {
        lca = cand;
        break;
      }
    }
    // Fall back to first predecessor if no LCA (shouldn't happen inside a
    // connected main tree, but keeps us safe on odd graphs). In that
    // fallback case treat it as a fan-out child.
    if (!lca) {
      treeChildren.get(preds[0])!.push(id);
      treeParent.set(id, preds[0]);
      continue;
    }
    // If the LCA is itself one of the join's predecessors, there's a direct
    // bypass edge from the branching element to this join (e.g. a decision's
    // default outcome skips the rule branch and lands on the merge point).
    // Placing it as a post-join child would center it under the branching
    // element AND under the rule branch's single fan-out child, collapsing
    // both branches into one column. Treat it as a fan-out sibling instead so
    // the bypass reads as a proper second branch.
    if (preds.includes(lca)) {
      treeChildren.get(lca)!.push(id);
      treeParent.set(id, lca);
      continue;
    }
    // If the LCA already has a post-join child at a lower row (an outer merge
    // is already claiming its center column), fall back to fan-out attachment
    // rather than replacing it — outer merges dominate inner ones visually.
    const existing = postJoinChild.get(lca);
    if (existing !== undefined) {
      treeChildren.get(lca)!.push(id);
      treeParent.set(id, lca);
      continue;
    }
    postJoinChild.set(lca, id);
    treeParent.set(id, lca);
  }
  // Sort each parent's children by edge rank (primary → default → fault) then
  // DFS order to match the visual left-to-right fan-out.
  for (const [parent, children] of treeChildren) {
    const outs = outgoing.get(parent) ?? [];
    children.sort((a, b) => {
      const ea = outs.find((e) => e.to === a);
      const eb = outs.find((e) => e.to === b);
      const rankA = ea ? edgeRank(ea) : 999;
      const rankB = eb ? edgeRank(eb) : 999;
      if (rankA !== rankB) {
        return rankA - rankB;
      }
      return (order.get(a) ?? 0) - (order.get(b) ?? 0);
    });
  }
  const treeRoots = roots.filter((id) => mainSet.has(id));
  const cx = placeSpanningTree(treeRoots, treeChildren, postJoinChild, slot);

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

  // Body-fault placement: a fault subtree whose source lives inside a loop
  // body belongs INSIDE the loop bracket (Flow Builder wraps it there since
  // the fault happens during a loop iteration). Place each such target one
  // slot to the right of its faulting source, and let anything downstream
  // continue in that column. These nodes are NOT in mainSet, so they'd
  // otherwise fall into the global fault lane below.
  const inLoopBody = new Set<string>();
  for (const body of loopBodiesEarly.values()) {
    for (const id of body) inLoopBody.add(id);
  }
  const bodyFaultPlaced = new Set<string>();
  for (const e of model.edges) {
    if (!e.isFault || e.isGoTo) continue;
    if (!inLoopBody.has(e.from)) continue;
    if (!inLoopBody.has(e.to)) continue;
    const sourceCx = cx.get(e.from);
    if (sourceCx === undefined) continue;
    // Anchor the fault target one slot right of its source; walk the subtree
    // over non-fault, non-GoTo edges and keep everything in that column so
    // the chain reads as hanging off the fault hop.
    const anchorCx = sourceCx + slot;
    const q: string[] = [e.to];
    while (q.length) {
      const id = q.shift()!;
      if (bodyFaultPlaced.has(id) || mainSet.has(id)) continue;
      bodyFaultPlaced.add(id);
      cx.set(id, anchorCx);
      maxMainCx = Math.max(maxMainCx, anchorCx);
      for (const oe of outgoing.get(id) ?? []) {
        if (oe.isFault) continue;
        if (oe.isGoTo) continue;
        q.push(oe.to);
      }
    }
  }

  // Fault columns:
  //  - IN-DECISION fault sources: insert a dedicated column IMMEDIATELY RIGHT
  //    of the source, shifting all main-tree nodes at or past that column
  //    further right by one slot. This mirrors Flow Builder's canonical
  //    layout — a Decision with N faulting branches lays out as
  //    (branch, fault, branch, fault, …), each pair adjacent.
  //  - OTHER fault sources: the far-right fault lane — each independent fault
  //    subtree gets its own column, ordered so the leftmost lane column
  //    belongs to the LOWER fault source.
  // A fault target that is ALSO the target of a fault-GoTo chip from any OTHER
  // main-set source is a shared error handler — placing it one slot right of a
  // single source (in-decision L-drop) collides with the other sources' chips
  // when they render on the same row. Force these into the far-right lane so
  // every source's chip extends rightward past a column that no card occupies.
  const sharedFaultGoToTargets = new Set<string>();
  for (const e of model.edges) {
    if (!e.isFault || !e.isGoTo) continue;
    if (!mainSet.has(e.from)) continue;
    sharedFaultGoToTargets.add(e.to);
  }
  const faultRoots: {
    rootId: string;
    sourceId: string;
    sourceRow: number;
    inDecision: boolean;
  }[] = [];
  for (const e of model.edges) {
    if (!e.isFault || e.isGoTo) continue;
    if (mainSet.has(e.to) || bodyFaultPlaced.has(e.to)) continue;
    if (faultRoots.some((r) => r.rootId === e.to)) continue;
    const sharedWithOtherSources =
      sharedFaultGoToTargets.has(e.to) &&
      model.edges.some(
        (oe) => oe !== e && oe.isFault && oe.isGoTo && oe.to === e.to && oe.from !== e.from
      );
    faultRoots.push({
      rootId: e.to,
      sourceId: e.from,
      sourceRow: layer.get(e.from) ?? 0,
      inDecision: inDecisionBranch.has(e.from) && mainSet.has(e.from) && !sharedWithOtherSources,
    });
  }
  const faultAssigned = new Set<string>();
  // Process in-decision fault sources one at a time (top-down, then left-to-
  // right by current source cx). Each insertion widens the layout by one slot
  // for the fault chain's column.
  const inDecisionRoots = faultRoots.filter((r) => r.inDecision);
  const processedSources = new Set<string>();
  while (processedSources.size < inDecisionRoots.length) {
    let next: (typeof inDecisionRoots)[0] | undefined;
    let bestRow = Infinity;
    let bestCx = Infinity;
    for (const s of inDecisionRoots) {
      if (processedSources.has(s.sourceId)) continue;
      const sCx = cx.get(s.sourceId) ?? 0;
      if (s.sourceRow < bestRow || (s.sourceRow === bestRow && sCx < bestCx)) {
        bestRow = s.sourceRow;
        bestCx = sCx;
        next = s;
      }
    }
    if (!next) break;
    processedSources.add(next.sourceId);
    const sourceCx = cx.get(next.sourceId) ?? 0;
    const targetCx = sourceCx + slot;
    // Shift every main-tree node whose column sits AT OR BEYOND the target
    // column right by one slot. Nodes in the source's column and to its left
    // stay put.
    for (const id of ids) {
      if (!mainSet.has(id)) continue;
      const c = cx.get(id);
      if (c === undefined) continue;
      if (c >= targetCx - 0.5) {
        cx.set(id, c + slot);
      }
    }
    // Any already-placed fault subtree at or beyond the target column also
    // shifts right so we don't stack fault columns on top of each other.
    for (const id of faultAssigned) {
      const c = cx.get(id);
      if (c === undefined) continue;
      if (c >= targetCx - 0.5) {
        cx.set(id, c + slot);
      }
    }
    for (const id of bodyFaultPlaced) {
      const c = cx.get(id);
      if (c === undefined) continue;
      if (c >= targetCx - 0.5) {
        cx.set(id, c + slot);
      }
    }
    // Walk the fault subtree over non-fault, non-GoTo edges and anchor every
    // node in it at targetCx.
    const subQ: string[] = [next.rootId];
    while (subQ.length) {
      const id = subQ.shift()!;
      if (faultAssigned.has(id) || mainSet.has(id) || bodyFaultPlaced.has(id)) continue;
      faultAssigned.add(id);
      cx.set(id, targetCx);
      for (const oe of outgoing.get(id) ?? []) {
        if (oe.isFault) continue;
        if (oe.isGoTo) continue;
        subQ.push(oe.to);
      }
    }
  }
  // Re-center main-tree fan-out parents bottom-up. Once inner columns shift
  // right, a Decision that previously sat above its two outcome branches
  // needs to slide to the mean of its (now-shifted) children so the fan-out
  // reads as symmetric rather than skewed left.
  {
    const layerDesc = ids
      .filter((id) => mainSet.has(id))
      .sort((a, b) => (layer.get(b) ?? 0) - (layer.get(a) ?? 0));
    for (const id of layerDesc) {
      const fanOut = treeChildren.get(id) ?? [];
      const pj = postJoinChild.get(id);
      if (fanOut.length === 0 && !pj) continue;
      let sum = 0;
      let count = 0;
      for (const c of fanOut) {
        const v = cx.get(c);
        if (v !== undefined) {
          sum += v;
          count++;
        }
      }
      if (count > 0) {
        cx.set(id, sum / count);
      } else if (pj) {
        const v = cx.get(pj);
        if (v !== undefined) cx.set(id, v);
      }
    }
    // Post-join children (merged Ends, decision-branch join points) must sit
    // under the MEAN of their actual main-set predecessors — not under the
    // branching ancestor's original column. Once the fan-out shifts push
    // branches outward, the branching ancestor slides right (above) and the
    // postJoinChild must slide too or the End reads as leaning under one
    // branch instead of centered under the whole fan.
    for (const [parent, pj] of postJoinChild) {
      const predXs: number[] = [];
      for (const e of incoming.get(pj) ?? []) {
        if (e.isFault || e.isGoTo || backEdges.has(e)) continue;
        if (!mainSet.has(e.from)) continue;
        const v = cx.get(e.from);
        if (v !== undefined) predXs.push(v);
      }
      if (predXs.length >= 2) {
        const mean = predXs.reduce((a, b) => a + b, 0) / predXs.length;
        cx.set(pj, mean);
      } else {
        // Single predecessor (e.g. loop After-Last) — sit under the parent.
        const v = cx.get(parent);
        if (v !== undefined) cx.set(pj, v);
      }
    }
  }
  // Recompute the main-set envelope after shifts + re-centering.
  minCx = Infinity;
  maxMainCx = -Infinity;
  for (const v of cx.values()) {
    minCx = Math.min(minCx, v);
    maxMainCx = Math.max(maxMainCx, v);
  }
  if (!Number.isFinite(minCx)) {
    minCx = 0;
    maxMainCx = 0;
  }
  // Non-decision fault sources: the classic far-right lane.
  const laneRoots = faultRoots
    .filter((r) => !r.inDecision)
    .sort((a, b) => b.sourceRow - a.sourceRow);
  let laneCx = maxMainCx + slot + FAULT_LANE_GAP;
  for (const { rootId } of laneRoots) {
    const q: string[] = [rootId];
    while (q.length) {
      const id = q.shift()!;
      if (faultAssigned.has(id) || mainSet.has(id) || bodyFaultPlaced.has(id)) continue;
      faultAssigned.add(id);
      cx.set(id, laneCx);
      for (const oe of outgoing.get(id) ?? []) {
        if (oe.isFault) continue;
        if (oe.isGoTo) continue;
        q.push(oe.to);
      }
    }
    laneCx += slot;
  }
  // Any remaining unplaced node (e.g., orphan disconnected from every root)
  // gets pushed to the rightmost lane so it still shows up somewhere.
  for (const n of model.nodes) {
    if (!mainSet.has(n.id) && !bodyFaultPlaced.has(n.id) && !faultAssigned.has(n.id)) {
      cx.set(n.id, laneCx);
    }
  }

  // 5. Y placement. Each row's top sits below the previous row's TALLEST card
  //    plus LAYER_GAP, so gaps between cards are uniform regardless of card height.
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
    if (hidden.has(n.id)) continue;
    const { w, h } = sizeFor(n);
    const center = PAD_LEFT + (cx.get(n.id) ?? 0) - minCx + NODE_W / 2;
    const rowTop = rowY.get(layer.get(n.id) ?? 0) ?? PAD_TOP;
    // Shorter nodes (End) center within the row band.
    const y = h < NODE_H ? rowTop + (NODE_H - h) / 2 : rowTop;
    const p: Placed = { node: n, x: center - w / 2, y, w, h, cx: center };
    placed.push(p);
    byId.set(n.id, p);
  }

  // Fault-align pass: shift each fault target (+ its subtree) so its vertical
  // center matches its source's — makes the horizontal "Fault" hop a straight
  // line regardless of differing card heights.
  for (const e of model.edges) {
    if (!e.isFault) {
      continue;
    }
    // GoTo fault edges render as a chip on the source; the target keeps its
    // structural placement, so we must NOT drag it up onto the source's row.
    if (e.isGoTo) {
      continue;
    }
    // In-decision fault sources deliberately place their target one row BELOW
    // the source (Flow Builder parity — the fault hop L-drops into the target's
    // top). Aligning the target to the source's row would undo that; skip.
    if (inDecisionBranch.has(e.from)) {
      continue;
    }
    const from = byId.get(e.from);
    const target = byId.get(e.to);
    if (!from || !target) {
      continue;
    }
    const delta = from.y + from.h / 2 - (target.y + target.h / 2);
    if (Math.abs(delta) < 0.5) {
      continue;
    }
    const subtree = gatherFaultSubtree(e.to, outgoing);
    for (const id of subtree) {
      const p = byId.get(id);
      if (p) {
        p.y += delta;
      }
    }
  }

  let maxRight = 0;
  let maxBottom = 0;
  for (const p of placed) {
    maxRight = Math.max(maxRight, p.cx + NODE_W / 2);
    maxBottom = Math.max(maxBottom, p.y + p.h);
  }
  // Precompute the fault-GoTo edges once — they get reused for both global
  // canvas bounds and per-loop bracket widening below, and finding them by
  // scanning `model.edges` inside every loop body would be quadratic.
  const faultGoToEdges: FlowEdgeView[] = [];
  for (const e of model.edges) {
    if (e.isFault && e.isGoTo) {
      faultGoToEdges.push(e);
    }
  }
  // Reserve room for collapsed-fault stubs. Their badge hangs off the source's
  // right edge with no target box, so it isn't covered by the node bounds above.
  for (const e of model.edges) {
    if (!e.isFaultStub) {
      continue;
    }
    const from = byId.get(e.from);
    if (!from) {
      continue;
    }
    maxRight = Math.max(maxRight, from.x + from.w + FAULT_STUB_LEN + FAULT_BADGE_W);
  }
  // Fault-GoTo chips (dashed stub → "Fault" badge → dashed stub → `→ Target`
  // chip) hang off the source's right edge outside the node bounds. This can
  // happen outside a loop too — the chip must still fit inside the canvas or
  // initial fit-to-view / overflow will clip it.
  for (const e of faultGoToEdges) {
    const from = byId.get(e.from);
    if (!from) {
      continue;
    }
    const target = byId.get(e.to);
    const label = target?.node.label ?? '';
    maxRight = Math.max(
      maxRight,
      from.x + from.w + FAULT_STUB_LEN + FAULT_BADGE_W + FAULT_STUB_LEN + goToChipWidth(label)
    );
  }

  // Spine axis for viewport centering: the trunk the flow hangs off. Use root
  // centers (averaged if multiple), falling back to main-spine centers, then
  // the content midpoint.
  const rootCenters = roots
    .map((id) => byId.get(id)?.cx)
    .filter((v): v is number => v !== undefined);
  let spineCenterX: number;
  if (rootCenters.length) {
    spineCenterX = rootCenters.reduce((a, b) => a + b, 0) / rootCenters.length;
  } else {
    const mainCenters = placed.filter((p) => mainSet.has(p.node.id)).map((p) => p.cx);
    spineCenterX = mainCenters.length
      ? mainCenters.reduce((a, b) => a + b, 0) / mainCenters.length
      : (maxRight + PAD_RIGHT) / 2;
  }

  // Loop brackets: closed rounded rectangle with a NOTCH in the top rail
  // where the loop card sits. The top rail crosses at the loop card's
  // vertical center, so the loop card visually caps the loop. "For Each"
  // chip rides the interior spine below the loop card. "After Last" chip
  // rides the top rail, to the right of the loop card.
  const loopBodies = computeLoopBodies(model, outgoing);
  const loops: PlacedLoop[] = [];
  const suppressedEdges = new Set<string>();
  for (const [loopId, body] of loopBodies) {
    const loopCard = byId.get(loopId);
    if (!loopCard) continue;
    let minX = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const id of body) {
      const p = byId.get(id);
      if (!p) continue;
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x + p.w);
      maxY = Math.max(maxY, p.y + p.h);
    }
    if (!Number.isFinite(minX)) continue;
    minX = Math.min(minX, loopCard.x);
    maxX = Math.max(maxX, loopCard.x + loopCard.w);
    // Collapsed fault stubs (dashed hop + "Fault" badge) hang off a body
    // node's right edge with no target box, so their footprint isn't in the
    // node bounds above. Widen the bracket to include them so the chip stays
    // inside the loop.
    for (const e of model.edges) {
      if (!e.isFaultStub) continue;
      if (!body.has(e.from)) continue;
      const src = byId.get(e.from);
      if (!src) continue;
      maxX = Math.max(maxX, src.x + src.w + FAULT_STUB_LEN + FAULT_BADGE_W);
    }
    // Fault-GoTo edges (fault + isGoTo) render as a dashed stub → "Fault"
    // badge → dashed stub → "→ Target" chip hanging off the body member's
    // right edge. Same reasoning as isFaultStub: the geometry lives outside
    // the node bounds, so widen the bracket to enclose the chip. Uses the
    // shared `goToChipWidth` helper so the reserved space matches the actual
    // chip render, and the precomputed `faultGoToEdges` / `byId` map so this
    // stays O(body-fault-goto) rather than scanning every edge and every node
    // for every loop.
    for (const e of faultGoToEdges) {
      if (!body.has(e.from)) continue;
      const src = byId.get(e.from);
      if (!src) continue;
      const target = byId.get(e.to);
      const label = target?.node.label ?? '';
      maxX = Math.max(
        maxX,
        src.x + src.w + FAULT_STUB_LEN + FAULT_BADGE_W + FAULT_STUB_LEN + goToChipWidth(label)
      );
    }
    const bx = minX - LOOP_PAD_X;
    // Bracket sits entirely BELOW the loop card. Top rail passes above the
    // body's first row with breathing room (LOOP_PAD_TOP), so the loop card
    // hangs above the bracket connected by a short spine into "For Each".
    const by = loopCard.y + loopCard.h + LOOP_PAD_TOP;
    const bw = maxX - minX + LOOP_PAD_X * 2;
    const bh = maxY - by + LOOP_PAD_BOTTOM;
    const loopOuts = outgoing.get(loopId) ?? [];
    const afterLastEdge = loopOuts.find((e) => e.isDefault && !e.isFault && !e.isGoTo);
    const afterLastTarget = afterLastEdge?.to;
    const afterLastPlaced = afterLastTarget ? byId.get(afterLastTarget) : undefined;
    const afterLastIsInBody = afterLastTarget ? body.has(afterLastTarget) : false;
    // Chip anchors on the After-Last rail:
    // - "For Each" rides the interior spine directly below the loop card,
    //   labeling the flow into the body.
    // - "After Last" rides the outer vertical rail on WHICHEVER side of the
    //   loop faces its target. If the target column sits at/right of the
    //   loop center, the chip goes on the right rail; otherwise on the left
    //   rail. This matches the After-Last connector's exit side (canvas
    //   picks the same side), so the chip always sits on its own rail.
    const forEachChipX = loopCard.cx;
    const forEachChipY = by;
    // "After Last" chip always sits on the loop's outer-RIGHT rail. The rail
    // itself always exits the loop's right side; when the target sits to
    // the left of the rail, the connector's lower leg hooks back inward.
    const afterLastChipX = bx + bw;
    const afterLastChipY = by + 30;
    loops.push({
      loopId,
      bodyIds: body,
      x: bx,
      y: by,
      w: bw,
      h: bh,
      forEachChip: { x: forEachChipX, y: forEachChipY },
      afterLastChip: { x: afterLastChipX, y: afterLastChipY },
      afterLastTargetId:
        afterLastPlaced && !afterLastIsInBody && afterLastTarget !== loopId
          ? afterLastTarget
          : undefined,
    });
    maxRight = Math.max(maxRight, bx + bw);
    maxBottom = Math.max(maxBottom, by + bh);

    // Suppress the individual body→loop back-edge — the bracket's return path
    // stands in for it. The loop→For Each edge is also suppressed: the body's
    // top card sits directly under the loop card, and the bracket's interior
    // spine visually implies the flow into the body. Drawing an explicit arrow
    // duplicates that.
    for (const e of model.edges) {
      if (e.to !== loopId) continue;
      if (!body.has(e.from)) continue;
      suppressedEdges.add(`${e.from}->${e.to}`);
    }
    // Suppress both loop outcomes — the Canvas renderer draws custom rails
    // for each, so the chip pill visibly interrupts the connector:
    // - loop→For Each: vertical spine from loop card down into the body's
    //   top card, with a gap around the "For Each" chip.
    // - loop→After Last: outer-right rail from loop card, down past the
    //   body, hooking into the target's spine column, with a gap around
    //   the "After Last" chip.
    for (const e of loopOuts) {
      if (e.isFault) continue;
      if (e.isGoTo) continue;
      suppressedEdges.add(`${e.from}->${e.to}`);
    }
  }

  // NOTE: GoTo edges are NOT added to `suppressedEdges` because they may share
  // a (from, to) key with a real structural edge (a decision outcome and a
  // GoTo could both target the same downstream node). The renderer checks
  // `edge.isGoTo` directly and skips drawing the line + label for those edges,
  // rendering an inline "→ Target" chip in place of the connector instead.

  return {
    width: maxRight + PAD_RIGHT,
    height: maxBottom + PAD_BOTTOM,
    placed,
    byId,
    groups: placeGroups(model, byId),
    loops,
    suppressedEdges,
    spineCenterX,
  };
}
