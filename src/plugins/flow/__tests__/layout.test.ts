/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { readFileSync } from 'fs';
import { join } from 'path';
import {
  IPlatformContext,
  ILogger,
  ITelemetry,
  ITelemetrySpan,
  VersionInfo,
} from '@salesforce/metadata-core-sdk';

import { FlowParser } from '../FlowParser';
import { computeLayout } from '../ui/components/FlowVisualization/layout/computeLayout';
import { placeGroups } from '../ui/components/FlowVisualization/layout/groups';
import {
  END_SIZE,
  GROUP_COLLAPSED_H,
  GROUP_COLLAPSED_W,
  NODE_H,
  NODE_W,
  edgeRank,
  sizeFor,
  type Placed,
} from '../ui/components/FlowVisualization/layout/types';
import type { FlowEdgeView, FlowModelView, FlowNodeView } from '../types/FlowData';

function createMockTelemetry(): ITelemetry {
  const span = {
    setAttribute: jest.fn(),
    setStatus: jest.fn(),
    recordException: jest.fn(),
    end: jest.fn(),
  } as unknown as ITelemetrySpan;
  const child = {
    sendEvent: jest.fn(),
    startSpan: jest.fn().mockReturnValue(span),
    createChild: jest.fn(),
    withSpan: jest.fn(async (_name: string, fn: (s: ITelemetrySpan) => unknown) => await fn(span)),
  } as unknown as ITelemetry;
  return {
    sendEvent: jest.fn(),
    startSpan: jest.fn().mockReturnValue(span),
    createChild: jest.fn().mockReturnValue(child),
    withSpan: jest.fn(async (_name: string, fn: (s: ITelemetrySpan) => unknown) => await fn(span)),
  } as unknown as ITelemetry;
}

function context(data: string): IPlatformContext {
  const child = {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    success: jest.fn(),
    log: jest.fn(),
    setLevel: jest.fn(),
    getLevel: jest.fn(),
    createChild: jest.fn(),
  } as unknown as ILogger;
  return {
    logger: { ...child, createChild: jest.fn().mockReturnValue(child) } as unknown as ILogger,
    telemetry: createMockTelemetry(),
    fileSystem: {
      readFile: jest.fn().mockResolvedValue({ success: true, data }),
      basename: (p: string) => p.split('/').pop() ?? p,
    },
  } as unknown as IPlatformContext;
}

async function parseFixture(name: string): Promise<FlowModelView> {
  const xml = readFileSync(join(__dirname, 'fixtures', name), 'utf8');
  const parser = new FlowParser();
  parser.setPlatformContext(context(xml));
  return (await parser.parse(`/tmp/${name}`, {} as VersionInfo)) as FlowModelView;
}

async function parseXml(xml: string): Promise<FlowModelView> {
  const parser = new FlowParser();
  parser.setPlatformContext(context(xml));
  return (await parser.parse('/tmp/inline.flow-meta.xml', {} as VersionInfo)) as FlowModelView;
}

describe('sizeFor / edgeRank', () => {
  it('picks the right footprint per kind', () => {
    expect(sizeFor({ kind: 'end' })).toEqual({ w: END_SIZE, h: END_SIZE });
    expect(sizeFor({ kind: 'group' })).toEqual({
      w: GROUP_COLLAPSED_W,
      h: GROUP_COLLAPSED_H,
    });
    expect(sizeFor({ kind: 'assignment' })).toEqual({ w: NODE_W, h: NODE_H });
  });

  it('ranks primary < default < fault', () => {
    expect(edgeRank({})).toBe(0);
    expect(edgeRank({ isDefault: true })).toBe(1);
    expect(edgeRank({ isFault: true })).toBe(2);
    // isFault should dominate isDefault when both set.
    expect(edgeRank({ isFault: true, isDefault: true })).toBe(2);
  });
});

