/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { IntentFlow, IntentFlowNode } from '../types/index.js';
import { validateIntentFlow } from '../types/index.js';
import { analyzeFlowBuilderGraph } from '../types/analyzeFlowBuilderGraph.js';
import { measureEdgeLabel } from '../ui/edgeLabel.js';
import {
  CANVAS_PADDING,
  CARD_MIN_HEIGHT,
  CARD_WIDTH,
  COL_WIDTH,
  EDGE_LABEL_GAP,
  EDGE_NODE_CLEARANCE,
  GROUP_PADDING,
  LOOP_BRANCH_OFFSET,
  LOOP_CONNECTOR_CLEARANCE,
  ROW_GAP,
  ROW_HEIGHT,
  computeIntentFlowLayout,
  measureCardHeight,
  type LayoutedFlow,
} from '../ui/layout/computeIntentFlowLayout.js';

/**
 * Scenario index: linear/Start paths; Decision merges and tails; fault regions;
 * Loop For Each/After Last/returns; cross-context GoTo routing; groups; dynamic
 * card measurement; dense-graph safety; deterministic geometry.
 */

function layoutValid(flow: IntentFlow, nodeHeights?: ReadonlyMap<string, number>): LayoutedFlow {
  const result = validateIntentFlow(flow);
  expect(result.errors).toEqual([]);
  const layout = computeIntentFlowLayout(flow, { nodeHeights });
  const loopBacks = layout.edges.filter((edge) => edge.kind === 'loop-back');
  expect(loopBacks).toHaveLength(flow.edges.filter((edge) => edge.kind === 'loop-back').length);
  for (const edge of loopBacks) {
    const leftTrunks = layout.trunks.filter(
      (trunk) => trunk.nodeId === edge.to && trunk.face === 'left'
    );
    expect(Number(edge.usesOwnTargetArrow === true) + leftTrunks.length).toBe(1);
  }
  // Return lanes, rails, and label backgrounds must remain inside the canvas.
  const returnPaths = [...loopBacks, ...layout.trunks.filter((trunk) => trunk.face === 'left')];
  for (const path of returnPaths) {
    for (const point of pathPoints(path.d)) {
      expect(point.x).toBeGreaterThanOrEqual(0);
      expect(point.x).toBeLessThanOrEqual(layout.canvasWidth);
      expect(point.y).toBeGreaterThanOrEqual(0);
      expect(point.y).toBeLessThanOrEqual(layout.canvasHeight);
    }
  }
  for (const edge of loopBacks) {
    if (!edge.label) {
      continue;
    }
    const metrics = measureEdgeLabel(edge.label);
    expect(edge.labelX - metrics.width / 2).toBeGreaterThanOrEqual(0);
    expect(edge.labelX + metrics.width / 2).toBeLessThanOrEqual(layout.canvasWidth);
    expect(edge.labelY - metrics.height / 2).toBeGreaterThanOrEqual(0);
    expect(edge.labelY + metrics.height / 2).toBeLessThanOrEqual(layout.canvasHeight);
  }
  return layout;
}

function byId(layout: LayoutedFlow) {
  return new Map(layout.nodes.map((node) => [node.id, node]));
}

function pathPoints(d: string): Array<{ x: number; y: number }> {
  return [...d.matchAll(/[ML](-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map((match) => ({
    x: Number(match[1]),
    y: Number(match[2]),
  }));
}

function expectOrthogonal(d: string): void {
  const points = pathPoints(d);
  expect(points.length).toBeGreaterThan(1);
  for (let index = 1; index < points.length; index += 1) {
    expect(points[index].x === points[index - 1].x || points[index].y === points[index - 1].y).toBe(
      true
    );
  }
}

function expectPathsClearUnrelatedCards(layout: LayoutedFlow): void {
  for (const edge of layout.edges.filter((candidate) => candidate.kind !== 'loop-back')) {
    const points = pathPoints(edge.d);
    for (const node of layout.nodes.filter(
      (candidate) => candidate.id !== edge.from && candidate.id !== edge.to
    )) {
      const left = node.x - node.width / 2;
      const right = node.x + node.width / 2;
      const top = node.y;
      const bottom = node.y + node.height;
      for (let index = 1; index < points.length; index += 1) {
        const a = points[index - 1];
        const b = points[index];
        const intersects =
          a.x === b.x
            ? a.x > left &&
              a.x < right &&
              Math.max(Math.min(a.y, b.y), top) < Math.min(Math.max(a.y, b.y), bottom)
            : a.y > top &&
              a.y < bottom &&
              Math.max(Math.min(a.x, b.x), left) < Math.min(Math.max(a.x, b.x), right);
        if (intersects) {
          throw new Error(
            `Connector ${edge.from}->${edge.to} (${edge.d}) intersects node ${node.id} at ${node.x},${node.y}.`
          );
        }
      }
    }
  }
}

function segmentHitsNode(
  a: { x: number; y: number },
  b: { x: number; y: number },
  node: { x: number; y: number; width: number; height: number }
): boolean {
  const left = node.x - node.width / 2;
  const right = node.x + node.width / 2;
  const top = node.y;
  const bottom = node.y + node.height;
  return a.x === b.x
    ? a.x > left &&
        a.x < right &&
        Math.max(Math.min(a.y, b.y), top) < Math.min(Math.max(a.y, b.y), bottom)
    : a.y > top &&
        a.y < bottom &&
        Math.max(Math.min(a.x, b.x), left) < Math.min(Math.max(a.x, b.x), right);
}

/** Shared-rail return stubs and rails must not run through any card (except their own source/target). */
function expectReturnStubsAndRailsClearCards(layout: LayoutedFlow): void {
  const paths = [
    ...layout.edges
      .filter((edge) => edge.kind === 'loop-back')
      .map((edge) => ({
        d: edge.d,
        exclude: new Set([edge.from, edge.to]),
        name: `${edge.from}->${edge.to}`,
      })),
    ...layout.trunks
      .filter((trunk) => trunk.face === 'left')
      .map((trunk) => ({
        d: trunk.d,
        exclude: new Set([trunk.nodeId]),
        name: `rail ${trunk.nodeId}`,
      })),
  ];
  for (const path of paths) {
    const points = pathPoints(path.d);
    for (const node of layout.nodes.filter((candidate) => !path.exclude.has(candidate.id))) {
      for (let index = 1; index < points.length; index += 1) {
        if (segmentHitsNode(points[index - 1], points[index], node)) {
          throw new Error(
            `Return path ${path.name} (${path.d}) intersects node ${node.id} at ${node.x},${node.y}.`
          );
        }
      }
    }
  }
}

/** Loop-back labels (each centered on its own stub) must not overlap one another. */
function expectReturnLabelsDoNotOverlap(layout: LayoutedFlow): void {
  const labeled = layout.edges.filter((edge) => edge.kind === 'loop-back' && edge.label);
  const rects = labeled.map((edge) => {
    const { width, height } = measureEdgeLabel(edge.label!);
    return {
      name: `${edge.from}->${edge.to}`,
      left: edge.labelX - width / 2,
      right: edge.labelX + width / 2,
      top: edge.labelY - height / 2,
      bottom: edge.labelY + height / 2,
    };
  });
  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) {
      const a = rects[i];
      const b = rects[j];
      const overlaps = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      if (overlaps) {
        throw new Error(`Return labels ${a.name} and ${b.name} overlap.`);
      }
    }
  }
}

function expectNodesDoNotOverlap(layout: LayoutedFlow): void {
  for (let leftIndex = 0; leftIndex < layout.nodes.length; leftIndex += 1) {
    const left = layout.nodes[leftIndex];
    for (let rightIndex = leftIndex + 1; rightIndex < layout.nodes.length; rightIndex += 1) {
      const right = layout.nodes[rightIndex];
      const overlaps =
        left.x - left.width / 2 < right.x + right.width / 2 &&
        right.x - right.width / 2 < left.x + left.width / 2 &&
        left.y < right.y + right.height &&
        right.y < left.y + left.height;
      expect(overlaps).toBe(false);
    }
  }
}

function expectNoCollinearSegmentOverlap(leftPath: string, rightPath: string): void {
  const left = pathPoints(leftPath);
  const right = pathPoints(rightPath);
  for (let leftIndex = 1; leftIndex < left.length; leftIndex += 1) {
    const a = left[leftIndex - 1];
    const b = left[leftIndex];
    for (let rightIndex = 1; rightIndex < right.length; rightIndex += 1) {
      const c = right[rightIndex - 1];
      const d = right[rightIndex];
      const overlap =
        a.x === b.x && c.x === d.x && a.x === c.x
          ? Math.max(Math.min(a.y, b.y), Math.min(c.y, d.y)) <
            Math.min(Math.max(a.y, b.y), Math.max(c.y, d.y))
          : a.y === b.y && c.y === d.y && a.y === c.y
            ? Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x)) <
              Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x))
            : false;
      expect(overlap).toBe(false);
    }
  }
}

