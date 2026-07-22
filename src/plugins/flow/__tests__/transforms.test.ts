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
  mergeDecisionEndSinks,
  rootIds,
  visibleModel,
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

  it('folds non-reconverging branches away when collapsed (no merge to hoist to)', () => {
    const m = model(
      [n('S', 'start'), n('D', 'decision'), n('A', 'end'), n('B', 'end')],
      [
        { from: 'S', to: 'D' },
        { from: 'D', to: 'A' },
        { from: 'D', to: 'B' },
      ]
    );
    const out = applyCollapse(m, new Set(['D']), new Set());
    // D stays; its diverging branches drop out with no merge target to route to.
    expect(out.nodes.map((x) => x.id).sort()).toEqual(['D', 'S']);
    expect(out.edges.some((e) => e.from === 'D')).toBe(false);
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

  it('flags diverging decisions with no merge point (fallback fold)', () => {
    const m = model(
      [n('D', 'decision'), n('A', 'end'), n('B', 'end')],
      [
        { from: 'D', to: 'A' },
        { from: 'D', to: 'B' },
      ]
    );
    const out = collectCollapseSources(m);
    expect(out.branchSources.has('D')).toBe(true);
  });

  it('flags loop elements as branch sources', () => {
    const m = model(
      [n('S', 'start'), n('L', 'loop'), n('B'), n('A')],
      [
        { from: 'S', to: 'L' },
        { from: 'L', to: 'B' },
        { from: 'B', to: 'L' },
        { from: 'L', to: 'A', isDefault: true },
      ]
    );
    const out = collectCollapseSources(m);
    expect(out.branchSources.has('L')).toBe(true);
  });

  it('does not flag non-decision/loop nodes even with multiple non-fault outs', () => {
    const m = model(
      [n('A'), n('B'), n('C')],
      [
        { from: 'A', to: 'B' },
        { from: 'A', to: 'C' },
      ]
    );
    const out = collectCollapseSources(m);
    expect(out.branchSources.has('A')).toBe(false);
  });
});

describe('applyCollapse — loop collapse', () => {
  it('folds the For-Each body away and keeps the After-Last spine', () => {
    const m = model(
      [n('S', 'start'), n('L', 'loop'), n('B'), n('C'), n('A')],
      [
        { from: 'S', to: 'L' },
        { from: 'L', to: 'B' }, // For Each
        { from: 'B', to: 'C' },
        { from: 'C', to: 'L' }, // body → loop back-edge
        { from: 'L', to: 'A', isDefault: true }, // After Last
      ]
    );
    const out = applyCollapse(m, new Set(['L']), new Set());
    const ids = out.nodes.map((n) => n.id).sort();
    expect(ids).toEqual(['A', 'L', 'S']);
    // Only the After-Last edge survives from the loop.
    const loopOuts = out.edges.filter((e) => e.from === 'L');
    expect(loopOuts.length).toBe(1);
    expect(loopOuts[0].to).toBe('A');
    expect(loopOuts[0].isDefault).toBe(true);
  });

  it('folds a body-less loop cleanly (only After-Last survives)', () => {
    const m = model(
      [n('S', 'start'), n('L', 'loop'), n('A')],
      [
        { from: 'S', to: 'L' },
        { from: 'L', to: 'A', isDefault: true },
      ]
    );
    const out = applyCollapse(m, new Set(['L']), new Set());
    expect(out.nodes.map((n) => n.id).sort()).toEqual(['A', 'L', 'S']);
  });
});

describe('applyCollapse — decision without merge point', () => {
  it('folds every diverging branch when collapsed', () => {
    const m = model(
      [n('S', 'start'), n('D', 'decision'), n('A', 'end'), n('B', 'end')],
      [
        { from: 'S', to: 'D' },
        { from: 'D', to: 'A' },
        { from: 'D', to: 'B' },
      ]
    );
    const out = applyCollapse(m, new Set(['D']), new Set());
    expect(out.nodes.map((n) => n.id).sort()).toEqual(['D', 'S']);
    expect(out.edges.some((e) => e.from === 'D')).toBe(false);
  });
});