describe('computeLayout — smoke coverage over fixtures', () => {
  const cases: Array<{ file: string; description: string }> = [
    { file: 'Create_property.flow-meta.xml', description: 'record-triggered w/ fault' },
    { file: 'Route_Support_Case.flow-meta.xml', description: 'decision spine' },
    { file: 'Auth_Provider_User_Registration.flow-meta.xml', description: 'apex-heavy' },
    { file: 'NewCreate_Work_Order_from_Case.flow-meta.xml', description: 'multi-fault subtrees' },
  ];

  for (const { file, description } of cases) {
    it(`produces a placement for every node (${description})`, async () => {
      const model = await parseFixture(file);
      const layout = computeLayout(model);
      expect(layout.placed.length).toBe(model.nodes.length);
      // Every id has a byId entry.
      for (const p of layout.placed) {
        expect(layout.byId.get(p.node.id)).toBe(p);
      }
      // Width / height cover the placements.
      for (const p of layout.placed) {
        expect(layout.width).toBeGreaterThanOrEqual(p.x + p.w);
        expect(layout.height).toBeGreaterThanOrEqual(p.y + p.h);
      }
      expect(Number.isFinite(layout.spineCenterX)).toBe(true);
    });
  }

  it('places every card without overlap (multi-fault subtrees each get their own column)', async () => {
    // Regression: earlier versions parked every fault-lane node in ONE shared
    // column, so two independent fault targets stacked on top of each other
    // and their End nodes visually collided with spine cards.
    const model = await parseFixture('NewCreate_Work_Order_from_Case.flow-meta.xml');
    const layout = computeLayout(model);
    const overlaps: string[] = [];
    for (let i = 0; i < layout.placed.length; i++) {
      for (let j = i + 1; j < layout.placed.length; j++) {
        const a = layout.placed[i];
        const b = layout.placed[j];
        const overlap = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
        if (overlap) {
          overlaps.push(`${a.node.id} <> ${b.node.id}`);
        }
      }
    }
    expect(overlaps).toEqual([]);
  });
});