function linearFlow(): IntentFlow {
  return {
    flowLabel: 'Linear',
    nodes: [
      { id: 'start', label: 'Start', type: 'start' },
      { id: 'work', label: 'Work', type: 'process' },
      { id: 'end', label: 'End', type: 'end' },
    ],
    edges: [
      { from: 'start', to: 'work' },
      { from: 'work', to: 'end' },
    ],
  };
}

function decisionMergeFlow(): IntentFlow {
  return {
    flowLabel: 'Decision merge',
    nodes: [
      { id: 'start', label: 'Start', type: 'start' },
      { id: 'decision', label: 'Choose', type: 'decision' },
      { id: 'short', label: 'Short path', type: 'process' },
      { id: 'long-a', label: 'Long path A', type: 'process' },
      { id: 'long-b', label: 'Long path B', type: 'process' },
      { id: 'end', label: 'Flow Complete', type: 'end' },
    ],
    edges: [
      { from: 'start', to: 'decision' },
      { from: 'decision', to: 'short', kind: 'branch', label: 'Short' },
      { from: 'decision', to: 'long-a', kind: 'branch', label: 'Long' },
      { from: 'short', to: 'end' },
      { from: 'long-a', to: 'long-b' },
      { from: 'long-b', to: 'end' },
    ],
  };
}

function loopDecisionDirectMergeFlow(): IntentFlow {
  return {
    flowLabel: 'Loop exits directly into Decision merge',
    nodes: [
      { id: 'start', label: 'Start', type: 'start' },
      { id: 'decision', label: 'Has Contacts?', type: 'decision' },
      { id: 'personalized', label: 'Send Personalized Email', type: 'process' },
      { id: 'general', label: 'Send General Email', type: 'process' },
      { id: 'loop', label: 'Loop Through Contacts', type: 'loop' },
      { id: 'body', label: 'Mark Contact Registered', type: 'process' },
      { id: 'merge', label: 'Complete', type: 'end' },
    ],
    edges: [
      { from: 'start', to: 'decision' },
      { from: 'decision', to: 'personalized', kind: 'branch', label: 'Has Contacts' },
      { from: 'decision', to: 'general', kind: 'branch', label: 'No Contacts' },
      { from: 'personalized', to: 'loop' },
      { from: 'general', to: 'merge' },
      { from: 'loop', to: 'body' },
      { from: 'loop', to: 'merge', label: 'All Contacts Processed' },
      { from: 'body', to: 'loop', kind: 'loop-back' },
    ],
  };
}

