/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { EdgeBuilder, wireElementEdges, wireStartEdges } from '../parser/edges';
import { FLOW_END, FLOW_START } from '../parser/flowLabels';
import type { FlowNode } from '../types/FlowData';

/** Small helper to build a placeholder node record; details/type don't affect edge logic. */
function n(id: string, kind: FlowNode['kind'] = 'assignment'): FlowNode {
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

describe('EdgeBuilder', () => {
  it('mints a fresh End node for each unresolved target', () => {
    const nodes: FlowNode[] = [n('A')];
    const builder = new EdgeBuilder(new Set(['A', FLOW_START, FLOW_END]), nodes, FLOW_END);

    builder.addEdge('A', undefined);
    builder.addEdge('A', 'Unknown');

    // Two dead-ends → two distinct End nodes.
    expect(nodes.filter((n) => n.kind === 'end').length).toBe(2);
    const ends = nodes.filter((n) => n.kind === 'end').map((n) => n.id);
    expect(new Set(ends).size).toBe(2);
    expect(ends[0]).toMatch(/^FLOW_END_/);
  });

  it('resolves known targets to themselves (no End minted)', () => {
    const nodes: FlowNode[] = [n('A'), n('B')];
    const builder = new EdgeBuilder(new Set(['A', 'B']), nodes, FLOW_END);
    builder.addEdge('A', 'B');
    expect(builder.edges).toEqual([{ from: 'A', to: 'B' }]);
    expect(nodes.filter((n) => n.kind === 'end')).toEqual([]);
  });

  it('prepend inserts edges at the front', () => {
    const nodes: FlowNode[] = [n('A'), n('B')];
    const builder = new EdgeBuilder(new Set(['A', 'B']), nodes, FLOW_END);
    builder.addEdge('A', 'B');
    builder.addEdge('B', 'A', undefined, true);
    expect(builder.edges[0]).toMatchObject({ from: 'B', to: 'A' });
  });
});

describe('wireElementEdges', () => {
  it('emits one edge per decision rule + a default connector', () => {
    const nodes: FlowNode[] = [n('D', 'decision'), n('X'), n('Y'), n('Z')];
    const builder = new EdgeBuilder(new Set(['D', 'X', 'Y', 'Z']), nodes, FLOW_END);
    wireElementEdges(
      {
        decisions: [
          {
            name: 'D',
            rules: [
              { name: 'r1', label: 'Rule One', connector: { targetReference: 'X' } },
              { name: 'r2', label: 'Rule Two', connector: { targetReference: 'Y' } },
            ],
            defaultConnector: { targetReference: 'Z' },
            defaultConnectorLabel: 'Fallback',
          },
        ],
      },
      builder
    );
    const labels = builder.edges.map((e) => e.label);
    expect(labels).toEqual(expect.arrayContaining(['Rule One', 'Rule Two', 'Fallback']));
    const defaultEdge = builder.edges.find((e) => e.isDefault);
    expect(defaultEdge?.to).toBe('Z');
  });

  it('emits loop For Each + After Last connectors', () => {
    const nodes: FlowNode[] = [n('L', 'loop'), n('B'), n('A')];
    const builder = new EdgeBuilder(new Set(['L', 'B', 'A']), nodes, FLOW_END);
    wireElementEdges(
      {
        loops: [
          {
            name: 'L',
            nextValueConnector: { targetReference: 'B' },
            noMoreValuesConnector: { targetReference: 'A' },
          },
        ],
      },
      builder
    );
    const forEach = builder.edges.find((e) => e.label === 'For Each');
    const afterLast = builder.edges.find((e) => e.label === 'After Last');
    expect(forEach?.to).toBe('B');
    expect(afterLast?.to).toBe('A');
    expect(afterLast?.isDefault).toBe(true);
  });

  it('emits fault edges with label + isFault flag', () => {
    const nodes: FlowNode[] = [n('R', 'recordCreate'), n('F')];
    const builder = new EdgeBuilder(new Set(['R', 'F']), nodes, FLOW_END);
    wireElementEdges(
      {
        recordCreates: [{ name: 'R', faultConnector: { targetReference: 'F' } }],
      },
      builder
    );
    const fault = builder.edges.find((e) => e.isFault);
    expect(fault).toMatchObject({ from: 'R', to: 'F', label: 'Fault', isFault: true });
    expect(fault?.isGoTo).toBeUndefined();
  });

  it('auto-promotes a fault connector to GoTo when its target coincides with the non-fault next', () => {
    // Real-world fixture: a record lookup whose `<faultConnector>` targets the
    // same next element as its main `<connector>`. Without auto-promotion the
    // fault edge doubles back onto the main spine and the "Fault" badge lands
    // on top of the source card. Flow Builder renders these as a `→ Target`
    // GoTo chip, so the parser marks them isGoTo to trigger the same render.
    const nodes: FlowNode[] = [n('R', 'recordLookup'), n('T')];
    const builder = new EdgeBuilder(new Set(['R', 'T']), nodes, FLOW_END);
    wireElementEdges(
      {
        recordLookups: [
          {
            name: 'R',
            connector: { targetReference: 'T' },
            faultConnector: { targetReference: 'T' },
          },
        ],
      },
      builder
    );
    const fault = builder.edges.find((e) => e.isFault);
    expect(fault).toMatchObject({
      from: 'R',
      to: 'T',
      label: 'Fault',
      isFault: true,
      isGoTo: true,
    });
  });

  it('auto-promotes a fault to GoTo when the target is reachable from another element on the main spine', () => {
    // Real-world shape: multiple elements' `<faultConnector>`s target a shared
    // error-handler screen that ALSO sits on the main spine (e.g. a decision's
    // default outcome routes there). Without auto-promotion, each fault edge
    // bends back onto the spine and lands on top of the shared handler. Flow
    // Builder renders these as `→ Target` chips per source instead.
    const nodes: FlowNode[] = [
      n('D', 'decision'),
      n('R', 'recordLookup'),
      n('E', 'screen'),
      n('N'),
    ];
    const builder = new EdgeBuilder(new Set(['D', 'R', 'E', 'N']), nodes, FLOW_END);
    wireElementEdges(
      {
        decisions: [
          {
            name: 'D',
            defaultConnector: { targetReference: 'E' },
            defaultConnectorLabel: 'Default',
            rules: [{ name: 'r1', label: 'ok', connector: { targetReference: 'R' } }],
          },
        ],
        recordLookups: [
          {
            name: 'R',
            connector: { targetReference: 'N' },
            faultConnector: { targetReference: 'E' },
          },
        ],
      },
      builder
    );
    const fault = builder.edges.find((e) => e.isFault);
    expect(fault).toMatchObject({
      from: 'R',
      to: 'E',
      label: 'Fault',
      isFault: true,
      isGoTo: true,
    });
  });

  it('does NOT promote a fault to GoTo when the target is only referenced by a non-fault GoTo connector', () => {
    // A non-fault connector authored `<isGoTo>true</isGoTo>` doesn't create a
    // structural placement on the spine — the renderer draws it as a chip and
    // the target still has to earn its column somewhere else. If we promoted
    // a fault based on this raw reference, computeLayout would skip placing
    // the target on the spine AND on the fault lane, and the target plus its
    // downstream subtree would disappear.
    const nodes: FlowNode[] = [n('Entry'), n('R', 'recordLookup'), n('T')];
    const builder = new EdgeBuilder(new Set(['Entry', 'R', 'T']), nodes, FLOW_END);
    wireElementEdges(
      {
        assignments: [
          // Only reference to T is a non-fault GoTo — not a structural home.
          { name: 'Entry', connector: { targetReference: 'T', isGoTo: 'true' } },
        ],
        recordLookups: [
          {
            name: 'R',
            connector: { targetReference: 'Entry' },
            faultConnector: { targetReference: 'T' },
          },
        ],
      },
      builder
    );
    const fault = builder.edges.find((e) => e.isFault);
    expect(fault).toMatchObject({ from: 'R', to: 'T', isFault: true });
    expect(fault?.isGoTo).toBeUndefined();
  });

  it('does NOT promote a fault to GoTo when the fault target is an unresolved reference', () => {
    // Authored fault target name doesn't map to any known element. A raw name
    // match would promote it — but there's no placement to jump to, so the
    // fault must remain a fault edge (which mints a synthetic End).
    const nodes: FlowNode[] = [n('R', 'recordLookup')];
    const builder = new EdgeBuilder(new Set(['R']), nodes, FLOW_END);
    wireElementEdges(
      {
        recordLookups: [
          {
            name: 'R',
            faultConnector: { targetReference: 'Ghost' },
          },
        ],
      },
      builder
    );
    const fault = builder.edges.find((e) => e.isFault);
    expect(fault?.isFault).toBe(true);
    expect(fault?.isGoTo).toBeUndefined();
  });

  it('does NOT promote a fault to GoTo when the target lives inside a Start-unreachable cycle', () => {
    // Start reaches R via its `<start><connector>`. `Isolated` and `Cycle` form
    // a two-element cycle that Start never lands on — computeLayout will place
    // R on the spine, but Isolated/Cycle have no structural home there. A
    // fault edge into `Isolated` therefore must NOT be promoted: the promotion
    // would turn the fault into a chip AND leave `Isolated` unplaced, so the
    // target and its downstream subtree would disappear from the canvas.
    const nodes: FlowNode[] = [n('R', 'recordLookup'), n('Isolated'), n('Cycle')];
    const builder = new EdgeBuilder(new Set(['R', 'Isolated', 'Cycle']), nodes, FLOW_END);
    wireElementEdges(
      {
        start: { connector: { targetReference: 'R' } },
        recordLookups: [{ name: 'R', faultConnector: { targetReference: 'Isolated' } }],
        assignments: [
          // Start-unreachable cycle: Isolated ↔ Cycle.
          { name: 'Isolated', connector: { targetReference: 'Cycle' } },
          { name: 'Cycle', connector: { targetReference: 'Isolated' } },
        ],
      },
      builder
    );
    const fault = builder.edges.find((e) => e.isFault);
    expect(fault).toMatchObject({ from: 'R', to: 'Isolated', isFault: true });
    expect(fault?.isGoTo).toBeUndefined();
  });

  it('does NOT promote a fault to GoTo when the target is a startless-flow fault-only entry', () => {
    // Startless autolaunched flow. `R.connector -> Success`, `R.faultConnector
    // -> ErrorHandler`, `ErrorHandler.connector -> AfterError`. ErrorHandler
    // has no non-fault incoming edge, so a naive indegree-0 sweep flags it as
    // a spine root and promotes R.fault → ErrorHandler to GoTo. But
    // `wireStartEdges` counts the materialized fault edge as incoming and
    // refuses to seed Start to ErrorHandler — the promotion would orphan
    // ErrorHandler and AfterError from the canvas. The fault must stay a plain
    // fault edge so ErrorHandler + AfterError render in the fault lane.
    const nodes: FlowNode[] = [
      n('R', 'recordLookup'),
      n('Success'),
      n('ErrorHandler'),
      n('AfterError'),
    ];
    const builder = new EdgeBuilder(
      new Set(['R', 'Success', 'ErrorHandler', 'AfterError']),
      nodes,
      FLOW_END
    );
    wireElementEdges(
      {
        // No <start> block — this is the startless shape.
        recordLookups: [
          {
            name: 'R',
            connector: { targetReference: 'Success' },
            faultConnector: { targetReference: 'ErrorHandler' },
          },
        ],
        assignments: [
          { name: 'Success' },
          { name: 'ErrorHandler', connector: { targetReference: 'AfterError' } },
          { name: 'AfterError' },
        ],
      },
      builder
    );
    const fault = builder.edges.find((e) => e.isFault);
    expect(fault).toMatchObject({ from: 'R', to: 'ErrorHandler', isFault: true });
    expect(fault?.isGoTo).toBeUndefined();
  });

  it('preserves <isGoTo>true</isGoTo> on a fault connector', () => {
    // Real fixture: a fault target that also lives structurally elsewhere on
    // the canvas (e.g. a decision's default outcome) is authored as an
    // `<isGoTo>` fault so the renderer draws the fault as a jump chip
    // instead of dragging the shared target into the fault lane.
    const nodes: FlowNode[] = [n('R', 'recordLookup'), n('T')];
    const builder = new EdgeBuilder(new Set(['R', 'T']), nodes, FLOW_END);
    wireElementEdges(
      {
        recordLookups: [
          {
            name: 'R',
            faultConnector: { targetReference: 'T', isGoTo: 'true' },
          },
        ],
      },
      builder
    );
    const fault = builder.edges.find((e) => e.isFault);
    expect(fault).toMatchObject({
      from: 'R',
      to: 'T',
      label: 'Fault',
      isFault: true,
      isGoTo: true,
    });
  });

  it('emits wait events + default Path', () => {
    const nodes: FlowNode[] = [n('W', 'wait'), n('E1'), n('D')];
    const builder = new EdgeBuilder(new Set(['W', 'E1', 'D']), nodes, FLOW_END);
    wireElementEdges(
      {
        waits: [
          {
            name: 'W',
            waitEvents: [{ name: 'e1', label: 'Timer', connector: { targetReference: 'E1' } }],
            defaultConnector: { targetReference: 'D' },
          },
        ],
      },
      builder
    );
    const evt = builder.edges.find((e) => e.label === 'Timer');
    const def = builder.edges.find((e) => e.label === 'Default Path');
    expect(evt?.to).toBe('E1');
    expect(def?.to).toBe('D');
    expect(def?.isDefault).toBe(true);
  });

  it('emits a Default Path edge to a synthetic End when only <defaultConnectorLabel> is authored', () => {
    // Flow Builder renders the Default Path branch whenever the label is set,
    // dead-ending in an End marker if `<defaultConnector>` is absent. The
    // parser mirrors that so the visible branch is preserved on the canvas.
    const nodes: FlowNode[] = [n('W', 'wait'), n('E1')];
    const builder = new EdgeBuilder(new Set(['W', 'E1']), nodes, FLOW_END);
    wireElementEdges(
      {
        waits: [
          {
            name: 'W',
            defaultConnectorLabel: 'Default Path',
            waitEvents: [{ name: 'e1', label: 'Timer', connector: { targetReference: 'E1' } }],
          },
        ],
      },
      builder
    );
    // Both branches are drawn: the wait event and the Default Path to a fresh End.
    expect(builder.edges).toHaveLength(2);
    expect(builder.edges[0]).toMatchObject({ from: 'W', to: 'E1', label: 'Timer' });
    const def = builder.edges[1];
    expect(def).toMatchObject({ from: 'W', label: 'Default Path', isDefault: true });
    // Default Path terminates in a freshly minted End node (not E1).
    expect(def.to).not.toBe('E1');
    const ends = nodes.filter((x) => x.kind === 'end');
    expect(ends).toHaveLength(1);
    expect(ends[0].id).toBe(def.to);
  });

  it('emits a linear connector for simple elements', () => {
    const nodes: FlowNode[] = [n('A'), n('B')];
    const builder = new EdgeBuilder(new Set(['A', 'B']), nodes, FLOW_END);
    wireElementEdges(
      {
        assignments: [{ name: 'A', connector: { targetReference: 'B' } }],
      },
      builder
    );
    expect(builder.edges).toEqual([{ from: 'A', to: 'B' }]);
  });

  it('preserves <isGoTo>true</isGoTo> on every connector shape', () => {
    // GoTo is a per-connector flag — the parser must carry it through on
    // decision rules, decision defaults, loop branches, wait events, wait
    // defaults, and plain linear connectors alike.
    const nodes: FlowNode[] = [
      n('D', 'decision'),
      n('L', 'loop'),
      n('W', 'wait'),
      n('A'),
      n('X'),
      n('Y'),
      n('Z'),
    ];
    const builder = new EdgeBuilder(new Set(['D', 'L', 'W', 'A', 'X', 'Y', 'Z']), nodes, FLOW_END);
    wireElementEdges(
      {
        decisions: [
          {
            name: 'D',
            rules: [
              {
                name: 'r1',
                label: 'Rule',
                connector: { targetReference: 'X', isGoTo: 'true' },
              },
            ],
            defaultConnector: { targetReference: 'Y', isGoTo: 'true' },
            defaultConnectorLabel: 'Fallback',
          },
        ],
        loops: [
          {
            name: 'L',
            nextValueConnector: { targetReference: 'X', isGoTo: 'true' },
            noMoreValuesConnector: { targetReference: 'Z' },
          },
        ],
        waits: [
          {
            name: 'W',
            waitEvents: [
              {
                name: 'e1',
                label: 'Timer',
                connector: { targetReference: 'X', isGoTo: 'true' },
              },
            ],
            defaultConnector: { targetReference: 'Z', isGoTo: 'true' },
          },
        ],
        assignments: [{ name: 'A', connector: { targetReference: 'X', isGoTo: 'true' } }],
      },
      builder
    );
    const ruleGoTo = builder.edges.find((e) => e.label === 'Rule');
    const decDefGoTo = builder.edges.find((e) => e.label === 'Fallback');
    const forEachGoTo = builder.edges.find((e) => e.label === 'For Each');
    const afterLastNotGoTo = builder.edges.find((e) => e.label === 'After Last');
    const waitEvtGoTo = builder.edges.find((e) => e.label === 'Timer');
    const waitDefGoTo = builder.edges.find((e) => e.from === 'W' && e.label === 'Default Path');
    const linearGoTo = builder.edges.find((e) => e.from === 'A');
    expect(ruleGoTo?.isGoTo).toBe(true);
    expect(decDefGoTo?.isGoTo).toBe(true);
    expect(forEachGoTo?.isGoTo).toBe(true);
    expect(afterLastNotGoTo?.isGoTo).toBeUndefined();
    expect(waitEvtGoTo?.isGoTo).toBe(true);
    expect(waitDefGoTo?.isGoTo).toBe(true);
    expect(linearGoTo?.isGoTo).toBe(true);
  });

  it('does not set isGoTo when the connector omits the flag', () => {
    const nodes: FlowNode[] = [n('A'), n('B')];
    const builder = new EdgeBuilder(new Set(['A', 'B']), nodes, FLOW_END);
    wireElementEdges(
      {
        assignments: [{ name: 'A', connector: { targetReference: 'B' } }],
      },
      builder
    );
    expect(builder.edges[0].isGoTo).toBeUndefined();
  });
});

describe('wireStartEdges', () => {
  it('uses an explicit <start><connector>', () => {
    const nodes: FlowNode[] = [n('A')];
    const builder = new EdgeBuilder(new Set(['A', FLOW_START]), nodes, FLOW_END);
    wireStartEdges({ start: { connector: { targetReference: 'A' } } }, nodes, builder, FLOW_START);
    expect(builder.edges).toEqual([{ from: FLOW_START, to: 'A' }]);
  });

  it('falls back to <startElementReference> when <start><connector> is absent', () => {
    const nodes: FlowNode[] = [n('A')];
    const builder = new EdgeBuilder(new Set(['A', FLOW_START]), nodes, FLOW_END);
    wireStartEdges({ startElementReference: 'A' }, nodes, builder, FLOW_START);
    expect(builder.edges[0].to).toBe('A');
  });

  it('labels the immediate connector "Run Immediately" alongside scheduled paths', () => {
    const nodes: FlowNode[] = [n('A'), n('S1')];
    const builder = new EdgeBuilder(new Set(['A', 'S1', FLOW_START]), nodes, FLOW_END);
    wireStartEdges(
      {
        start: {
          connector: { targetReference: 'A' },
          scheduledPaths: [{ label: 'One Hour After Save', connector: { targetReference: 'S1' } }],
        },
      },
      nodes,
      builder,
      FLOW_START
    );
    const runImmediate = builder.edges.find((e) => e.label === 'Run Immediately');
    const scheduled = builder.edges.find((e) => e.label === 'One Hour After Save');
    expect(runImmediate?.to).toBe('A');
    expect(scheduled?.to).toBe('S1');
  });

  it('emits scheduledPaths alone when no immediate connector is set', () => {
    const nodes: FlowNode[] = [n('S1')];
    const builder = new EdgeBuilder(new Set(['S1', FLOW_START]), nodes, FLOW_END);
    wireStartEdges(
      {
        start: {
          scheduledPaths: [{ pathType: 'AsyncAfterCommit', connector: { targetReference: 'S1' } }],
        },
      },
      nodes,
      builder,
      FLOW_START
    );
    // The pathType is used as the label fallback.
    expect(builder.edges[0]).toMatchObject({
      from: FLOW_START,
      to: 'S1',
      label: 'AsyncAfterCommit',
    });
  });

  it('falls back to indegree-0 elements when nothing is declared', () => {
    const nodes: FlowNode[] = [n('Entry'), n('Reachable')];
    const builder = new EdgeBuilder(new Set(['Entry', 'Reachable', FLOW_START]), nodes, FLOW_END);
    // Reachable is already an edge target — Entry is indegree 0.
    builder.addEdge('Entry', 'Reachable');
    wireStartEdges({}, nodes, builder, FLOW_START);
    // Start now points at Entry.
    const startEdges = builder.edges.filter((e) => e.from === FLOW_START);
    expect(startEdges.map((e) => e.to)).toEqual(['Entry']);
  });

  it('falls back to the first non-terminal element when fully cyclic', () => {
    const nodes: FlowNode[] = [n('A'), n('B')];
    const builder = new EdgeBuilder(new Set(['A', 'B', FLOW_START]), nodes, FLOW_END);
    builder.addEdge('A', 'B');
    builder.addEdge('B', 'A');
    wireStartEdges({}, nodes, builder, FLOW_START);
    const startEdges = builder.edges.filter((e) => e.from === FLOW_START);
    expect(startEdges.length).toBe(1);
    expect(['A', 'B']).toContain(startEdges[0].to);
  });
});
