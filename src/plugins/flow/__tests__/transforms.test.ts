/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  applyCollapse,
  applyGroupCollapse,
  branchMergePoint,
  buildOutgoingIndex,
  collectCollapseSources,
  rootIds,
} from '../ui/components/FlowVisualization/transforms';
import type { FlowEdgeView, FlowModelView, FlowNodeKind, FlowNodeView } from '../types/FlowData';

function n(id: string, kind: FlowNodeKind = 'assignment'): FlowNodeView {
  return {
    id,
    kind,
    label: id,
    typeLabel: kind,
    metaTypeLabel: kind,
    details: [],
    autoLabel: false,
  };
}

function model(
  nodes: FlowNodeView[],
  edges: FlowEdgeView[],
  groups: FlowModelView['groups'] = []
): FlowModelView {
  return {
    flowName: 't',
    label: 't',
    start: { filters: [] },
    nodes,
    edges,
    variables: [],
    formulas: [],
    constants: [],
    choices: [],
    textTemplates: [],
    stages: [],
    resources: [],
    groups,
    hasDesignerCoordinates: false,
    sourcePath: '',
    metadata: {
      nodeCount: nodes.length,
      edgeCount: edges.length,
      decisionCount: 0,
    },
  };
}

describe('buildOutgoingIndex', () => {
  it('groups edges by source id', () => {
    const idx = buildOutgoingIndex([
      { from: 'A', to: 'B' },
      { from: 'A', to: 'C' },
      { from: 'B', to: 'D' },
    ]);
    expect(idx.get('A')?.map((e) => e.to)).toEqual(['B', 'C']);
    expect(idx.get('B')?.map((e) => e.to)).toEqual(['D']);
    expect(idx.get('D')).toBeUndefined();
  });
});

describe('rootIds', () => {
  it('returns Start nodes when present', () => {
    const m = model([n('S', 'start'), n('A')], [{ from: 'S', to: 'A' }]);
    expect(rootIds(m)).toEqual(['S']);
  });

  it('falls back to nodes with no incoming edge', () => {
    const m = model(
      [n('A'), n('B'), n('C')],
      [
        { from: 'A', to: 'B' },
        { from: 'A', to: 'C' },
      ]
    );
    expect(rootIds(m)).toEqual(['A']);
  });
});

describe('branchMergePoint', () => {
  it('finds the earliest common post-dominator', () => {
    // D -> A, D -> B, A -> M, B -> M
    const m = model(
      [n('D', 'decision'), n('A'), n('B'), n('M')],
      [
        { from: 'D', to: 'A' },
        { from: 'D', to: 'B' },
        { from: 'A', to: 'M' },
        { from: 'B', to: 'M' },
      ]
    );
    expect(branchMergePoint(m, 'D')).toBe('M');
  });

  it('returns undefined when branches diverge into their own Ends', () => {
    const m = model(
      [n('D', 'decision'), n('A'), n('B'), n('E1', 'end'), n('E2', 'end')],
      [
        { from: 'D', to: 'A' },
        { from: 'D', to: 'B' },
        { from: 'A', to: 'E1' },
        { from: 'B', to: 'E2' },
      ]
    );
    expect(branchMergePoint(m, 'D')).toBeUndefined();
  });

  it('returns undefined for a node with <2 non-fault outgoing branches', () => {
    const m = model([n('A'), n('B')], [{ from: 'A', to: 'B' }]);
    expect(branchMergePoint(m, 'A')).toBeUndefined();
  });

  it('ignores fault edges when counting branches', () => {
    const m = model(
      [n('A'), n('B'), n('F')],
      [
        { from: 'A', to: 'B' },
        { from: 'A', to: 'F', isFault: true },
      ]
    );
    // Only 1 non-fault branch → no merge point.
    expect(branchMergePoint(m, 'A')).toBeUndefined();
  });
});

describe('applyCollapse — branch collapse', () => {
  it('reroutes a collapsed decision to its merge point and hides interior nodes', () => {
    const m = model(
      [n('S', 'start'), n('D', 'decision'), n('A'), n('B'), n('M')],
      [
        { from: 'S', to: 'D' },
        { from: 'D', to: 'A' },
        { from: 'D', to: 'B' },
        { from: 'A', to: 'M' },
        { from: 'B', to: 'M' },
      ]
    );
    const out = applyCollapse(m, new Set(['D']), new Set());
    const ids = out.nodes.map((n) => n.id).sort();
    expect(ids).toEqual(['D', 'M', 'S']);
    // Synthetic edge D -> M added.
    expect(out.edges.some((e) => e.from === 'D' && e.to === 'M')).toBe(true);
    // Original branch edges gone.
    expect(out.edges.some((e) => e.to === 'A' || e.to === 'B')).toBe(false);
  });

  it('leaves non-reconverging branches untouched (no synthetic merge to hoist to)', () => {
    const m = model(
      [n('S', 'start'), n('D', 'decision'), n('A', 'end'), n('B', 'end')],
      [
        { from: 'S', to: 'D' },
        { from: 'D', to: 'A' },
        { from: 'D', to: 'B' },
      ]
    );
    const out = applyCollapse(m, new Set(['D']), new Set());
    // D and its branches remain visible — the collapse has nowhere to route to.
    expect(out.nodes.map((x) => x.id).sort()).toEqual(['A', 'B', 'D', 'S']);
    // No synthetic edge was added.
    const dOut = out.edges.filter((e) => e.from === 'D');
    expect(dOut.map((e) => e.to).sort()).toEqual(['A', 'B']);
  });

  it('skips unknown branch ids', () => {
    const m = model([n('A')], []);
    const out = applyCollapse(m, new Set(['ghost']), new Set());
    expect(out.nodes.length).toBe(1);
  });
});