describe('computeIntentFlowLayout — Flow Builder structure', () => {
  it('lays out a next path as one centered top-to-bottom sequence', () => {
    const layout = layoutValid(linearFlow());
    const nodes = byId(layout);
    expect(nodes.get('start')!.x).toBeCloseTo(nodes.get('work')!.x);
    expect(nodes.get('work')!.x).toBeCloseTo(nodes.get('end')!.x);
    expect(nodes.get('start')!.y).toBeLessThan(nodes.get('work')!.y);
    expect(nodes.get('work')!.y).toBeLessThan(nodes.get('end')!.y);
    layout.edges.forEach((edge) => expectOrthogonal(edge.d));
  });

  it('fans decision outcomes out in payload order and centers the decision above them', () => {
    const layout = layoutValid(decisionMergeFlow());
    const nodes = byId(layout);
    expect(nodes.get('short')!.x).toBeLessThan(nodes.get('long-a')!.x);
    expect(nodes.get('decision')!.x).toBeCloseTo(
      (nodes.get('short')!.x + nodes.get('long-a')!.x) / 2
    );
    for (const edge of layout.edges.filter((candidate) => candidate.from === 'decision')) {
      expect(edge.labelX).toBeCloseTo(nodes.get(edge.to)!.x);
      const points = pathPoints(edge.d);
      const horizontalSegmentYs = points
        .slice(1)
        .flatMap((point, index) =>
          point.y === points[index].y && point.x !== points[index].x ? [point.y] : []
        );
      expect(horizontalSegmentYs).not.toContain(edge.labelY);
    }
  });

  it('places a shared continuation below the complete branch region on the decision centerline', () => {
    const layout = layoutValid(decisionMergeFlow());
    const nodes = byId(layout);
    const end = nodes.get('end')!;
    expect(end.x).toBeCloseTo(nodes.get('decision')!.x);
    expect(end.y).toBeGreaterThan(nodes.get('short')!.y + nodes.get('short')!.height);
    expect(end.y).toBeGreaterThan(nodes.get('long-b')!.y + nodes.get('long-b')!.height);

    const incoming = layout.edges.filter((edge) => edge.to === 'end');
    expect(incoming).toHaveLength(2);
    expect(new Set(incoming.map((edge) => `${edge.endX},${edge.endY}`)).size).toBe(1);
    const topTrunks = layout.trunks.filter(
      (trunk) => trunk.nodeId === 'end' && trunk.face === 'top'
    );
    expect(topTrunks).toHaveLength(1);
  });

  it('keeps independently terminating decision outcomes separate', () => {
    const layout = layoutValid({
      flowLabel: 'Terminal outcomes',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'decision', label: 'Choose', type: 'decision' },
        { id: 'yes', label: 'Yes end', type: 'end' },
        { id: 'no', label: 'No end', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'decision' },
        { from: 'decision', to: 'yes', kind: 'branch', label: 'Yes' },
        { from: 'decision', to: 'no', kind: 'branch', label: 'No' },
      ],
    });
    const nodes = byId(layout);
    expect(nodes.get('yes')!.x).not.toBe(nodes.get('no')!.x);
    expect(nodes.get('yes')!.y).toBe(nodes.get('no')!.y);
  });

  it('renders distinct empty outcomes into one shared merge continuation', () => {
    const layout = layoutValid({
      flowLabel: 'Empty outcomes',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'decision', label: 'Choose', type: 'decision' },
        { id: 'end', label: 'Complete', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'decision' },
        { from: 'decision', to: 'end', kind: 'branch', label: 'Yes' },
        { from: 'decision', to: 'end', kind: 'branch', label: 'No' },
      ],
    });
    const outcomes = layout.edges.filter((edge) => edge.from === 'decision');
    expect(outcomes).toHaveLength(2);
    expect(new Set(outcomes.map((edge) => `${edge.endX},${edge.endY}`)).size).toBe(1);
    expect(
      layout.trunks.filter((trunk) => trunk.nodeId === 'end' && trunk.face === 'top')
    ).toHaveLength(1);
  });

  it('nests a decision inside an outcome without overlapping its sibling region', () => {
    const layout = layoutValid({
      flowLabel: 'Nested decisions',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'outer', label: 'Outer', type: 'decision' },
        { id: 'inner', label: 'Inner', type: 'decision' },
        { id: 'right', label: 'Right', type: 'process' },
        { id: 'inner-a', label: 'Inner A', type: 'process' },
        { id: 'inner-b', label: 'Inner B', type: 'process' },
        { id: 'merge', label: 'Complete', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'outer' },
        { from: 'outer', to: 'inner', kind: 'branch', label: 'Left' },
        { from: 'outer', to: 'right', kind: 'branch', label: 'Right' },
        { from: 'inner', to: 'inner-a', kind: 'branch', label: 'A' },
        { from: 'inner', to: 'inner-b', kind: 'branch', label: 'B' },
        { from: 'inner-a', to: 'merge' },
        { from: 'inner-b', to: 'merge' },
        { from: 'right', to: 'merge' },
      ],
    });
    const nodes = byId(layout);
    expect(nodes.get('inner-a')!.x).toBeLessThan(nodes.get('inner-b')!.x);
    expect(nodes.get('inner-b')!.x).toBeLessThan(nodes.get('right')!.x);
    expect(nodes.get('merge')!.x).toBeCloseTo(nodes.get('outer')!.x);
  });

  it('lays out a process fault path to the right of its normal continuation', () => {
    const layout = layoutValid({
      flowLabel: 'Fault path',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'work', label: 'Work', type: 'process' },
        { id: 'done', label: 'Done', type: 'end' },
        { id: 'fault', label: 'Fault', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'work' },
        { from: 'work', to: 'done' },
        { from: 'work', to: 'fault', kind: 'fault', label: 'Fault' },
      ],
    });
    const nodes = byId(layout);
    expect(nodes.get('fault')!.x).toBeGreaterThan(nodes.get('done')!.x);
    expect(nodes.get('fault')!.y).toBe(nodes.get('done')!.y);
    const faultEdge = layout.edges.find((edge) => edge.kind === 'fault')!;
    expect(faultEdge.labelY).toBeCloseTo(nodes.get('work')!.y + nodes.get('work')!.height / 2);
    expect(faultEdge.labelX).toBeGreaterThan(nodes.get('work')!.x + CARD_WIDTH / 2);
  });

  it('reserves complete fault subtrees before a Decision merge and inherits fault styling', () => {
    const layout = layoutValid({
      flowLabel: 'Parallel fault regions',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'decision', label: 'Has Contact?', type: 'decision' },
        { id: 'personalized', label: 'Send Personalized Email', type: 'process' },
        { id: 'general', label: 'Send General Email', type: 'process' },
        { id: 'personalized-fault', label: 'Show Personalized Fault', type: 'process' },
        { id: 'general-fault', label: 'Show General Fault', type: 'process' },
        { id: 'personalized-fault-end', label: 'Personalized Fault Complete', type: 'end' },
        { id: 'general-fault-end', label: 'General Fault Complete', type: 'end' },
        { id: 'loop', label: 'Loop Through Contacts', type: 'loop' },
        { id: 'body', label: 'Update Contact', type: 'process' },
        { id: 'done', label: 'Flow Complete', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'decision' },
        { from: 'decision', to: 'personalized', kind: 'branch', label: 'Has Contact' },
        { from: 'decision', to: 'general', kind: 'branch', label: 'No Contact' },
        { from: 'personalized', to: 'loop' },
        { from: 'personalized', to: 'personalized-fault', kind: 'fault', label: 'Fault' },
        { from: 'personalized-fault', to: 'personalized-fault-end' },
        { from: 'general', to: 'loop' },
        { from: 'general', to: 'general-fault', kind: 'fault', label: 'Fault' },
        { from: 'general-fault', to: 'general-fault-end' },
        { from: 'loop', to: 'body', label: 'For Each' },
        { from: 'loop', to: 'done', label: 'After Last' },
        { from: 'body', to: 'loop', kind: 'loop-back', label: 'Next Item' },
      ],
    });
    const nodes = byId(layout);
    const loop = nodes.get('loop')!;
    for (const faultEndId of ['personalized-fault-end', 'general-fault-end']) {
      const faultEnd = nodes.get(faultEndId)!;
      expect(loop.y).toBeGreaterThan(faultEnd.y + faultEnd.height);
    }
    expectNodesDoNotOverlap(layout);
    expectPathsClearUnrelatedCards(layout);

    for (const [from, to] of [
      ['personalized', 'personalized-fault'],
      ['personalized-fault', 'personalized-fault-end'],
      ['general', 'general-fault'],
      ['general-fault', 'general-fault-end'],
    ]) {
      expect(layout.edges.find((edge) => edge.from === from && edge.to === to)?.isFaultPath).toBe(
        true
      );
    }
    expect(
      layout.edges.find((edge) => edge.from === 'personalized' && edge.to === 'loop')
    ).toMatchObject({ isFaultPath: false });
    expect(
      layout.trunks.filter((trunk) =>
        [
          'personalized-fault',
          'personalized-fault-end',
          'general-fault',
          'general-fault-end',
        ].includes(trunk.nodeId)
      )
    ).toEqual(expect.arrayContaining([expect.objectContaining({ isFaultPath: true })]));
  });

  it('keeps every fault connector styled when independent fault paths share one end', () => {
    const flow: IntentFlow = {
      flowLabel: 'Shared fault end',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'decision', label: 'Choose Path', type: 'decision' },
        { id: 'left', label: 'Left Work', type: 'process' },
        { id: 'right', label: 'Right Work', type: 'process' },
        { id: 'left-fault', label: 'Left Fault Screen', type: 'process' },
        { id: 'right-fault', label: 'Right Fault Screen', type: 'process' },
        { id: 'done', label: 'Done', type: 'end' },
        { id: 'fault-end', label: 'Fault End', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'decision' },
        { from: 'decision', to: 'left', kind: 'branch', label: 'Left' },
        { from: 'decision', to: 'right', kind: 'branch', label: 'Right' },
        { from: 'left', to: 'done' },
        { from: 'left', to: 'left-fault', kind: 'fault', label: 'Fault' },
        { from: 'left-fault', to: 'fault-end' },
        { from: 'right', to: 'done' },
        { from: 'right', to: 'right-fault', kind: 'fault', label: 'Fault' },
        { from: 'right-fault', to: 'fault-end' },
      ],
    };
    const analysis = analyzeFlowBuilderGraph(flow);
    const sharedEndIndexes = flow.edges
      .map((edge, index) => ({ edge, index }))
      .filter(({ edge }) => edge.to === 'fault-end')
      .map(({ index }) => index);
    expect(sharedEndIndexes).toHaveLength(2);
    expect(sharedEndIndexes.every((index) => analysis.faultPathEdgeIndexes.has(index))).toBe(true);
    expect(
      sharedEndIndexes.filter((index) => analysis.roleByEdgeIndex.get(index) === 'go-to')
    ).toHaveLength(1);

    const layout = layoutValid(flow);
    const sharedEndEdges = layout.edges.filter((edge) => edge.to === 'fault-end');
    expect(sharedEndEdges).toHaveLength(2);
    expect(sharedEndEdges.every((edge) => edge.isFaultPath)).toBe(true);
    expect(sharedEndEdges.filter((edge) => edge.usesOwnTargetArrow)).toHaveLength(1);
    expect(
      layout.trunks.find((trunk) => trunk.nodeId === 'fault-end' && trunk.face === 'top')
    ).toMatchObject({ isFaultPath: true });
    expectNodesDoNotOverlap(layout);
    expectPathsClearUnrelatedCards(layout);
  });

  it('accumulates faults from one normal path into separate right-side regions', () => {
    const layout = layoutValid({
      flowLabel: 'Accumulated fault regions',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'first', label: 'First', type: 'process' },
        { id: 'second', label: 'Second', type: 'process' },
        { id: 'done', label: 'Done', type: 'end' },
        { id: 'first-fault', label: 'First Fault', type: 'end' },
        { id: 'second-fault', label: 'Second Fault', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'first' },
        { from: 'first', to: 'second' },
        { from: 'first', to: 'first-fault', kind: 'fault' },
        { from: 'second', to: 'done' },
        { from: 'second', to: 'second-fault', kind: 'fault' },
      ],
    });
    const nodes = byId(layout);
    expect(nodes.get('second-fault')!.x).toBeGreaterThan(nodes.get('second')!.x);
    expect(nodes.get('first-fault')!.x).toBeGreaterThan(nodes.get('second-fault')!.x);
    expectNodesDoNotOverlap(layout);
    expectPathsClearUnrelatedCards(layout);
  });

  it('measures a nested Decision as part of its enclosing fault region', () => {
    const layout = layoutValid({
      flowLabel: 'Decision in fault region',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'work', label: 'Work', type: 'process' },
        { id: 'done', label: 'Done', type: 'end' },
        { id: 'fault-choice', label: 'Choose Fault Handler', type: 'decision' },
        { id: 'fault-a', label: 'Fault A', type: 'process' },
        { id: 'fault-b', label: 'Fault B', type: 'process' },
        { id: 'fault-end', label: 'Fault Complete', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'work' },
        { from: 'work', to: 'done' },
        { from: 'work', to: 'fault-choice', kind: 'fault' },
        { from: 'fault-choice', to: 'fault-a', kind: 'branch', label: 'A' },
        { from: 'fault-choice', to: 'fault-b', kind: 'branch', label: 'B' },
        { from: 'fault-a', to: 'fault-end' },
        { from: 'fault-b', to: 'fault-end' },
      ],
    });
    const nodes = byId(layout);
    expect(nodes.get('done')!.x + CARD_WIDTH / 2).toBeLessThan(
      Math.min(nodes.get('fault-a')!.x, nodes.get('fault-b')!.x) - CARD_WIDTH / 2
    );
    for (const edge of layout.edges.filter((candidate) => candidate.from !== 'start')) {
      expect(edge.isFaultPath).toBe(edge.from !== 'work' || edge.to !== 'done');
    }
    expectNodesDoNotOverlap(layout);
    expectPathsClearUnrelatedCards(layout);
  });

  it('pushes a loop After Last path below a fault subtree inside For Each', () => {
    const layout = layoutValid({
      flowLabel: 'Fault in loop body',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'work', label: 'Work', type: 'process' },
        { id: 'fault', label: 'Handle Fault', type: 'process' },
        { id: 'fault-end', label: 'Fault Complete', type: 'end' },
        { id: 'done', label: 'Done', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'loop' },
        { from: 'loop', to: 'work', label: 'For Each' },
        { from: 'loop', to: 'done', label: 'After Last' },
        { from: 'work', to: 'loop', kind: 'loop-back' },
        { from: 'work', to: 'fault', kind: 'fault' },
        { from: 'fault', to: 'fault-end' },
      ],
    });
    const nodes = byId(layout);
    expect(nodes.get('done')!.y).toBeGreaterThan(
      nodes.get('fault-end')!.y + nodes.get('fault-end')!.height
    );
    expect(
      layout.edges.find((edge) => edge.from === 'fault' && edge.to === 'fault-end')
    ).toMatchObject({ isFaultPath: true });
    expect(layout.edges.find((edge) => edge.kind === 'loop-back')).toMatchObject({
      isFaultPath: false,
    });
    expectNodesDoNotOverlap(layout);
    expectPathsClearUnrelatedCards(layout);
  });

  it('inherits fault context through a nested collection loop', () => {
    const layout = layoutValid({
      flowLabel: 'Loop in fault region',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'work', label: 'Work', type: 'process' },
        { id: 'done', label: 'Done', type: 'end' },
        { id: 'fault-loop', label: 'Fault Loop', type: 'loop' },
        { id: 'fault-body', label: 'Fault Body', type: 'process' },
        { id: 'fault-end', label: 'Fault Complete', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'work' },
        { from: 'work', to: 'done' },
        { from: 'work', to: 'fault-loop', kind: 'fault' },
        { from: 'fault-loop', to: 'fault-body', label: 'For Each' },
        { from: 'fault-loop', to: 'fault-end', label: 'After Last' },
        { from: 'fault-body', to: 'fault-loop', kind: 'loop-back' },
      ],
    });
    for (const edge of layout.edges.filter((candidate) => candidate.from.startsWith('fault'))) {
      expect(edge.isFaultPath).toBe(true);
    }
    expect(
      layout.edges.find((edge) => edge.from === 'work' && edge.to === 'fault-loop')
    ).toMatchObject({ isFaultPath: true });
    expect(layout.edges.find((edge) => edge.from === 'work' && edge.to === 'done')).toMatchObject({
      isFaultPath: false,
    });
    expectNodesDoNotOverlap(layout);
    expectPathsClearUnrelatedCards(layout);
  });

  it('keeps After Last on the mainline and the For Each body in a side region', () => {
    const layout = layoutValid({
      flowLabel: 'Collection loop',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'body', label: 'Body', type: 'process' },
        { id: 'done', label: 'Done', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'loop' },
        { from: 'loop', to: 'body' },
        { from: 'loop', to: 'done' },
        { from: 'body', to: 'loop', kind: 'loop-back', label: 'Next Item' },
      ],
    });
    const nodes = byId(layout);
    expect(nodes.get('body')!.x).toBeLessThan(nodes.get('loop')!.x);
    expect(nodes.get('body')!.x).toBeCloseTo(nodes.get('loop')!.x - LOOP_BRANCH_OFFSET);
    expect(nodes.get('done')!.x).toBeCloseTo(nodes.get('loop')!.x);
    expect(nodes.get('done')!.y).toBeGreaterThan(nodes.get('body')!.y + nodes.get('body')!.height);
    const loopBack = layout.edges.find((edge) => edge.kind === 'loop-back')!;
    expect(loopBack.endY).toBe(nodes.get('loop')!.y + nodes.get('loop')!.height / 2);
    const loopBackPoints = pathPoints(loopBack.d);
    expect(Math.min(...loopBackPoints.map((point) => point.y))).toBe(loopBack.endY);
    expect(Math.min(...loopBackPoints.map((point) => point.x))).toBeCloseTo(
      nodes.get('body')!.x - CARD_WIDTH / 2 - LOOP_CONNECTOR_CLEARANCE
    );
    const afterLast = layout.edges.find((edge) => edge.from === 'loop' && edge.to === 'done')!;
    expect(layout.edges.find((edge) => edge.from === 'loop' && edge.to === 'body')?.label).toBe(
      'For Each'
    );
    expect(afterLast.label).toBe('After Last');
    expect(Math.max(...pathPoints(afterLast.d).map((point) => point.x))).toBeGreaterThan(
      nodes.get('body')!.x + CARD_WIDTH / 2
    );
    expectOrthogonal(loopBack.d);
  });

  it('uses one payload label per loop connector instead of its fallback', () => {
    const layout = layoutValid({
      flowLabel: 'Custom loop labels',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'body', label: 'Body', type: 'process' },
        { id: 'done', label: 'Done', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'loop' },
        { from: 'loop', to: 'body', label: 'Each Contact' },
        { from: 'loop', to: 'done', label: 'All Contacts Processed' },
        { from: 'body', to: 'loop', kind: 'loop-back' },
      ],
    });
    const nodes = byId(layout);
    const loopEdges = layout.edges.filter((edge) => edge.from === 'loop');
    expect(loopEdges.map((edge) => edge.label).sort()).toEqual([
      'All Contacts Processed',
      'Each Contact',
    ]);
    const forEach = loopEdges.find((edge) => edge.to === 'body')!;
    const afterLast = loopEdges.find((edge) => edge.to === 'done')!;
    expect(forEach.labelX).toBeCloseTo(nodes.get('body')!.x);
    expect(afterLast.labelX).toBeCloseTo(
      Math.max(...pathPoints(afterLast.d).map((point) => point.x))
    );
    const eachHalfWidth = measureEdgeLabel(forEach.label as string).width / 2;
    const afterHalfWidth = measureEdgeLabel(afterLast.label as string).width / 2;
    expect(afterLast.labelX - forEach.labelX).toBeGreaterThanOrEqual(
      eachHalfWidth + EDGE_LABEL_GAP + afterHalfWidth
    );
    for (const edge of loopEdges) {
      const points = pathPoints(edge.d);
      const horizontalSegmentYs = points
        .slice(1)
        .flatMap((point, index) =>
          point.y === points[index].y && point.x !== points[index].x ? [point.y] : []
        );
      expect(horizontalSegmentYs).not.toContain(edge.labelY);
    }
  });

  it('measures a branching For Each subtree before routing Loop Back and After Last', () => {
    const layout = layoutValid({
      flowLabel: 'Branching loop body',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'choice', label: 'Choose', type: 'decision' },
        { id: 'left', label: 'Left', type: 'process' },
        { id: 'right', label: 'Right', type: 'process' },
        { id: 'tail', label: 'Tail', type: 'process' },
        { id: 'done', label: 'Done', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'loop' },
        { from: 'loop', to: 'choice', label: 'For Each' },
        { from: 'loop', to: 'done', label: 'After Last' },
        { from: 'choice', to: 'left', kind: 'branch', label: 'Left' },
        { from: 'choice', to: 'right', kind: 'branch', label: 'Right' },
        { from: 'left', to: 'tail' },
        { from: 'right', to: 'tail' },
        { from: 'tail', to: 'loop', kind: 'loop-back', label: 'Next Item' },
      ],
    });
    const nodes = byId(layout);
    const bodyNodes = ['choice', 'left', 'right', 'tail'].map((id) => nodes.get(id)!);
    const bodyLeft = Math.min(...bodyNodes.map((node) => node.x - node.width / 2));
    const bodyRight = Math.max(...bodyNodes.map((node) => node.x + node.width / 2));
    const loopBack = layout.edges.find((edge) => edge.kind === 'loop-back')!;
    const afterLast = layout.edges.find((edge) => edge.from === 'loop' && edge.to === 'done')!;
    expect(Math.min(...pathPoints(loopBack.d).map((point) => point.x))).toBeCloseTo(
      bodyLeft - LOOP_CONNECTOR_CLEARANCE
    );
    expect(Math.min(...pathPoints(loopBack.d).map((point) => point.y))).toBe(loopBack.endY);
    expect(Math.max(...pathPoints(afterLast.d).map((point) => point.x))).toBeCloseTo(
      Math.max(nodes.get('loop')!.x + CARD_WIDTH / 2, bodyRight) + LOOP_CONNECTOR_CLEARANCE
    );
    expect(nodes.get('done')!.y).toBeGreaterThan(nodes.get('tail')!.y);
  });

  it.each([false, true])(
    'joins three returns on one rail (different depths: %s)',
    (differentDepths) => {
      const flow: IntentFlow = {
        flowLabel: 'Three returns',
        nodes: [
          { id: 'start', label: 'Start', type: 'start' },
          { id: 'loop', label: 'Loop', type: 'loop' },
          { id: 'choose', label: 'Choose', type: 'decision' },
          { id: 'a', label: 'A', type: 'process' },
          { id: 'b', label: 'B', type: 'process' },
          { id: 'c', label: 'C', type: 'process' },
          { id: 'done', label: 'Done', type: 'end' },
        ],
        edges: [
          { from: 'start', to: 'loop' },
          { from: 'loop', to: 'choose', label: 'For Each' },
          { from: 'loop', to: 'done', label: 'After Last' },
          { from: 'choose', to: 'a', kind: 'branch', label: 'A' },
          { from: 'choose', to: 'b', kind: 'branch', label: 'B' },
          { from: 'choose', to: 'c', kind: 'branch', label: 'C' },
          { from: 'a', to: 'loop', kind: 'loop-back', label: 'Next A' },
          { from: 'b', to: 'loop', kind: 'loop-back', label: 'Next B' },
          { from: 'c', to: 'loop', kind: 'loop-back', label: 'Next C' },
        ],
      };
      if (differentDepths) {
        flow.nodes.push(
          { id: 'inner-choice', label: 'Inner choice', type: 'decision' },
          { id: 'extra', label: 'Extra step', type: 'process' }
        );
        flow.edges[4] = { from: 'choose', to: 'inner-choice', kind: 'branch', label: 'Other' };
        flow.edges[5] = { from: 'inner-choice', to: 'b', kind: 'branch', label: 'B' };
        flow.edges.push(
          { from: 'inner-choice', to: 'extra', kind: 'branch', label: 'C' },
          { from: 'extra', to: 'c' }
        );
      }
      const layout = layoutValid(flow);
      const nodes = byId(layout);
      const returns = layout.edges.filter((edge) => edge.kind === 'loop-back');
      expect(returns).toHaveLength(3);
      const rails = layout.trunks.filter(
        (trunk) => trunk.nodeId === 'loop' && trunk.face === 'left'
      );
      expect(rails).toHaveLength(1);
      const rail = pathPoints(rails[0].d);
      expect(rail[0].x).toBe(Math.max(...returns.map((edge) => nodes.get(edge.from)!.x)));
      for (const edge of returns) {
        const points = pathPoints(edge.d);
        expect(points).toHaveLength(2);
        expect(points[1]).toEqual({ x: nodes.get(edge.from)!.x, y: rail[0].y });
        expect(rail[0].y).toBeGreaterThan(edge.startY);
        expect(edge.usesOwnTargetArrow).toBeFalsy();
        expectOrthogonal(edge.d);
      }
      if (differentDepths) {
        expect(nodes.get('a')!.y).toBeLessThan(nodes.get('b')!.y);
        expect(nodes.get('b')!.y).toBeLessThan(nodes.get('c')!.y);
      }
      expectOrthogonal(rails[0].d);
      expectNodesDoNotOverlap(layout);
      expectPathsClearUnrelatedCards(layout);
      expectReturnStubsAndRailsClearCards(layout);
    }
  );

  it.each([
    { nested: false, leftHeight: 200, rightHeight: 100 },
    { nested: false, leftHeight: 100, rightHeight: 200 },
    { nested: false, leftHeight: 48, rightHeight: 48 },
    { nested: true, leftHeight: 200, rightHeight: 100 },
    { nested: true, leftHeight: 100, rightHeight: 200 },
    { nested: true, leftHeight: 48, rightHeight: 48 },
  ])(
    'keeps the shared rail clear of loop connector horizontals: %j',
    ({ nested, leftHeight, rightHeight }) => {
      const flow: IntentFlow = {
        flowLabel: 'Multiple loop returns',
        nodes: [
          { id: 'start', label: 'Start', type: 'start' },
          { id: 'loop', label: 'Loop', type: 'loop' },
          { id: 'choose', label: 'Choose', type: 'decision' },
          { id: 'left', label: 'Left', type: 'process' },
          { id: 'right', label: 'Right', type: 'process' },
          { id: 'done', label: 'Done', type: 'end' },
        ],
        edges: [
          { from: 'start', to: 'loop' },
          { from: 'loop', to: 'choose', label: 'For Each' },
          { from: 'loop', to: 'done', label: 'After Last' },
          { from: 'choose', to: 'left', label: 'Yes', kind: 'branch' },
          { from: 'choose', to: 'right', label: 'No', kind: 'branch' },
          { from: 'left', to: 'loop', kind: 'loop-back', label: 'Next left' },
          { from: 'right', to: 'loop', kind: 'loop-back', label: 'Next right' },
        ],
      };
      if (nested) {
        flow.nodes.push(
          { id: 'outer', label: 'Outer', type: 'loop' },
          { id: 'tail', label: 'Tail', type: 'process' },
          { id: 'other', label: 'Other', type: 'process' },
          { id: 'outer-choice', label: 'Outer choice', type: 'decision' }
        );
        flow.edges[0] = { from: 'start', to: 'outer' };
        flow.edges[2] = { from: 'loop', to: 'tail', label: 'After Last' };
        flow.edges.push(
          { from: 'outer', to: 'outer-choice', label: 'For Each' },
          { from: 'outer', to: 'done', label: 'After Last' },
          { from: 'outer-choice', to: 'loop', label: 'Yes', kind: 'branch' },
          { from: 'outer-choice', to: 'other', label: 'No', kind: 'branch' },
          { from: 'tail', to: 'outer', kind: 'loop-back', label: 'Next account' },
          { from: 'other', to: 'outer', kind: 'loop-back', label: 'Skip account' }
        );
      }
      const layout = layoutValid(
        flow,
        new Map([
          ['left', leftHeight],
          ['right', rightHeight],
        ])
      );
      const nodes = byId(layout);
      for (const loopId of nested ? ['loop', 'outer'] : ['loop']) {
        const returns = layout.edges.filter(
          (edge) => edge.kind === 'loop-back' && edge.to === loopId
        );
        const rails = layout.trunks.filter(
          (trunk) => trunk.nodeId === loopId && trunk.face === 'left'
        );
        expect(rails).toHaveLength(1);
        const rail = pathPoints(rails[0].d);
        const loopIds = new Set(
          layout.nodes.filter((node) => node.type === 'loop').map((node) => node.id)
        );
        const otherConnectors = [
          ...layout.edges.filter((edge) => loopIds.has(edge.from) || edge.kind === 'loop-back'),
          ...layout.trunks.filter((trunk) => loopIds.has(trunk.nodeId) && trunk !== rails[0]),
        ];
        // Compare connector geometry, not just card clearance. In the nested case
        // this includes the inner After Last bus entering the outer body's tail.
        for (const connector of otherConnectors) {
          const points = pathPoints(connector.d);
          for (let index = 1; index < points.length; index += 1) {
            if (
              points[index - 1].y === points[index].y &&
              points[index - 1].x !== points[index].x
            ) {
              expect(Math.abs(points[index].y - rail[0].y)).toBeGreaterThanOrEqual(
                EDGE_NODE_CLEARANCE
              );
            }
          }
        }
        const target = nodes.get(loopId)!;
        expect(rail[rail.length - 1]).toEqual({
          x: target.x - target.width / 2,
          y: target.y + target.height / 2,
        });
        for (const edge of returns) {
          const points = pathPoints(edge.d);
          expect(points).toHaveLength(2);
          expect(points[1]).toEqual({ x: nodes.get(edge.from)!.x, y: rail[0].y });
          expect(rail[0].y).toBeGreaterThan(nodes.get(edge.from)!.y + nodes.get(edge.from)!.height);
          expect(edge.usesOwnTargetArrow).toBeFalsy();
          if (edge.label) {
            const metrics = measureEdgeLabel(edge.label);
            const top = edge.labelY - metrics.height / 2;
            const bottom = edge.labelY + metrics.height / 2;
            expect(top - edge.startY).toBeGreaterThanOrEqual(EDGE_NODE_CLEARANCE);
            expect(rail[0].y - bottom).toBeGreaterThanOrEqual(EDGE_NODE_CLEARANCE);
            for (const node of layout.nodes) {
              const overlaps =
                edge.labelX + metrics.width / 2 > node.x - node.width / 2 &&
                edge.labelX - metrics.width / 2 < node.x + node.width / 2 &&
                bottom > node.y &&
                top < node.y + node.height;
              expect(overlaps).toBe(false);
            }
            const afterLast = layout.edges.find(
              (candidate) => candidate.from === loopId && candidate.label === 'After Last'
            )!;
            const afterLastPoints = pathPoints(afterLast.d);
            const busY = afterLastPoints[afterLastPoints.length - 1].y;
            expect(busY - bottom).toBeGreaterThanOrEqual(EDGE_NODE_CLEARANCE);
          }
          expectOrthogonal(edge.d);
        }
        expectOrthogonal(rails[0].d);
      }
      if (nested) {
        const inner = pathPoints(
          layout.trunks.find((trunk) => trunk.nodeId === 'loop' && trunk.face === 'left')!.d
        );
        const outer = pathPoints(
          layout.trunks.find((trunk) => trunk.nodeId === 'outer' && trunk.face === 'left')!.d
        );
        expect(outer[1].x).toBeLessThan(inner[1].x);
        expect(outer[0].y).toBeGreaterThan(inner[0].y);
      }
      expectNodesDoNotOverlap(layout);
      expectPathsClearUnrelatedCards(layout);
      expectReturnStubsAndRailsClearCards(layout);
    }
  );

  it('keeps return stubs and the rail clear of cards in sibling decision columns', () => {
    // Returns from upper rows (early, p) drop to the shared rail below a lower merge/late chain.
    const flow: IntentFlow = {
      flowLabel: 'Stub vs lower merge',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'choose', label: 'Choose', type: 'decision' },
        { id: 'early', label: 'Early', type: 'process' },
        { id: 'inner', label: 'Inner', type: 'decision' },
        { id: 'p', label: 'P', type: 'process' },
        { id: 'q', label: 'Q', type: 'process' },
        { id: 'mid', label: 'Mid', type: 'process' },
        { id: 'merge', label: 'Merge', type: 'process' },
        { id: 'late', label: 'Late', type: 'process' },
        { id: 'done', label: 'Done', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'loop' },
        { from: 'loop', to: 'choose', label: 'For Each' },
        { from: 'loop', to: 'done', label: 'After Last' },
        { from: 'choose', to: 'early', kind: 'branch', label: 'A' },
        { from: 'choose', to: 'inner', kind: 'branch', label: 'B' },
        { from: 'inner', to: 'p', kind: 'branch', label: 'P' },
        { from: 'inner', to: 'mid', kind: 'branch', label: 'M' },
        { from: 'inner', to: 'q', kind: 'branch', label: 'Q' },
        { from: 'early', to: 'loop', kind: 'loop-back', label: 'Next early' },
        { from: 'p', to: 'loop', kind: 'loop-back', label: 'Next P' },
        { from: 'mid', to: 'merge' },
        { from: 'q', to: 'merge' },
        { from: 'merge', to: 'late' },
        { from: 'late', to: 'loop', kind: 'loop-back', label: 'Next late' },
      ],
    };
    const layout = layoutValid(flow);
    expectNodesDoNotOverlap(layout);
    expectReturnStubsAndRailsClearCards(layout);
  });

  it('keeps a stub clear of a same-column fault successor below its source', () => {
    // `gate` returns to the loop AND has a fault path continuing down to `handler -> after`,
    // which also return. A return source's normal next path is not part of the loop body
    // (the body ends at a return source), so a fault path is the supported same-column shape.
    const layout = layoutValid({
      flowLabel: 'Same-column fault successor',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'gate', label: 'Gate', type: 'process' },
        { id: 'handler', label: 'Handler', type: 'process' },
        { id: 'after', label: 'After', type: 'process' },
        { id: 'done', label: 'Done', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'loop' },
        { from: 'loop', to: 'gate', label: 'For Each' },
        { from: 'loop', to: 'done', label: 'After Last' },
        { from: 'gate', to: 'handler', kind: 'fault' },
        { from: 'handler', to: 'after' },
        { from: 'gate', to: 'loop', kind: 'loop-back', label: 'Next gate' },
        { from: 'after', to: 'loop', kind: 'loop-back', label: 'Next after' },
      ],
    });
    expectNodesDoNotOverlap(layout);
    expectReturnStubsAndRailsClearCards(layout);
  });

  it('keeps stubs clear when two returning sources share an x at different rows', () => {
    // `first` returns and also flows into `second` directly below it, which returns too.
    const layout = layoutValid({
      flowLabel: 'Shared x, different rows',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'first', label: 'First', type: 'decision' },
        { id: 'first-ret', label: 'First return', type: 'process' },
        { id: 'second', label: 'Second', type: 'process' },
        { id: 'third', label: 'Third', type: 'process' },
        { id: 'done', label: 'Done', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'loop' },
        { from: 'loop', to: 'first', label: 'For Each' },
        { from: 'loop', to: 'done', label: 'After Last' },
        { from: 'first', to: 'first-ret', kind: 'branch', label: 'A' },
        { from: 'first', to: 'second', kind: 'branch', label: 'B' },
        { from: 'second', to: 'third' },
        { from: 'first-ret', to: 'loop', kind: 'loop-back', label: 'Next A' },
        { from: 'second', to: 'loop', kind: 'loop-back', label: 'Next B' },
        { from: 'third', to: 'loop', kind: 'loop-back', label: 'Next C' },
      ],
    });
    const nodes = byId(layout);
    const stubXs = layout.edges
      .filter((edge) => edge.kind === 'loop-back')
      .map((edge) => nodes.get(edge.from)!.x);
    expect(new Set(stubXs).size).toBeLessThan(stubXs.length);
    expectNodesDoNotOverlap(layout);
    expectReturnStubsAndRailsClearCards(layout);
  });

  it.each([2, 3, 4])('keeps long return labels on adjacent stubs apart (%i returns)', (count) => {
    const longLabel = (name: string) => `${name} `.padEnd(60, 'x');
    const ids = Array.from({ length: count }, (_, index) => `r${index}`);
    const flow: IntentFlow = {
      flowLabel: 'Long return labels',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'choose', label: 'Choose', type: 'decision' },
        ...ids.map((id) => ({ id, label: id, type: 'process' as const })),
        { id: 'done', label: 'Done', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'loop' },
        { from: 'loop', to: 'choose', label: 'For Each' },
        { from: 'loop', to: 'done', label: 'After Last' },
        ...ids.map((id) => ({ from: 'choose', to: id, kind: 'branch' as const, label: id })),
        ...ids.map((id) => ({
          from: id,
          to: 'loop',
          kind: 'loop-back' as const,
          label: longLabel(id),
        })),
      ],
    };
    const layout = layoutValid(flow);
    expect(layout.edges.filter((edge) => edge.kind === 'loop-back')).toHaveLength(count);
    expectReturnLabelsDoNotOverlap(layout);
    expectReturnStubsAndRailsClearCards(layout);
  });

  it.each([false, true])('styles shared fault returns (loop in fault context: %s)', (allFault) => {
    const flow: IntentFlow = {
      flowLabel: 'Fault returns',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'work', label: 'Work', type: 'process' },
        { id: 'handler', label: 'Handle fault', type: 'process' },
        { id: 'done', label: 'Done', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'loop' },
        { from: 'loop', to: 'work', label: 'For Each' },
        { from: 'loop', to: 'done', label: 'After Last' },
        { from: 'work', to: 'loop', kind: 'loop-back' },
        { from: 'work', to: 'handler', kind: 'fault' },
        { from: 'handler', to: 'loop', kind: 'loop-back' },
      ],
    };
    if (allFault) {
      flow.nodes.push(
        { id: 'setup', label: 'Setup', type: 'process' },
        { id: 'finish', label: 'Finish', type: 'end' }
      );
      flow.edges[0] = { from: 'start', to: 'setup' };
      flow.edges.push(
        { from: 'setup', to: 'finish' },
        { from: 'setup', to: 'loop', kind: 'fault' }
      );
    }
    const layout = layoutValid(flow);
    const returns = layout.edges.filter((edge) => edge.kind === 'loop-back');
    expect(returns).toHaveLength(2);
    expect(returns.find((edge) => edge.from === 'work')!.isFaultPath).toBe(allFault);
    expect(returns.find((edge) => edge.from === 'handler')!.isFaultPath).toBe(true);
    const rails = layout.trunks.filter((trunk) => trunk.nodeId === 'loop' && trunk.face === 'left');
    expect(rails).toHaveLength(1);
    expect(rails[0].isFaultPath).toBe(allFault);
  });

  it('reserves distinct measured connector envelopes for nested loops', () => {
    const layout = layoutValid({
      flowLabel: 'Nested loops',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'outer', label: 'Outer Loop', type: 'loop' },
        { id: 'inner', label: 'Inner Loop', type: 'loop' },
        { id: 'work', label: 'Work', type: 'process' },
        { id: 'outer-tail', label: 'Outer Tail', type: 'process' },
        { id: 'done', label: 'Done', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'outer' },
        { from: 'outer', to: 'inner' },
        { from: 'outer', to: 'done' },
        { from: 'inner', to: 'work' },
        { from: 'inner', to: 'outer-tail' },
        { from: 'work', to: 'inner', kind: 'loop-back' },
        { from: 'outer-tail', to: 'outer', kind: 'loop-back' },
      ],
    });
    const nodes = byId(layout);
    expect(nodes.get('done')!.x).toBeCloseTo(nodes.get('outer')!.x);
    expect(nodes.get('outer-tail')!.x).toBeCloseTo(nodes.get('inner')!.x);
    expect(nodes.get('done')!.y).toBeGreaterThan(nodes.get('outer-tail')!.y);
    const innerBack = layout.edges.find((edge) => edge.from === 'work')!;
    const outerBack = layout.edges.find((edge) => edge.from === 'outer-tail')!;
    expect(Math.min(...pathPoints(outerBack.d).map((point) => point.x))).toBeLessThan(
      Math.min(...pathPoints(innerBack.d).map((point) => point.x))
    );
    for (const edge of [innerBack, outerBack]) {
      expect(Math.min(...pathPoints(edge.d).map((point) => point.y))).toBe(edge.endY);
      expectOrthogonal(edge.d);
    }
  });

  it('reserves the loop connector envelope when a loop is a Decision outcome', () => {
    const layout = layoutValid({
      flowLabel: 'Loop decision outcome',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'decision', label: 'Choose', type: 'decision' },
        { id: 'sibling', label: 'Sibling', type: 'process' },
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'body', label: 'Body', type: 'process' },
        { id: 'after', label: 'After Last', type: 'process' },
        { id: 'merge', label: 'Complete', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'decision' },
        { from: 'decision', to: 'sibling', kind: 'branch', label: 'No Loop' },
        { from: 'decision', to: 'loop', kind: 'branch', label: 'Loop' },
        { from: 'sibling', to: 'merge' },
        { from: 'loop', to: 'body' },
        { from: 'loop', to: 'after' },
        { from: 'body', to: 'loop', kind: 'loop-back' },
        { from: 'after', to: 'merge' },
      ],
    });
    const nodes = byId(layout);
    const siblingRight = nodes.get('sibling')!.x + CARD_WIDTH / 2;
    const loopBack = layout.edges.find((edge) => edge.kind === 'loop-back')!;
    const laneX = Math.min(...pathPoints(loopBack.d).map((point) => point.x));
    expect(laneX - siblingRight).toBeGreaterThanOrEqual(COL_WIDTH - CARD_WIDTH);
    expect(nodes.get('after')!.x).toBeCloseTo(nodes.get('loop')!.x);
    expect(nodes.get('merge')!.y).toBeGreaterThan(nodes.get('after')!.y);
  });

  it('preserves a Loop region when After Last is the enclosing Decision merge', () => {
    const flow = loopDecisionDirectMergeFlow();
    const analysis = analyzeFlowBuilderGraph(flow);
    const afterLastIndex = flow.edges.findIndex(
      (edge) => edge.from === 'loop' && edge.to === 'merge'
    );
    expect(analysis.roleByEdgeIndex.get(afterLastIndex)).toBe('loop-after-last');
    expect(analysis.mergeTailEdgeIndexes.has(afterLastIndex)).toBe(true);

    const layout = layoutValid(flow);
    const nodes = byId(layout);
    const loopBack = layout.edges.find((edge) => edge.kind === 'loop-back');
    const forEach = layout.edges.find((edge) => edge.from === 'loop' && edge.to === 'body');
    const afterLast = layout.edges.find((edge) => edge.from === 'loop' && edge.to === 'merge');

    expect(loopBack).toBeDefined();
    expect(forEach?.label).toBe('For Each');
    expect(afterLast?.label).toBe('All Contacts Processed');
    expect(nodes.get('merge')!.y).toBeGreaterThan(nodes.get('body')!.y + nodes.get('body')!.height);
    expectNodesDoNotOverlap(layout);
    expectPathsClearUnrelatedCards(layout);
    const generalMerge = layout.edges.find(
      (edge) => edge.from === 'general' && edge.to === 'merge'
    )!;
    expectNoCollinearSegmentOverlap(generalMerge.d, afterLast!.d);
    expect(
      layout.trunks.filter((trunk) => trunk.nodeId === 'merge' && trunk.face === 'top')
    ).toHaveLength(1);
  });

  it('keeps the direct Loop/Decision merge clear with measured dynamic card heights', () => {
    const layout = layoutValid(
      loopDecisionDirectMergeFlow(),
      new Map([
        ['personalized', 136],
        ['general', 88],
        ['loop', 118],
        ['body', 154],
        ['merge', 92],
      ])
    );
    const nodes = byId(layout);
    expect(nodes.get('merge')!.y).toBeGreaterThan(nodes.get('body')!.y + nodes.get('body')!.height);
    expect(layout.edges.find((edge) => edge.kind === 'loop-back')).toBeDefined();
    expectNodesDoNotOverlap(layout);
    expectPathsClearUnrelatedCards(layout);
  });

  it('lays out Start immediate and scheduled paths as an ordered root branch region', () => {
    const layout = layoutValid({
      flowLabel: 'Scheduled path',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'immediate', label: 'Immediate', type: 'end' },
        { id: 'scheduled', label: 'Scheduled', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'immediate' },
        { from: 'start', to: 'scheduled', kind: 'branch', label: 'One day later' },
      ],
    });
    const nodes = byId(layout);
    expect(nodes.get('immediate')!.x).toBeLessThan(nodes.get('scheduled')!.x);
    expect(nodes.get('start')!.x).toBeCloseTo(
      (nodes.get('immediate')!.x + nodes.get('scheduled')!.x) / 2
    );
  });

  it('routes an inferred cross-path GoTo through an unbounded exterior lane', () => {
    const layout = layoutValid({
      flowLabel: 'GoTo',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'work', label: 'Work', type: 'process' },
        { id: 'main', label: 'Main', type: 'process' },
        { id: 'handler', label: 'Handler', type: 'process' },
        { id: 'done', label: 'Done', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'work' },
        { from: 'work', to: 'main' },
        { from: 'work', to: 'handler', kind: 'fault', label: 'Fault' },
        { from: 'handler', to: 'main' },
        { from: 'main', to: 'done' },
      ],
    });
    const goTo = layout.edges.find((edge) => edge.from === 'handler' && edge.to === 'main')!;
    const points = pathPoints(goTo.d);
    const minNodeX = Math.min(...layout.nodes.map((node) => node.x - node.width / 2));
    const maxNodeX = Math.max(...layout.nodes.map((node) => node.x + node.width / 2));
    expect(points.some((point) => point.x < minNodeX || point.x > maxNodeX)).toBe(true);
    expect(goTo).toMatchObject({ isFaultPath: true, usesOwnTargetArrow: true });
    const main = byId(layout).get('main')!;
    expect(goTo.endY).toBeCloseTo(main.y + main.height / 2);
    expect(Math.abs(goTo.endX - main.x)).toBeCloseTo(main.width / 2);
    expect(
      layout.trunks.find((trunk) => trunk.nodeId === 'main' && trunk.face === 'top')
    ).toMatchObject({ isFaultPath: false });
    expect(layout.edges.find((edge) => edge.from === 'main' && edge.to === 'done')).toMatchObject({
      isFaultPath: false,
    });
  });

  it('uses a GoTo when a fault context rejoins a decision merge', () => {
    const layout = layoutValid({
      flowLabel: 'Fault rejoins decision',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'decision', label: 'Decision', type: 'decision' },
        { id: 'work', label: 'Work', type: 'process' },
        { id: 'other', label: 'Other', type: 'process' },
        { id: 'normal', label: 'Normal', type: 'process' },
        { id: 'handler', label: 'Handler', type: 'process' },
        { id: 'merge', label: 'Complete', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'decision' },
        { from: 'decision', to: 'work', kind: 'branch', label: 'Work' },
        { from: 'decision', to: 'other', kind: 'branch', label: 'Other' },
        { from: 'work', to: 'normal' },
        { from: 'work', to: 'handler', kind: 'fault', label: 'Fault' },
        { from: 'normal', to: 'merge' },
        { from: 'handler', to: 'merge' },
        { from: 'other', to: 'merge' },
      ],
    });
    const goTo = layout.edges.find((edge) => edge.from === 'handler' && edge.to === 'merge')!;
    const points = pathPoints(goTo.d);
    const minNodeX = Math.min(...layout.nodes.map((node) => node.x - node.width / 2));
    const maxNodeX = Math.max(...layout.nodes.map((node) => node.x + node.width / 2));
    expect(points.some((point) => point.x < minNodeX || point.x > maxNodeX)).toBe(true);
    expect(layout.edges).toHaveLength(8);
  });

  it('retains every node and edge with finite geometry for representative valid structures', () => {
    for (const flow of [linearFlow(), decisionMergeFlow()]) {
      const layout = layoutValid(flow);
      expect(layout.nodes).toHaveLength(flow.nodes.length);
      expect(layout.edges).toHaveLength(flow.edges.length);
      expect(
        layout.nodes.every((node) =>
          [node.x, node.y, node.width, node.height].every(Number.isFinite)
        )
      ).toBe(true);
      expect(
        layout.edges.every((edge) =>
          [edge.startX, edge.startY, edge.endX, edge.endY, edge.labelX, edge.labelY].every(
            Number.isFinite
          )
        )
      ).toBe(true);
    }
  });

  it('renders a dense valid decision region without route search or card intersections', () => {
    const nodes: IntentFlow['nodes'] = [
      { id: 'start', label: 'Start', type: 'start' },
      { id: 'decision', label: 'Choose', type: 'decision' },
      { id: 'end', label: 'Complete', type: 'end' },
    ];
    const edges: IntentFlow['edges'] = [{ from: 'start', to: 'decision' }];
    for (let branch = 0; branch < 5; branch += 1) {
      let previous = 'decision';
      for (let step = 0; step <= branch; step += 1) {
        const id = `branch-${branch}-${step}`;
        nodes.push({ id, label: `Branch ${branch} step ${step}`, type: 'process' });
        edges.push({
          from: previous,
          to: id,
          ...(previous === 'decision'
            ? { kind: 'branch' as const, label: `Outcome ${branch}` }
            : {}),
        });
        previous = id;
      }
      edges.push({ from: previous, to: 'end' });
    }
    const flow: IntentFlow = { flowLabel: 'Dense valid decision', nodes, edges };
    const layout = layoutValid(flow);
    expect(layout.nodes).toHaveLength(nodes.length);
    expect(layout.edges).toHaveLength(edges.length);
    expectPathsClearUnrelatedCards(layout);
  });

  it('is deterministic', () => {
    const flow = decisionMergeFlow();
    expect(JSON.stringify(layoutValid(flow))).toBe(JSON.stringify(layoutValid(flow)));
  });

  it('keeps group bounds decorative and padded around their members', () => {
    const flow = linearFlow();
    flow.groups = [{ id: 'group', description: 'Work', memberNodeIds: ['work'] }];
    const layout = layoutValid(flow);
    const work = byId(layout).get('work')!;
    const group = layout.groups[0];
    expect(group.x).toBe(work.x - work.width / 2 - GROUP_PADDING);
    expect(group.y).toBe(work.y - GROUP_PADDING);
  });
});

