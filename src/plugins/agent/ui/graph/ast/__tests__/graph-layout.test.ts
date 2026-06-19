/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { applyOverviewLayout } from '../graph-layout';
import type { GraphNode, GraphEdge } from '../ast-to-graph';

function node(
  id: string,
  nodeType: GraphNode['data']['nodeType'],
  extra: Partial<GraphNode['data']> = {}
): GraphNode {
  return {
    id,
    type: nodeType,
    position: { x: 0, y: 0 },
    data: { nodeType, label: id, ...extra },
  };
}

describe('applyOverviewLayout', () => {
  it('returns the input unchanged for an empty graph', () => {
    const result = applyOverviewLayout([], []);
    expect(result.nodes).toEqual([]);
    expect(result.edges).toEqual([]);
  });

  it('assigns finite numeric positions to every node type', () => {
    const nodes = [
      node('meta', 'meta', { description: 'A short description' }),
      node('start', 'start-agent'),
      node('sub', 'subagent'),
    ];
    const edges: GraphEdge[] = [
      { id: 'e1', source: 'meta', target: 'start' },
      { id: 'e2', source: 'start', target: 'sub' },
    ];

    const result = applyOverviewLayout(nodes, edges);

    expect(result.nodes).toHaveLength(3);
    for (const n of result.nodes) {
      expect(Number.isFinite(n.position.x)).toBe(true);
      expect(Number.isFinite(n.position.y)).toBe(true);
    }
  });

  it('lays out top-to-bottom: meta is above start, start is above subagent', () => {
    const nodes = [node('meta', 'meta'), node('start', 'start-agent'), node('sub', 'subagent')];
    const edges: GraphEdge[] = [
      { id: 'e1', source: 'meta', target: 'start' },
      { id: 'e2', source: 'start', target: 'sub' },
    ];

    const { nodes: laid } = applyOverviewLayout(nodes, edges);
    const y = (id: string) => laid.find((n) => n.id === id)!.position.y;
    expect(y('meta')).toBeLessThan(y('start'));
    expect(y('start')).toBeLessThan(y('sub'));
  });

  it('reserves more vertical space for a meta node with a long, multi-line description', () => {
    const short = applyOverviewLayout(
      [node('meta', 'meta'), node('sub', 'subagent')],
      [{ id: 'e', source: 'meta', target: 'sub' }]
    );
    const longDesc = 'line one\n' + 'x'.repeat(200);
    const tall = applyOverviewLayout(
      [node('meta', 'meta', { description: longDesc }), node('sub', 'subagent')],
      [{ id: 'e', source: 'meta', target: 'sub' }]
    );

    const gap = (r: { nodes: GraphNode[] }) =>
      r.nodes.find((n) => n.id === 'sub')!.position.y -
      r.nodes.find((n) => n.id === 'meta')!.position.y;

    // A taller meta box pushes the next rank further down.
    expect(gap(tall)).toBeGreaterThan(gap(short));
  });

  it('ignores edges that reference unknown nodes', () => {
    const nodes = [node('meta', 'meta')];
    const edges: GraphEdge[] = [{ id: 'dangling', source: 'meta', target: 'ghost' }];

    const result = applyOverviewLayout(nodes, edges);
    expect(result.nodes).toHaveLength(1);
    expect(Number.isFinite(result.nodes[0].position.x)).toBe(true);
    // Edges are passed through untouched.
    expect(result.edges).toEqual(edges);
  });

  it('preserves node data and passes edges through unchanged', () => {
    const nodes = [node('meta', 'meta', { description: 'keep me' })];
    const edges: GraphEdge[] = [];

    const result = applyOverviewLayout(nodes, edges);
    expect(result.nodes[0].data.description).toBe('keep me');
    expect(result.nodes[0].data.nodeType).toBe('meta');
    expect(result.edges).toBe(edges);
  });

  it('switches to a grid layout when many subagents fan out from start', () => {
    const subIds = Array.from({ length: 20 }, (_, i) => `sub${i}`);
    const nodes = [
      node('meta', 'meta'),
      node('start', 'start-agent'),
      ...subIds.map((id) => node(id, 'subagent')),
    ];
    const edges: GraphEdge[] = [
      { id: 'e0', source: 'meta', target: 'start' },
      ...subIds.map((id) => ({ id: `e-${id}`, source: 'start', target: id })),
    ];

    const { nodes: laid, edges: laidEdges } = applyOverviewLayout(nodes, edges);
    const ys = subIds.map((id) => laid.find((n) => n.id === id)!.position.y);
    const distinctRows = new Set(ys);
    // Subagents are spread across multiple rows instead of one giant rank.
    expect(distinctRows.size).toBeGreaterThan(1);

    // Direct start→subagent edges are dropped — fan-out goes through junctions.
    expect(laidEdges.some((e) => e.source === 'start' && subIds.includes(String(e.target)))).toBe(
      false
    );

    // One junction node per row sits on the centerline.
    const junctions = laid.filter((n) => n.data.nodeType === 'junction');
    expect(junctions.length).toBe(Math.ceil(subIds.length / 6));
    const trunkXs = new Set(junctions.map((j) => Math.round(j.position.x)));
    expect(trunkXs.size).toBe(1);

    // Trunk edges (straight) are start→j0 plus j[i]→j[i+1].
    const trunkEdges = laidEdges.filter(
      (e) =>
        e.type === 'straight' &&
        (e.source === 'start' || String(e.source).startsWith('__junction-'))
    );
    expect(trunkEdges.length).toBe(junctions.length);

    // Branches go junction → subagent, one per subagent, rendered as the
    // custom 'rail' edge type (curved trunk-to-rail fillet).
    const branchEdges = laidEdges.filter(
      (e) =>
        e.type === 'rail' &&
        String(e.source).startsWith('__junction-') &&
        subIds.includes(String(e.target))
    );
    expect(branchEdges.length).toBe(subIds.length);

    // The meta → start edge keeps its original (default) type.
    const metaEdge = laidEdges.find((e) => e.source === 'meta');
    expect(metaEdge?.type).toBeUndefined();
  });

  it('fans multiple subagents out under a single start node', () => {
    const nodes = [
      node('meta', 'meta'),
      node('start', 'start-agent'),
      node('a', 'subagent'),
      node('b', 'subagent'),
      node('c', 'subagent'),
    ];
    const edges: GraphEdge[] = [
      { id: 'e0', source: 'meta', target: 'start' },
      { id: 'e1', source: 'start', target: 'a' },
      { id: 'e2', source: 'start', target: 'b' },
      { id: 'e3', source: 'start', target: 'c' },
    ];

    const { nodes: laid } = applyOverviewLayout(nodes, edges);
    const subY = ['a', 'b', 'c'].map((id) => laid.find((n) => n.id === id)!.position.y);
    // All three subagents land on the same rank (same y).
    expect(new Set(subY).size).toBe(1);
  });
});