describe('computeLayout — loop container', () => {
  function modelWithLoop(): FlowModelView {
    // Start → Loop → Body → (back to Loop); Loop --After Last--> End
    const nodes: FlowNodeView[] = [
      {
        id: 'FLOW_START',
        kind: 'start',
        label: 'Start',
        typeLabel: 'Start',
        metaTypeLabel: 'Start',
        details: [],
        autoLabel: false,
      },
      {
        id: 'L',
        kind: 'loop',
        label: 'L',
        typeLabel: 'Loop',
        metaTypeLabel: 'Loop',
        details: [],
        autoLabel: false,
      },
      {
        id: 'Body',
        kind: 'assignment',
        label: 'Body',
        typeLabel: 'Assignment',
        metaTypeLabel: 'Assignment',
        details: [],
        autoLabel: false,
      },
      {
        id: 'End',
        kind: 'end',
        label: 'End',
        typeLabel: 'End',
        metaTypeLabel: 'End',
        details: [],
        autoLabel: false,
      },
    ];
    const edges: FlowEdgeView[] = [
      { from: 'FLOW_START', to: 'L' },
      { from: 'L', to: 'Body', label: 'For Each' },
      { from: 'L', to: 'End', label: 'After Last', isDefault: true },
      { from: 'Body', to: 'L' },
    ];
    return {
      flowName: 'l',
      label: 'l',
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
      groups: [],
      hasDesignerCoordinates: false,
      sourcePath: '',
      metadata: { nodeCount: nodes.length, edgeCount: edges.length, decisionCount: 0 },
    };
  }

  it('emits a PlacedLoop that encloses the body below the loop card', () => {
    const layout = computeLayout(modelWithLoop());
    expect(layout.loops.length).toBe(1);
    const loop = layout.loops[0];
    expect(loop.loopId).toBe('L');
    expect(loop.bodyIds.has('Body')).toBe(true);
    expect(loop.bodyIds.has('L')).toBe(false);
    const body = layout.byId.get('Body')!;
    const loopCard = layout.byId.get('L')!;
    // Bracket wraps the body horizontally with breathing room.
    expect(loop.x).toBeLessThanOrEqual(body.x);
    expect(loop.x + loop.w).toBeGreaterThanOrEqual(body.x + body.w);
    // Bracket sits entirely below the loop card.
    expect(loop.y).toBeGreaterThanOrEqual(loopCard.y + loopCard.h);
    expect(loop.y + loop.h).toBeGreaterThanOrEqual(body.y + body.h);
    // "For Each" rides the interior spine at the top of the bracket area;
    // "After Last" rides the loop's outer-right vertical rail (so the
    // continuation rail passes through the chip).
    expect(loop.forEachChip.y).toBe(loop.y);
    expect(loop.forEachChip.x).toBe(loopCard.cx);
    expect(loop.afterLastChip.x).toBe(loop.x + loop.w);
    expect(loop.afterLastChip.y).toBeGreaterThan(loop.y);
  });

  it('suppresses the body→loop back edge and both loop outcomes (bracket represents them)', () => {
    const layout = computeLayout(modelWithLoop());
    // The body → loop back-edge is drawn implicitly by the body-return
    // wrap-around spine that lands on the loop card's left side.
    expect(layout.suppressedEdges.has('Body->L')).toBe(true);
    // Loop → For Each: replaced by the custom two-segment vertical spine
    // (loop card bottom → chip gap → body top card).
    expect(layout.suppressedEdges.has('L->Body')).toBe(true);
    // Loop → After Last: replaced by the custom outer-right rail connector
    // (loop card right → down past body → into target's top).
    expect(layout.suppressedEdges.has('L->End')).toBe(true);
  });

  it('records the After Last target on the placed loop', () => {
    const layout = computeLayout(modelWithLoop());
    const loop = layout.loops[0];
    expect(loop.afterLastTargetId).toBe('End');
  });

  it('emits no bracket for a loop with no body', () => {
    const nodes: FlowNodeView[] = [
      {
        id: 'FLOW_START',
        kind: 'start',
        label: 'Start',
        typeLabel: 'Start',
        metaTypeLabel: 'Start',
        details: [],
        autoLabel: false,
      },
      {
        id: 'L',
        kind: 'loop',
        label: 'L',
        typeLabel: 'Loop',
        metaTypeLabel: 'Loop',
        details: [],
        autoLabel: false,
      },
    ];
    // Loop with only an After Last branch and no For Each body.
    const edges: FlowEdgeView[] = [
      { from: 'FLOW_START', to: 'L' },
      { from: 'L', to: 'L', label: 'After Last', isDefault: true },
    ];
    const model: FlowModelView = {
      flowName: 'l2',
      label: 'l2',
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
      groups: [],
      hasDesignerCoordinates: false,
      sourcePath: '',
      metadata: { nodeCount: 2, edgeCount: 2, decisionCount: 0 },
    };
    const layout = computeLayout(model);
    expect(layout.loops).toEqual([]);
    expect(layout.suppressedEdges.size).toBe(0);
  });
});