describe('applyGroupCollapse', () => {
  it('is a no-op when no groups collapsed', () => {
    const m = model([n('A')], [], []);
    expect(applyGroupCollapse(m, new Set())).toBe(m);
  });

  it('replaces members with a summary node and reroutes crossing edges', () => {
    const m = model(
      [n('S', 'start'), n('A'), n('B'), n('T')],
      [
        { from: 'S', to: 'A' },
        { from: 'A', to: 'B' },
        { from: 'B', to: 'T' },
      ],
      [{ id: 'G', label: 'Members', memberIds: ['A', 'B'] }]
    );
    const out = applyGroupCollapse(m, new Set(['G']));
    const summaryId = '__group__G';
    // Interior nodes A/B are gone; summary is present.
    expect(out.nodes.some((x) => x.id === 'A')).toBe(false);
    expect(out.nodes.some((x) => x.id === 'B')).toBe(false);
    const summary = out.nodes.find((x) => x.id === summaryId)!;
    expect(summary.kind).toBe('group');
    expect(summary.detail).toBe('2 elements');
    expect(summary.groupConnections).toEqual({ incoming: 1, outgoing: 1 });
    // Interior A→B edge dropped; crossings rerouted.
    expect(out.edges.some((e) => e.from === 'S' && e.to === summaryId)).toBe(true);
    expect(out.edges.some((e) => e.from === summaryId && e.to === 'T')).toBe(true);
    expect(out.edges.some((e) => e.from === 'A' || e.to === 'B')).toBe(false);
  });

  it('dedupes rerouted edges with identical (from,to,label,fault) keys', () => {
    const m = model(
      [n('S', 'start'), n('A'), n('B'), n('T')],
      [
        // Two crossing edges reroute to the same summary → target pair, same label.
        { from: 'A', to: 'T', label: 'x' },
        { from: 'B', to: 'T', label: 'x' },
      ],
      [{ id: 'G', label: 'G', memberIds: ['A', 'B'] }]
    );
    const out = applyGroupCollapse(m, new Set(['G']));
    const collapsed = out.edges.filter((e) => e.to === 'T');
    expect(collapsed.length).toBe(1);
  });

  it('uses singular "element" when the group has exactly one member', () => {
    const m = model(
      [n('S', 'start'), n('A'), n('T')],
      [
        { from: 'S', to: 'A' },
        { from: 'A', to: 'T' },
      ],
      [{ id: 'G', label: 'G', memberIds: ['A'] }]
    );
    const out = applyGroupCollapse(m, new Set(['G']));
    const summary = out.nodes.find((x) => x.id === '__group__G')!;
    expect(summary.detail).toBe('1 element');
  });

  it('skips groups whose members are not on the canvas', () => {
    const m = model([n('A')], [], [{ id: 'G', label: 'G', memberIds: ['ghost'] }]);
    const out = applyGroupCollapse(m, new Set(['G']));
    expect(out.nodes.map((x) => x.id)).toEqual(['A']);
  });

  it('propagates metaTypeLabel from groupType when set', () => {
    const m = model(
      [n('A')],
      [],
      [{ id: 'G', label: 'G', groupType: 'ALC_GENERIC_GROUP', memberIds: ['A'] }]
    );
    const out = applyGroupCollapse(m, new Set(['G']));
    const summary = out.nodes.find((x) => x.id === '__group__G')!;
    expect(summary.metaTypeLabel).toBe('ALC_GENERIC_GROUP');
  });
});

describe('collectCollapseSources', () => {
  it('returns empty sets for undefined model', () => {
    const out = collectCollapseSources(undefined);
    expect(out.faultSources.size).toBe(0);
    expect(out.branchSources.size).toBe(0);
  });

  it('flags fault sources and reconverging branch sources', () => {
    const m = model(
      [n('S', 'start'), n('R', 'recordCreate'), n('D', 'decision'), n('A'), n('B'), n('M'), n('F')],
      [
        { from: 'S', to: 'R' },
        { from: 'R', to: 'D' },
        { from: 'R', to: 'F', isFault: true },
        { from: 'D', to: 'A' },
        { from: 'D', to: 'B' },
        { from: 'A', to: 'M' },
        { from: 'B', to: 'M' },
      ]
    );
    const out = collectCollapseSources(m);
    expect(out.faultSources.has('R')).toBe(true);
    expect(out.branchSources.has('D')).toBe(true);
    // R has only one non-fault branch → not a branch source.
    expect(out.branchSources.has('R')).toBe(false);
  });

  it('does not flag diverging decisions with no merge point', () => {
    const m = model(
      [n('D', 'decision'), n('A', 'end'), n('B', 'end')],
      [
        { from: 'D', to: 'A' },
        { from: 'D', to: 'B' },
      ]
    );
    const out = collectCollapseSources(m);
    expect(out.branchSources.has('D')).toBe(false);
  });
});
