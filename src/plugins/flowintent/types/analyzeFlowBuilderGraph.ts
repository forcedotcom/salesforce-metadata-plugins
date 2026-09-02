/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { EdgeKind, IntentFlow, IntentFlowEdge, IntentFlowNode } from './IntentFlow.js';
import { analyzeIntentFlowGraph } from './analyzeIntentFlowGraph.js';

export type FlowBuilderPathRole =
  | 'next'
  | 'start-path'
  | 'decision-outcome'
  | 'loop-for-each'
  | 'loop-after-last'
  | 'fault'
  | 'go-to'
  | 'loop-back';

export interface IndexedIntentFlowEdge extends IntentFlowEdge {
  index: number;
  kind: EdgeKind;
}

export interface FlowBuilderGraphModel {
  nodesById: Map<string, IntentFlowNode>;
  outgoingByNode: Map<string, IndexedIntentFlowEdge[]>;
  incomingByNode: Map<string, IndexedIntentFlowEdge[]>;
  topologicalOrder: string[];
  mergeByBranchingNode: Map<string, string>;
  mergeOwnerByNode: Map<string, string>;
  roleByEdgeIndex: Map<number, FlowBuilderPathRole>;
  /**
   * Edges that terminate one outcome at an enclosing Decision/Start merge.
   * Kept separate from the primary path role because a Loop After Last edge
   * can also be the tail of its enclosing Decision outcome.
   */
  mergeTailEdgeIndexes: Set<number>;
  /** Execution context used internally to recover nested loop and fault regions. */
  contextByNode: Map<string, string>;
  /** Connectors that leave their source's structural execution context. */
  crossContextEdgeIndexes: Set<number>;
  /**
   * Edges painted as part of a fault path, including GoTo connectors that
   * leave the fault's structural context.
   */
  faultPathEdgeIndexes: Set<number>;
}

function reachableNodes(
  start: string,
  adjacency: ReadonlyMap<string, readonly string[]>
): Map<string, number> {
  const distance = new Map([[start, 0]]);
  const queue = [start];
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const current = queue[cursor];
    for (const next of adjacency.get(current) ?? []) {
      if (!distance.has(next)) {
        distance.set(next, (distance.get(current) ?? 0) + 1);
        queue.push(next);
      }
    }
  }
  return distance;
}

/** Find the first common continuation of a branching node's paths. */
function findBranchMerge(
  outcomes: readonly IndexedIntentFlowEdge[],
  adjacency: ReadonlyMap<string, readonly string[]>,
  topologicalIndex: ReadonlyMap<string, number>
): string | undefined {
  if (outcomes.length < 2) {
    return undefined;
  }
  const distances = outcomes.map((edge) => reachableNodes(edge.to, adjacency));
  const candidates = [...distances[0].keys()].filter((id) =>
    distances.every((distance) => distance.has(id))
  );
  const summaries = candidates.map((id) => {
    let maxDistance = 0;
    let totalDistance = 0;
    for (const distance of distances) {
      const value = distance.get(id) as number;
      maxDistance = Math.max(maxDistance, value);
      totalDistance += value;
    }
    return {
      id,
      maxDistance,
      totalDistance,
      topologicalIndex: topologicalIndex.get(id) ?? 0,
    };
  });
  summaries.sort(
    (a, b) =>
      a.maxDistance - b.maxDistance ||
      a.totalDistance - b.totalDistance ||
      a.topologicalIndex - b.topologicalIndex
  );
  return summaries[0]?.id;
}

/**
 * Translate flat IntentFlow edges into the path roles used by Flow Builder's
 * structural renderer. This internal model does not alter the payload shape.
 */