describe('computeLayout — GoTo edges', () => {
  function modelWithGoTo(): FlowModelView {
    // Start → D --Case A--> X → End
    //           --Case B (GoTo)--> X (jump back to X, no new placement)
    const nodes: FlowNodeView[] = [
      {
        id: 'FLOW_START',
        kind: 'start',
        label: 'Start',
        typeLabel: 'Start',
        metaTypeLabel: 'Start',
        details: [],
        autoLabel: false,
      },
      {
        id: 'D',
        kind: 'decision',
        label: 'D',
        typeLabel: 'Decision',
        metaTypeLabel: 'Decision',
        details: [],
        autoLabel: false,
      },
      {
        id: 'X',
        kind: 'assignment',
        label: 'X',
        typeLabel: 'Assignment',
        metaTypeLabel: 'Assignment',
        details: [],
        autoLabel: false,
      },
      {
        id: 'End',
        kind: 'end',
        label: 'End',
        typeLabel: 'End',
        metaTypeLabel: 'End',
        details: [],
        autoLabel: false,
      },
    ];
    const edges: FlowEdgeView[] = [
      { from: 'FLOW_START', to: 'D' },
      { from: 'D', to: 'X', label: 'Case A' },
      { from: 'D', to: 'X', label: 'Case B', isGoTo: true },
      { from: 'X', to: 'End' },
    ];
    return {
      flowName: 'g',
      label: 'g',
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
      groups: [],
      hasDesignerCoordinates: false,
      sourcePath: '',
      metadata: { nodeCount: nodes.length, edgeCount: edges.length, decisionCount: 1 },
    };
  }

  it('keeps the target on its structural row (GoTo does not pull it up)', () => {
    const layout = computeLayout(modelWithGoTo());
    const d = layout.byId.get('D')!;
    const x = layout.byId.get('X')!;
    // X should sit one row below D — the GoTo edge from D didn't shift X.
    expect(x.y).toBeGreaterThan(d.y);
  });

  it('places every node exactly once regardless of GoTo edges', () => {
    const layout = computeLayout(modelWithGoTo());
    expect(layout.placed.length).toBe(4);
  });

  it('keeps a GoTo-fault target on its structural row (not the fault lane)', () => {
    // Real Flow pattern: an element's fault connector is authored with
    // `<isGoTo>true</isGoTo>` targeting a node that already has a structural
    // home (here: the decision's default outcome). The fault must NOT drag
    // the shared target into the fault lane at the source's row — the target
    // must stay on its structural row below the decision.
    const nodes: FlowNodeView[] = [
      {
        id: 'FLOW_START',
        kind: 'start',
        label: 'Start',
        typeLabel: 'Start',
        metaTypeLabel: 'Start',
        details: [],
        autoLabel: false,
      },
      {
        id: 'G',
        kind: 'recordLookup',
        label: 'Get',
        typeLabel: 'Get Records',
        metaTypeLabel: 'Get Records',
        details: [],
        autoLabel: false,
      },
      {
        id: 'D',
        kind: 'decision',
        label: 'D',
        typeLabel: 'Decision',
        metaTypeLabel: 'Decision',
        details: [],
        autoLabel: false,
      },
      {
        id: 'Shared',
        kind: 'assignment',
        label: 'Shared',
        typeLabel: 'Assignment',
        metaTypeLabel: 'Assignment',
        details: [],
        autoLabel: false,
      },
    ];
    const edges: FlowEdgeView[] = [
      { from: 'FLOW_START', to: 'G' },
      { from: 'G', to: 'D' },
      { from: 'G', to: 'Shared', label: 'Fault', isFault: true, isGoTo: true },
      { from: 'D', to: 'Shared', label: 'Default', isDefault: true },
    ];
    const model: FlowModelView = {
      flowName: 'fg',
      label: 'fg',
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
      groups: [],
      hasDesignerCoordinates: false,
      sourcePath: '',
      metadata: { nodeCount: nodes.length, edgeCount: edges.length, decisionCount: 1 },
    };
    const layout = computeLayout(model);
    const g = layout.byId.get('G')!;
    const d = layout.byId.get('D')!;
    const shared = layout.byId.get('Shared')!;
    // Shared stays structurally below the decision, NOT on the fault source's row.
    expect(shared.y).toBeGreaterThan(d.y);
    expect(Math.abs(shared.y - g.y)).toBeGreaterThan(1);
  });
});

describe('computeLayout — fault lane geometry', () => {
  it('parks fault-only nodes to the right of the main spine and shares their row with the source', async () => {
    const model = await parseFixture('Create_property.flow-meta.xml');
    const layout = computeLayout(model);

    const faultEdge = model.edges.find((e) => e.isFault);
    expect(faultEdge).toBeDefined();

    const source = layout.byId.get(faultEdge!.from)!;
    const target = layout.byId.get(faultEdge!.to);
    if (!target) {
      // Some fixtures wire fault to a minted End that wasn't hoisted — this
      // is still a valid layout, so just skip the geometric assertion.
      return;
    }
    // Fault target lives to the right of the source (fault lane sits right of spine).
    expect(target.cx).toBeGreaterThan(source.cx);
    // Vertical centers should be aligned (within a pixel).
    expect(Math.abs(source.y + source.h / 2 - (target.y + target.h / 2))).toBeLessThan(1);
  });
});