describe('computeIntentFlowLayout — card measurement', () => {
  it('grows with content and never falls below CARD_MIN_HEIGHT', () => {
    const shortNode: IntentFlowNode = { id: 'short', label: 'Short', type: 'process' };
    const longNode: IntentFlowNode = {
      id: 'long',
      label: 'A much longer title that wraps across multiple lines in the card',
      type: 'process',
      intent: 'A long intent '.repeat(30),
    };
    expect(measureCardHeight(shortNode)).toBeGreaterThanOrEqual(CARD_MIN_HEIGHT);
    expect(measureCardHeight(longNode)).toBeGreaterThan(measureCardHeight(shortNode));
  });

  it('uses measured heights and pushes the following row down by ROW_GAP', () => {
    const layout = layoutValid(linearFlow(), new Map([['work', 240.2]]));
    const nodes = byId(layout);
    expect(nodes.get('work')!.height).toBe(241);
    expect(nodes.get('end')!.y).toBeGreaterThanOrEqual(
      nodes.get('work')!.y + nodes.get('work')!.height + ROW_GAP
    );
  });

  it('exports positive layout constants', () => {
    for (const value of [
      CANVAS_PADDING,
      CARD_MIN_HEIGHT,
      CARD_WIDTH,
      COL_WIDTH,
      ROW_GAP,
      ROW_HEIGHT,
    ]) {
      expect(value).toBeGreaterThan(0);
    }
  });
});