export function analyzeFlowBuilderGraph(flow: IntentFlow): FlowBuilderGraphModel {
  const nodesById = new Map(flow.nodes.map((node) => [node.id, node]));
  const outgoingByNode = new Map(
    flow.nodes.map((node) => [node.id, [] as IndexedIntentFlowEdge[]])
  );
  const incomingByNode = new Map(
    flow.nodes.map((node) => [node.id, [] as IndexedIntentFlowEdge[]])
  );
  const indexedEdges = flow.edges.map((edge, index) => ({
    ...edge,
    index,
    kind: edge.kind ?? 'sequence',
  }));
  for (const edge of indexedEdges) {
    outgoingByNode.get(edge.from)?.push(edge);
    incomingByNode.get(edge.to)?.push(edge);
  }

  const graph = analyzeIntentFlowGraph(
    flow.nodes.map((node) => node.id),
    indexedEdges
  );
  const topologicalIndex = new Map(graph.topologicalOrder.map((id, index) => [id, index]));
  const loopReturnSourcesByNode = new Map<string, string[]>();
  for (const node of flow.nodes.filter((candidate) => candidate.type === 'loop')) {
    loopReturnSourcesByNode.set(
      node.id,
      (incomingByNode.get(node.id) ?? [])
        .filter((edge) => edge.kind === 'loop-back')
        .map((edge) => edge.from)
    );
  }
  const isLoopBodyEdge = (edge: IndexedIntentFlowEdge): boolean =>
    (loopReturnSourcesByNode.get(edge.from) ?? []).some(
      (returnSource) =>
        returnSource === edge.to ||
        reachableNodes(edge.to, graph.nonLoopAdjacency).has(returnSource)
    );

  // Flow Builder gives loop bodies and fault paths their own execution
  // contexts. A path that crosses one of those boundaries remains valid, but
  // it is represented as a GoTo rather than a structural branch or merge.
  const contextByNode = new Map<string, string>();
  const crossContextEdgeIndexes = new Set<number>();
  const contextEdges = (nodeId: string): IndexedIntentFlowEdge[] =>
    [...(outgoingByNode.get(nodeId) ?? [])]
      .filter((edge) => edge.kind !== 'loop-back')
      .sort((a, b) => Number(a.kind === 'fault') - Number(b.kind === 'fault') || a.index - b.index);
  type ContextFrame = {
    nodeId: string;
    context: string;
    outgoing: IndexedIntentFlowEdge[];
    nextEdgeIndex: number;
  };
  const visitContext = (nodeId: string, context: string): void => {
    if (contextByNode.has(nodeId)) {
      return;
    }
    contextByNode.set(nodeId, context);
    const stack: ContextFrame[] = [
      { nodeId, context, outgoing: contextEdges(nodeId), nextEdgeIndex: 0 },
    ];
    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      const edge = frame.outgoing[frame.nextEdgeIndex];
      if (!edge) {
        stack.pop();
        continue;
      }
      frame.nextEdgeIndex += 1;
      const source = nodesById.get(frame.nodeId);
      const nextContext =
        edge.kind === 'fault'
          ? `${frame.context}|fault:${edge.from}:${edge.index}`
          : source?.type === 'loop' && isLoopBodyEdge(edge)
            ? `${frame.context}|loop:${edge.from}`
            : frame.context;
      const targetContext = contextByNode.get(edge.to);
      if (targetContext === undefined) {
        contextByNode.set(edge.to, nextContext);
        stack.push({
          nodeId: edge.to,
          context: nextContext,
          outgoing: contextEdges(edge.to),
          nextEdgeIndex: 0,
        });
      } else if (targetContext !== nextContext) {
        crossContextEdgeIndexes.add(edge.index);
      }
    }
  };
  const start = flow.nodes.find((node) => node.type === 'start');
  if (start) {
    visitContext(start.id, 'root');
  }

  const mergeGraph = analyzeIntentFlowGraph(
    flow.nodes.map((node) => node.id),
    indexedEdges.filter((edge) => !crossContextEdgeIndexes.has(edge.index))
  );
  const mergeByBranchingNode = new Map<string, string>();
  const mergeOwnerByNode = new Map<string, string>();
  for (const node of flow.nodes) {
    if (node.type !== 'decision' && node.type !== 'start') {
      continue;
    }
    const outcomes = (outgoingByNode.get(node.id) ?? []).filter(
      (edge) => node.type === 'decision' || edge.kind !== 'fault'
    );
    const merge = findBranchMerge(outcomes, mergeGraph.nonLoopAdjacency, topologicalIndex);
    if (merge) {
      mergeByBranchingNode.set(node.id, merge);
      const currentOwner = mergeOwnerByNode.get(merge);
      if (
        currentOwner === undefined ||
        (topologicalIndex.get(node.id) ?? Number.POSITIVE_INFINITY) <
          (topologicalIndex.get(currentOwner) ?? Number.POSITIVE_INFINITY)
      ) {
        mergeOwnerByNode.set(merge, node.id);
      }
    }
  }
  for (const [branchingNodeId, mergeId] of mergeByBranchingNode) {
    if (mergeOwnerByNode.get(mergeId) !== branchingNodeId) {
      mergeByBranchingNode.delete(branchingNodeId);
    }
  }

  const roleByEdgeIndex = new Map<number, FlowBuilderPathRole>();
  for (const edge of indexedEdges) {
    const source = nodesById.get(edge.from);
    if (edge.kind === 'loop-back') {
      roleByEdgeIndex.set(edge.index, 'loop-back');
    } else if (edge.kind === 'fault') {
      roleByEdgeIndex.set(edge.index, 'fault');
    } else if (source?.type === 'start') {
      roleByEdgeIndex.set(edge.index, 'start-path');
    } else if (source?.type === 'decision' && edge.kind === 'branch') {
      roleByEdgeIndex.set(edge.index, 'decision-outcome');
    } else if (source?.type === 'loop') {
      roleByEdgeIndex.set(edge.index, isLoopBodyEdge(edge) ? 'loop-for-each' : 'loop-after-last');
    } else {
      roleByEdgeIndex.set(edge.index, 'next');
    }
  }

  const mergeTailEdgeIndexes = new Set<number>();
  for (const [mergeId, branchingNodeId] of mergeOwnerByNode) {
    const branchingNode = nodesById.get(branchingNodeId);
    const outcomes = (outgoingByNode.get(branchingNodeId) ?? []).filter(
      (edge) => branchingNode?.type === 'start' || edge.kind === 'branch'
    );
    const outcomeReachability = outcomes.map((edge) =>
      reachableNodes(edge.to, mergeGraph.nonLoopAdjacency)
    );
    for (const edge of incomingByNode.get(mergeId) ?? []) {
      if (
        edge.kind !== 'loop-back' &&
        !crossContextEdgeIndexes.has(edge.index) &&
        outcomeReachability.some((reachable) => reachable.has(edge.from))
      ) {
        mergeTailEdgeIndexes.add(edge.index);
      }
    }
  }

  for (const edgeIndex of crossContextEdgeIndexes) {
    roleByEdgeIndex.set(edgeIndex, 'go-to');
  }

  const isFaultContext = (context: string | undefined): boolean =>
    context?.includes('|fault:') ?? false;
  const faultPathEdgeIndexes = new Set<number>();
  for (const edge of indexedEdges) {
    // Flow Builder styles a connector according to the execution scope that
    // emits it. A GoTo leaving a fault subtree therefore remains a fault
    // connector even when its target is structurally owned by another scope.
    if (edge.kind === 'fault' || isFaultContext(contextByNode.get(edge.from))) {
      faultPathEdgeIndexes.add(edge.index);
    }
  }

  // A Flow Builder node has one structural predecessor. Additional incoming
  // paths that are not a decision merge become GoTo connectors.
  for (const [, incoming] of incomingByNode) {
    const forward = incoming.filter((edge) => edge.kind !== 'loop-back');
    if (forward.length < 2 || forward.some((edge) => mergeTailEdgeIndexes.has(edge.index))) {
      continue;
    }
    const structuralCandidates = forward.filter(
      (edge) => roleByEdgeIndex.get(edge.index) !== 'go-to'
    );
    const structural = [...(structuralCandidates.length > 0 ? structuralCandidates : forward)].sort(
      (a, b) =>
        (topologicalIndex.get(a.from) ?? 0) - (topologicalIndex.get(b.from) ?? 0) ||
        a.index - b.index
    )[0];
    for (const edge of forward) {
      if (edge.index !== structural.index) {
        roleByEdgeIndex.set(edge.index, 'go-to');
      }
    }
  }

  return {
    nodesById,
    outgoingByNode,
    incomingByNode,
    topologicalOrder: graph.topologicalOrder,
    mergeByBranchingNode,
    mergeOwnerByNode,
    roleByEdgeIndex,
    mergeTailEdgeIndexes,
    contextByNode,
    crossContextEdgeIndexes,
    faultPathEdgeIndexes,
  };
}