describe('mergeDecisionEndSinks', () => {
  it("collapses a Decision's multiple End targets into one", () => {
    const m = model(
      [n('S', 'start'), n('D', 'decision'), n('E1', 'end'), n('E2', 'end'), n('E3', 'end')],
      [
        { from: 'S', to: 'D' },
        { from: 'D', to: 'E1', label: 'Yes' },
        { from: 'D', to: 'E2', label: 'No' },
        { from: 'D', to: 'E3', label: 'Default', isDefault: true },
      ]
    );
    const out = mergeDecisionEndSinks(m);
    // Only one End survives; the other two are collapsed away.
    const ends = out.nodes.filter((x) => x.kind === 'end');
    expect(ends.length).toBe(1);
    const canonical = ends[0].id;
    // All three Decision outcomes now point at the canonical End, preserving labels.
    const dOuts = out.edges.filter((e) => e.from === 'D');
    expect(dOuts.length).toBe(3);
    expect(dOuts.every((e) => e.to === canonical)).toBe(true);
    expect(dOuts.map((e) => e.label).sort()).toEqual(['Default', 'No', 'Yes']);
  });

  it('leaves a Decision alone when only one branch dead-ends', () => {
    const m = model(
      [n('S', 'start'), n('D', 'decision'), n('A'), n('E1', 'end')],
      [
        { from: 'S', to: 'D' },
        { from: 'D', to: 'A' },
        { from: 'D', to: 'E1' },
      ]
    );
    const out = mergeDecisionEndSinks(m);
    expect(out.nodes.length).toBe(m.nodes.length);
    expect(out.edges).toEqual(m.edges);
  });

  it('does not merge Ends across different Decisions', () => {
    const m = model(
      [
        n('S', 'start'),
        n('D1', 'decision'),
        n('D2', 'decision'),
        n('E1', 'end'),
        n('E2', 'end'),
        n('E3', 'end'),
        n('E4', 'end'),
      ],
      [
        { from: 'S', to: 'D1' },
        { from: 'D1', to: 'E1' },
        { from: 'D1', to: 'E2' },
        { from: 'D1', to: 'D2' },
        { from: 'D2', to: 'E3' },
        { from: 'D2', to: 'E4' },
      ]
    );
    const out = mergeDecisionEndSinks(m);
    // Two Ends survive — one canonical per Decision.
    expect(out.nodes.filter((x) => x.kind === 'end').length).toBe(2);
  });

  it('merges across linear intermediate elements (e.g. Create Records → End)', () => {
    // Real fixture from screenshot: Customer Opp decision → Create Contact →
    // End, and → Create Decision Maker → End. Both branches walk one linear
    // step to their terminal End and converge on a single shared End.
    const m = model(
      [
        n('D', 'decision'),
        n('A', 'recordCreate'),
        n('B', 'recordCreate'),
        n('E1', 'end'),
        n('E2', 'end'),
      ],
      [
        { from: 'D', to: 'A' },
        { from: 'D', to: 'B' },
        { from: 'A', to: 'E1' },
        { from: 'B', to: 'E2' },
      ]
    );
    const out = mergeDecisionEndSinks(m);
    expect(out.nodes.filter((x) => x.kind === 'end').length).toBe(1);
    const canonical = out.nodes.find((x) => x.kind === 'end')!.id;
    // Both intermediates now flow into the canonical End.
    expect(out.edges.filter((e) => e.to === canonical).length).toBe(2);
  });

  it('does not merge when an intermediate branch splits again', () => {
    // D → A → E1, D → B → { C, D2 }. B's arm isn't a linear main chain, so
    // leave both terminal Ends alone.
    const m = model(
      [
        n('D', 'decision'),
        n('A'),
        n('B', 'decision'),
        n('C'),
        n('D2'),
        n('E1', 'end'),
        n('E2', 'end'),
      ],
      [
        { from: 'D', to: 'A' },
        { from: 'D', to: 'B' },
        { from: 'A', to: 'E1' },
        { from: 'B', to: 'C' },
        { from: 'B', to: 'D2' },
        { from: 'C', to: 'E2' },
        { from: 'D2', to: 'E2' },
      ]
    );
    const out = mergeDecisionEndSinks(m);
    expect(out.nodes.filter((x) => x.kind === 'end').length).toBe(2);
  });

  it('ignores fault and GoTo outcomes when collecting End targets', () => {
    // D has one main branch to E1 and a fault to E2 — only one non-fault End
    // outcome, so nothing to merge.
    const m = model(
      [n('D', 'decision'), n('E1', 'end'), n('E2', 'end')],
      [
        { from: 'D', to: 'E1' },
        { from: 'D', to: 'E2', isFault: true },
      ]
    );
    const out = mergeDecisionEndSinks(m);
    expect(out.nodes.filter((x) => x.kind === 'end').length).toBe(2);
  });

  it('is composed into visibleModel', () => {
    const m = model(
      [n('S', 'start'), n('D', 'decision'), n('E1', 'end'), n('E2', 'end')],
      [
        { from: 'S', to: 'D' },
        { from: 'D', to: 'E1' },
        { from: 'D', to: 'E2' },
      ]
    );
    const out = visibleModel(m, new Set(), new Set(), new Set());
    expect(out.nodes.filter((x) => x.kind === 'end').length).toBe(1);
    expect(out.edges.filter((e) => e.from === 'D').length).toBe(2);
  });
});
