/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { EdgeKind } from './IntentFlow.js';

export interface IntentFlowGraphEdge {
  from: string;
  to: string;
  kind?: EdgeKind;
}

export interface IntentFlowGraphAnalysis {
  nonLoopAdjacency: Map<string, string[]>;
  indegree: Map<string, number>;
  topologicalOrder: string[];
  depthByNode: Map<string, number>;
  hasNonLoopCycle: boolean;
}

/**
 * Analyze the forward graph. Explicit loop-back edges never establish rank,
 * reachability, or acyclicity; they are validated against this result later.
 */
export function analyzeIntentFlowGraph(
  nodeIds: readonly string[],
  edges: readonly IntentFlowGraphEdge[]
): IntentFlowGraphAnalysis {
  const nodeOrder = new Map(nodeIds.map((id, index) => [id, index]));
  const adjacencySets = new Map<string, Set<string>>();
  const indegree = new Map<string, number>();
  for (const id of nodeIds) {
    adjacencySets.set(id, new Set());
    indegree.set(id, 0);
  }
  for (const edge of edges) {
    if (
      edge.kind === 'loop-back' ||
      !adjacencySets.has(edge.from) ||
      !adjacencySets.has(edge.to) ||
      adjacencySets.get(edge.from)!.has(edge.to)
    ) {
      continue;
    }
    adjacencySets.get(edge.from)!.add(edge.to);
    indegree.set(edge.to, indegree.get(edge.to)! + 1);
  }
  const nonLoopAdjacency = new Map<string, string[]>();
  for (const id of nodeIds) {
    nonLoopAdjacency.set(
      id,
      [...(adjacencySets.get(id) ?? [])].sort(
        (a, b) => (nodeOrder.get(a) ?? 0) - (nodeOrder.get(b) ?? 0)
      )
    );
  }

  const remainingIndegree = new Map(indegree);
  const depthByNode = new Map<string, number>();
  const queue: string[] = [];
  for (const id of nodeIds) {
    if ((remainingIndegree.get(id) ?? 0) === 0) {
      depthByNode.set(id, 0);
      queue.push(id);
    }
  }
  const topologicalOrder: string[] = [];
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const id = queue[cursor];
    topologicalOrder.push(id);
    const sourceDepth = depthByNode.get(id) ?? 0;
    for (const target of nonLoopAdjacency.get(id) ?? []) {
      depthByNode.set(target, Math.max(depthByNode.get(target) ?? 0, sourceDepth + 1));
      const nextIndegree = (remainingIndegree.get(target) ?? 0) - 1;
      remainingIndegree.set(target, nextIndegree);
      if (nextIndegree === 0) {
        queue.push(target);
      }
    }
  }

  return {
    nonLoopAdjacency,
    indegree,
    topologicalOrder,
    depthByNode,
    hasNonLoopCycle: topologicalOrder.length !== nodeIds.length,
  };
}

/** True only when at least one directed forward edge connects `from` to `to`. */
export function hasDirectedPath(
  adjacency: ReadonlyMap<string, readonly string[]>,
  from: string,
  to: string
): boolean {
  const seen = new Set([from]);
  const queue = [...(adjacency.get(from) ?? [])];
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const current = queue[cursor];
    if (current === to) {
      return true;
    }
    if (seen.has(current)) {
      continue;
    }
    seen.add(current);
    queue.push(...(adjacency.get(current) ?? []));
  }
  return false;
}