describe('computeIntentFlowLayout — shared return edge cases', () => {
  const loopNodes: IntentFlow['nodes'] = [
    { id: 'start', label: 'Start', type: 'start' },
    { id: 'loop', label: 'Loop', type: 'loop' },
    { id: 'a', label: 'A', type: 'process' },
    { id: 'b', label: 'B', type: 'process' },
    { id: 'handler', label: 'Handler', type: 'process' },
    { id: 'done', label: 'Done', type: 'end' },
  ];

  it('rejects a return whose source node is missing before gutter or routing run', () => {
    // assignDepths throws first, so loopReturnGutter and routeLoopRegions never see a
    // missing source through the public entry; their source filters are defensive.
    expect(() =>
      computeIntentFlowLayout({
        flowLabel: 'Ghost return',
        nodes: loopNodes.filter(
          (node) =>
            node.id === 'start' || node.id === 'loop' || node.id === 'a' || node.id === 'done'
        ),
        edges: [
          { from: 'start', to: 'loop' },
          { from: 'loop', to: 'a', label: 'For Each' },
          { from: 'loop', to: 'done', label: 'After Last' },
          { from: 'a', to: 'loop', kind: 'loop-back' },
          { from: 'ghost', to: 'loop', kind: 'loop-back' },
        ],
      })
    ).toThrow('invalid collection loop-back edge');
  });

  function faultReturnsFlow(allFault: boolean): IntentFlow {
    const extra: IntentFlow['nodes'] = allFault
      ? [{ id: 'handler2', label: 'Handler 2', type: 'process' }]
      : [];
    return {
      flowLabel: 'Fault returns',
      nodes: [...loopNodes.filter((node) => (allFault ? node.id !== 'b' : true)), ...extra],
      edges: allFault
        ? [
            { from: 'start', to: 'loop' },
            { from: 'loop', to: 'a', label: 'For Each' },
            { from: 'loop', to: 'done', label: 'After Last' },
            { from: 'a', to: 'handler', kind: 'fault' },
            { from: 'handler', to: 'handler2' },
            { from: 'handler', to: 'loop', kind: 'loop-back' },
            { from: 'handler2', to: 'loop', kind: 'loop-back' },
          ]
        : [
            { from: 'start', to: 'loop' },
            { from: 'loop', to: 'a', label: 'For Each' },
            { from: 'loop', to: 'done', label: 'After Last' },
            { from: 'a', to: 'handler', kind: 'fault' },
            { from: 'a', to: 'b' },
            { from: 'b', to: 'loop', kind: 'loop-back' },
            { from: 'handler', to: 'loop', kind: 'loop-back' },
          ],
    };
  }

  it('keeps the rail neutral while each stub keeps its own fault styling', () => {
    const layout = layoutValid(faultReturnsFlow(false));
    const rail = layout.trunks.find((trunk) => trunk.nodeId === 'loop' && trunk.face === 'left')!;
    const stubs = new Map(
      layout.edges.filter((edge) => edge.kind === 'loop-back').map((edge) => [edge.from, edge])
    );
    expect(stubs.size).toBe(2);
    expect(stubs.get('handler')!.isFaultPath).toBe(true);
    expect(stubs.get('b')!.isFaultPath).toBe(false);
    expect(rail.isFaultPath).toBe(false);
  });

  it('styles the rail as a fault path when every return is a fault path', () => {
    const layout = layoutValid(faultReturnsFlow(true));
    const rail = layout.trunks.find((trunk) => trunk.nodeId === 'loop' && trunk.face === 'left')!;
    const stubs = layout.edges.filter((edge) => edge.kind === 'loop-back');
    expect(stubs).toHaveLength(2);
    expect(stubs.every((edge) => edge.isFaultPath)).toBe(true);
    expect(rail.isFaultPath).toBe(true);
  });
});