describe('computeLayout — fault-GoTo geometry', () => {
  it('keeps the auto-promoted fault-GoTo target placed on the spine (not lost from the canvas)', () => {
    // Parser-to-layout guardrail. R.fault → E; E also has a structural home
    // (the decision default routes to it). The parser auto-promotes the fault
    // to GoTo so it renders as a chip. computeLayout must STILL place E and
    // everything downstream of it — a promotion that erased the target's
    // placement would be a canvas regression.
    const nodes: FlowNodeView[] = [
      {
        id: 'FLOW_START',
        kind: 'start',
        label: 'Start',
        typeLabel: 'Start',
        metaTypeLabel: 'Start',
        details: [],
        autoLabel: false,
      },
      {
        id: 'D',
        kind: 'decision',
        label: 'D',
        typeLabel: 'Decision',
        metaTypeLabel: 'Decision',
        details: [],
        autoLabel: false,
      },
      {
        id: 'R',
        kind: 'recordLookup',
        label: 'R',
        typeLabel: 'Get Records',
        metaTypeLabel: 'Get Records',
        details: [],
        autoLabel: false,
      },
      {
        id: 'E',
        kind: 'screen',
        label: 'E',
        typeLabel: 'Screen',
        metaTypeLabel: 'Screen',
        details: [],
        autoLabel: false,
      },
      {
        id: 'AfterE',
        kind: 'assignment',
        label: 'AfterE',
        typeLabel: 'Assignment',
        metaTypeLabel: 'Assignment',
        details: [],
        autoLabel: false,
      },
    ];
    const edges: FlowEdgeView[] = [
      { from: 'FLOW_START', to: 'D' },
      { from: 'D', to: 'R', label: 'ok' },
      // Auto-promoted fault: R.fault → E where E is also D's default target.
      { from: 'R', to: 'E', label: 'Fault', isFault: true, isGoTo: true },
      { from: 'D', to: 'E', label: 'Default', isDefault: true },
      { from: 'E', to: 'AfterE' },
    ];
    const model: FlowModelView = {
      flowName: 'fg',
      label: 'fg',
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
      groups: [],
      hasDesignerCoordinates: false,
      sourcePath: '',
      metadata: { nodeCount: nodes.length, edgeCount: edges.length, decisionCount: 1 },
    };
    const layout = computeLayout(model);
    // The promoted fault target AND its downstream subtree must both survive.
    expect(layout.byId.get('E')).toBeDefined();
    expect(layout.byId.get('AfterE')).toBeDefined();
  });

  it('reserves canvas width for a fault-GoTo chip outside any loop bracket', () => {
    // Global bounds regression: a fault-GoTo chip hangs off the source's right
    // edge with no target box. When the source sits outside every loop
    // bracket, `layout.width` must still cover the chip — otherwise
    // fit-to-view / overflow clipping hides it. Uses an intentionally long
    // target label to make the chip wider than a plain node.
    const longLabel = 'A_Very_Long_Error_Handler_Target_Name_That_Makes_The_Chip_Wide';
    const nodes: FlowNodeView[] = [
      {
        id: 'FLOW_START',
        kind: 'start',
        label: 'Start',
        typeLabel: 'Start',
        metaTypeLabel: 'Start',
        details: [],
        autoLabel: false,
      },
      {
        id: 'R',
        kind: 'recordLookup',
        label: 'R',
        typeLabel: 'Get Records',
        metaTypeLabel: 'Get Records',
        details: [],
        autoLabel: false,
      },
      {
        id: 'T',
        kind: 'assignment',
        label: longLabel,
        typeLabel: 'Assignment',
        metaTypeLabel: 'Assignment',
        details: [],
        autoLabel: false,
      },
    ];
    const edges: FlowEdgeView[] = [
      { from: 'FLOW_START', to: 'R' },
      { from: 'R', to: 'T' },
      // Auto-promoted fault-GoTo — chip hangs off R's right edge.
      { from: 'R', to: 'T', label: 'Fault', isFault: true, isGoTo: true },
    ];
    const model: FlowModelView = {
      flowName: 'g',
      label: 'g',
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
      groups: [],
      hasDesignerCoordinates: false,
      sourcePath: '',
      metadata: { nodeCount: nodes.length, edgeCount: edges.length, decisionCount: 0 },
    };
    const layout = computeLayout(model);
    // No loop wraps R, so this only passes if the global bounds pass covers
    // fault-GoTo chips (not just isFaultStub badges).
    expect(layout.loops).toEqual([]);
    const r = layout.byId.get('R')!;
    // The chip's right edge sits past R.x + R.w + FAULT_STUB_LEN(48) +
    // FAULT_BADGE_W(56) + FAULT_STUB_LEN(48) + goToChipWidth(longLabel). The
    // exact right edge depends on shared constants; asserting width covers
    // "past R" plus enough headroom for the long label chip is enough to
    // catch a regression to node-bounds-only reservation.
    const bareRight = r.x + r.w + 48 + 56 + 48;
    expect(layout.width).toBeGreaterThan(bareRight + longLabel.length * 4);
  });

  it('routes a shared fault-GoTo error handler to the far-right lane (no collision with spine cards on the same row)', () => {
    // Real fixture shape (Contact.flow-meta.xml): a decision routes its default
    // outcome via GoTo to a shared error screen `E`, AND several spine record
    // ops down the same column all fault-GoTo to `E`. One of those record ops
    // has a non-GoTo fault edge to `E` — so `E` lands in the fault-reachable
    // set. The in-decision fault-column path would place `E` one slot right of
    // its non-GoTo source (`R1`), landing at the SAME row as `R2` — whose
    // fault-GoTo chip then draws horizontally through E's card. To avoid this
    // collision, a fault target shared by MULTIPLE main-spine fault-GoTo
    // sources goes to the far-right lane instead.
    const nodes: FlowNodeView[] = [
      {
        id: 'FLOW_START',
        kind: 'start',
        label: 'Start',
        typeLabel: 'Start',
        metaTypeLabel: 'Start',
        details: [],
        autoLabel: false,
      },
      {
        id: 'D',
        kind: 'decision',
        label: 'D',
        typeLabel: 'Decision',
        metaTypeLabel: 'Decision',
        details: [],
        autoLabel: false,
      },
      {
        id: 'R1',
        kind: 'recordLookup',
        label: 'R1',
        typeLabel: 'Get',
        metaTypeLabel: 'Get',
        details: [],
        autoLabel: false,
      },
      {
        id: 'R2',
        kind: 'recordLookup',
        label: 'R2',
        typeLabel: 'Get',
        metaTypeLabel: 'Get',
        details: [],
        autoLabel: false,
      },
      {
        id: 'E',
        kind: 'screen',
        label: 'Display Error Message',
        typeLabel: 'Screen',
        metaTypeLabel: 'Screen',
        details: [],
        autoLabel: false,
      },
    ];
    const edges: FlowEdgeView[] = [
      { from: 'FLOW_START', to: 'D' },
      { from: 'D', to: 'R1', label: 'ok' },
      // Decision default routes to E via GoTo (chip only).
      { from: 'D', to: 'E', label: 'Default', isDefault: true, isGoTo: true },
      { from: 'R1', to: 'R2' },
      // Non-GoTo fault on R1 seeds E into the fault-reachable set…
      { from: 'R1', to: 'E', label: 'Fault', isFault: true },
      // …and R2 fault-GoTo's to the same shared handler.
      { from: 'R2', to: 'E', label: 'Fault', isFault: true, isGoTo: true },
    ];
    const model: FlowModelView = {
      flowName: 'sh',
      label: 'sh',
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
      groups: [],
      hasDesignerCoordinates: false,
      sourcePath: '',
      metadata: { nodeCount: nodes.length, edgeCount: edges.length, decisionCount: 1 },
    };
    const layout = computeLayout(model);
    const r1 = layout.byId.get('R1')!;
    const r2 = layout.byId.get('R2')!;
    const e = layout.byId.get('E')!;
    // The shared handler must sit well to the RIGHT of every main-spine column
    // so every fault-GoTo chip routes rightward across empty canvas. The old
    // in-decision fault placement anchored E one slot right of R1 — the SAME
    // column as R2 — so R2's fault-GoTo chip drew horizontally through E's
    // card. Force E past every spine column instead. Use one full slot
    // (~NODE_W + COL_GAP = 400) as the minimum clearance so a chip drawn from
    // R2's right edge crosses at least one empty column before reaching E.
    const spineMax = Math.max(r1.cx, r2.cx);
    expect(e.cx - spineMax).toBeGreaterThan(NODE_W + 100);
  });

  it('keeps a startless flow’s authored fault target on the canvas (parser fallback root parity with wireStartEdges)', async () => {
    // Regression: startless autolaunched flow — no <start> block, no
    // <startElementReference>, no <scheduledPaths>. `R.connector -> Success`,
    // `R.faultConnector -> ErrorHandler`, `ErrorHandler.connector -> AfterError`.
    // ErrorHandler has no non-fault incoming edge, so the parser's fault-target
    // reachability check formerly seeded ErrorHandler as a structural spine
    // root and auto-promoted `R.fault -> ErrorHandler` to GoTo. But
    // `wireStartEdges` counts the fault edge as incoming and won't wire Start
    // to ErrorHandler — the promotion orphaned ErrorHandler and AfterError from
    // the canvas. Both must render (in the fault lane) end-to-end.
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Flow xmlns="http://soap.sforce.com/2006/04/metadata">
  <label>Startless Fault</label>
  <processType>AutoLaunchedFlow</processType>
  <recordLookups>
    <name>R</name>
    <label>Lookup</label>
    <locationX>50</locationX>
    <locationY>0</locationY>
    <connector><targetReference>Success</targetReference></connector>
    <faultConnector><targetReference>ErrorHandler</targetReference></faultConnector>
  </recordLookups>
  <assignments>
    <name>Success</name>
    <label>Success</label>
    <locationX>50</locationX>
    <locationY>120</locationY>
  </assignments>
  <assignments>
    <name>ErrorHandler</name>
    <label>Handle Error</label>
    <locationX>300</locationX>
    <locationY>0</locationY>
    <connector><targetReference>AfterError</targetReference></connector>
  </assignments>
  <assignments>
    <name>AfterError</name>
    <label>After Error</label>
    <locationX>300</locationX>
    <locationY>120</locationY>
  </assignments>
</Flow>`;
    const model = await parseXml(xml);
    // Parser side: the fault must NOT be promoted — ErrorHandler is a
    // fault-only entry, not a spine root, so it can't stand in as a GoTo
    // target.
    const faultEdge = model.edges.find((e) => e.isFault);
    expect(faultEdge).toMatchObject({ from: 'R', to: 'ErrorHandler', isFault: true });
    expect(faultEdge?.isGoTo).toBeUndefined();
    // Layout side: both fault-lane nodes must land on the canvas.
    const layout = computeLayout(model);
    expect(layout.byId.get('ErrorHandler')).toBeDefined();
    expect(layout.byId.get('AfterError')).toBeDefined();
  });
});

describe('computeLayout — empty / degenerate models', () => {
  it('handles a model with a lone Start node', () => {
    const start: FlowNodeView = {
      id: 'FLOW_START',
      kind: 'start',
      label: 'Only Start',
      typeLabel: 'Start',
      metaTypeLabel: 'Start',
      details: [],
      autoLabel: false,
    };
    const model: FlowModelView = {
      flowName: 'x',
      label: 'x',
      start: { filters: [] },
      nodes: [start],
      edges: [],
      variables: [],
      formulas: [],
      constants: [],
      choices: [],
      textTemplates: [],
      stages: [],
      resources: [],
      groups: [],
      hasDesignerCoordinates: false,
      sourcePath: '/x.flow-meta.xml',
      metadata: { nodeCount: 1, edgeCount: 0, decisionCount: 0 },
    };
    const layout = computeLayout(model);
    expect(layout.placed.length).toBe(1);
    expect(layout.placed[0].node.id).toBe('FLOW_START');
  });

  it('handles a rootless model (no Start element)', () => {
    const nodes: FlowNodeView[] = [
      {
        id: 'A',
        kind: 'assignment',
        label: 'A',
        typeLabel: 'Assignment',
        metaTypeLabel: 'Assignment',
        details: [],
        autoLabel: false,
      },
    ];
    const model: FlowModelView = {
      flowName: 'y',
      label: 'y',
      start: { filters: [] },
      nodes,
      edges: [],
      variables: [],
      formulas: [],
      constants: [],
      choices: [],
      textTemplates: [],
      stages: [],
      resources: [],
      groups: [],
      hasDesignerCoordinates: false,
      sourcePath: '/y.flow-meta.xml',
      metadata: { nodeCount: 1, edgeCount: 0, decisionCount: 0 },
    };
    const layout = computeLayout(model);
    expect(layout.placed.length).toBe(1);
    expect(Number.isFinite(layout.spineCenterX)).toBe(true);
  });

  it('does not blow up when edges reference unknown ids', () => {
    const nodes: FlowNodeView[] = [
      {
        id: 'A',
        kind: 'assignment',
        label: 'A',
        typeLabel: 'Assignment',
        metaTypeLabel: 'Assignment',
        details: [],
        autoLabel: false,
      },
    ];
    const edges: FlowEdgeView[] = [{ from: 'A', to: 'NotThere' }];
    const model: FlowModelView = {
      flowName: 'z',
      label: 'z',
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
      groups: [],
      hasDesignerCoordinates: false,
      sourcePath: '/z.flow-meta.xml',
      metadata: { nodeCount: 1, edgeCount: 1, decisionCount: 0 },
    };
    const layout = computeLayout(model);
    expect(layout.placed.length).toBe(1);
  });
});

describe('placeGroups', () => {
  function placed(id: string, x: number, y: number): Placed {
    return {
      node: {
        id,
        kind: 'assignment',
        label: id,
        typeLabel: 'Assignment',
        metaTypeLabel: 'Assignment',
        details: [],
        autoLabel: false,
      },
      x,
      y,
      w: NODE_W,
      h: NODE_H,
      cx: x + NODE_W / 2,
    };
  }

  it('bounds a group tightly around its placed members', () => {
    const byId = new Map<string, Placed>();
    byId.set('A', placed('A', 100, 200));
    byId.set('B', placed('B', 400, 200));
    const model: FlowModelView = {
      flowName: 'g',
      label: 'g',
      start: { filters: [] },
      nodes: [],
      edges: [],
      variables: [],
      formulas: [],
      constants: [],
      choices: [],
      textTemplates: [],
      stages: [],
      resources: [],
      groups: [{ id: 'G', label: 'G', memberIds: ['A', 'B'] }],
      hasDesignerCoordinates: false,
      sourcePath: '',
      metadata: { nodeCount: 0, edgeCount: 0, decisionCount: 0 },
    };
    const out = placeGroups(model, byId);
    expect(out.length).toBe(1);
    const g = out[0];
    // Container envelops both members.
    expect(g.x).toBeLessThanOrEqual(100);
    expect(g.y).toBeLessThanOrEqual(200);
    expect(g.x + g.w).toBeGreaterThanOrEqual(400 + NODE_W);
    expect(g.count).toBe(2);
  });

  it('skips groups whose members are not on the canvas', () => {
    const model: FlowModelView = {
      flowName: 'g',
      label: 'g',
      start: { filters: [] },
      nodes: [],
      edges: [],
      variables: [],
      formulas: [],
      constants: [],
      choices: [],
      textTemplates: [],
      stages: [],
      resources: [],
      groups: [{ id: 'G', label: 'G', memberIds: ['ghost'] }],
      hasDesignerCoordinates: false,
      sourcePath: '',
      metadata: { nodeCount: 0, edgeCount: 0, decisionCount: 0 },
    };
    expect(placeGroups(model, new Map())).toEqual([]);
  });

  it('is a no-op when the model has no groups', () => {
    const model: FlowModelView = {
      flowName: 'x',
      label: 'x',
      start: { filters: [] },
      nodes: [],
      edges: [],
      variables: [],
      formulas: [],
      constants: [],
      choices: [],
      textTemplates: [],
      stages: [],
      resources: [],
      groups: [],
      hasDesignerCoordinates: false,
      sourcePath: '',
      metadata: { nodeCount: 0, edgeCount: 0, decisionCount: 0 },
    };
    expect(placeGroups(model, new Map())).toEqual([]);
  });
});
