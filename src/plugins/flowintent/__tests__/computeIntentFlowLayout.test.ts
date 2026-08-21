/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import * as fs from 'fs';
import * as path from 'path';
import {
  computeIntentFlowLayout,
  measureCardHeight,
  CARD_WIDTH,
  CARD_MIN_HEIGHT,
  ROW_HEIGHT,
  ROW_GAP,
  COL_WIDTH,
  CANVAS_PADDING,
  GROUP_PADDING,
  LOOP_BACK_LANE_GAP,
  LOOP_BACK_NODE_CLEARANCE,
} from '../ui/layout/computeIntentFlowLayout';
import { measureEdgeLabel } from '../ui/edgeLabel';
import { makeIntentFlow } from './testUtils';
import type { IntentFlow, IntentFlowNode } from '../types';

const SAMPLE_PATH = path.join(__dirname, 'sample', 'sample.flowjam-intent.json');

type SamplePoint = { x: number; y: number };

/** Sample the M/L/C subset emitted by the deterministic FlowIntent router. */
function samplePath(d: string, steps = 24): SamplePoint[] {
  const tokens = d.match(/[MLC]|-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi) ?? [];
  const points: SamplePoint[] = [];
  let cursor = 0;
  let current: SamplePoint = { x: 0, y: 0 };
  while (cursor < tokens.length) {
    const command = tokens[cursor++];
    if (command === 'M') {
      current = { x: Number(tokens[cursor++]), y: Number(tokens[cursor++]) };
      points.push(current);
    } else if (command === 'L') {
      const end = { x: Number(tokens[cursor++]), y: Number(tokens[cursor++]) };
      for (let step = 1; step <= steps; step += 1) {
        const t = step / steps;
        points.push({
          x: current.x + (end.x - current.x) * t,
          y: current.y + (end.y - current.y) * t,
        });
      }
      current = end;
    } else if (command === 'C') {
      const control1 = { x: Number(tokens[cursor++]), y: Number(tokens[cursor++]) };
      const control2 = { x: Number(tokens[cursor++]), y: Number(tokens[cursor++]) };
      const end = { x: Number(tokens[cursor++]), y: Number(tokens[cursor++]) };
      for (let step = 1; step <= steps; step += 1) {
        const t = step / steps;
        const u = 1 - t;
        points.push({
          x:
            u * u * u * current.x +
            3 * u * u * t * control1.x +
            3 * u * t * t * control2.x +
            t * t * t * end.x,
          y:
            u * u * u * current.y +
            3 * u * u * t * control1.y +
            3 * u * t * t * control2.y +
            t * t * t * end.y,
        });
      }
      current = end;
    } else {
      throw new Error(`Unexpected SVG command ${command}`);
    }
  }
  return points;
}

function pathXs(d: string): number[] {
  return samplePath(d).map((point) => point.x);
}

function expectPathToClearNode(
  d: string,
  node: { x: number; y: number; width: number; height: number },
  clearance = 0
): void {
  const left = node.x - node.width / 2 - clearance;
  const right = node.x + node.width / 2 + clearance;
  const top = node.y - clearance;
  const bottom = node.y + node.height + clearance;
  for (const point of samplePath(d)) {
    const inside = point.x > left && point.x < right && point.y > top && point.y < bottom;
    expect(inside).toBe(false);
  }
}

describe('computeIntentFlowLayout', () => {
  describe('exports positive layout constants', () => {
    it.each([
      ['CARD_WIDTH', CARD_WIDTH],
      ['CARD_MIN_HEIGHT', CARD_MIN_HEIGHT],
      ['ROW_HEIGHT', ROW_HEIGHT],
      ['ROW_GAP', ROW_GAP],
      ['COL_WIDTH', COL_WIDTH],
      ['CANVAS_PADDING', CANVAS_PADDING],
      ['GROUP_PADDING', GROUP_PADDING],
    ])('%s > 0', (_name, value) => {
      expect(value).toBeGreaterThan(0);
    });
  });

  it('places a linear chain of short-label nodes at ROW_HEIGHT steps (floor kicks in)', () => {
    const flow: IntentFlow = {
      flowLabel: 'linear',
      nodes: [
        { id: 'a', label: 'A', type: 'loop' },
        { id: 'b', label: 'B', type: 'process' },
        { id: 'c', label: 'C', type: 'end' },
      ],
      edges: [
        { from: 'a', to: 'b', kind: 'sequence' },
        { from: 'b', to: 'c', kind: 'sequence' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    const [na, nb, nc] = layout.nodes;
    expect(na.id).toBe('a');
    expect(nb.id).toBe('b');
    expect(nc.id).toBe('c');
    // Each short-label card measures at or below CARD_MIN_HEIGHT + ROW_GAP <
    // ROW_HEIGHT, so the floor takes over — spacing matches the pre-auto-height
    // behavior for the common case.
    expect(na.y).toBe(CANVAS_PADDING);
    expect(nb.y).toBe(CANVAS_PADDING + ROW_HEIGHT);
    expect(nc.y).toBe(CANVAS_PADDING + 2 * ROW_HEIGHT);
  });

  it('ignores loop-back edges for depth (no infinite loop, y unaffected)', () => {
    const flow: IntentFlow = {
      flowLabel: 'loopy',
      nodes: [
        { id: 'a', label: 'A', type: 'loop' },
        { id: 'b', label: 'B', type: 'process' },
        { id: 'c', label: 'C', type: 'end' },
      ],
      edges: [
        { from: 'a', to: 'b', kind: 'sequence' },
        { from: 'b', to: 'c', kind: 'sequence' },
        { from: 'c', to: 'a', kind: 'loop-back' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    const yById = Object.fromEntries(layout.nodes.map((n) => [n.id, n.y]));
    expect(yById.a).toBe(CANVAS_PADDING);
    expect(yById.b).toBe(CANVAS_PADDING + ROW_HEIGHT);
    expect(yById.c).toBe(CANVAS_PADDING + 2 * ROW_HEIGHT);
  });

  it('places an uneven branch merge after its longest inbound path', () => {
    const flow: IntentFlow = {
      flowLabel: 'uneven-merge',
      nodes: [
        { id: 'root', label: 'Root', type: 'start' },
        { id: 'a', label: 'A', type: 'process' },
        { id: 'b', label: 'B', type: 'process' },
        { id: 'merge', label: 'Merge', type: 'end' },
      ],
      edges: [
        { from: 'root', to: 'merge', kind: 'branch' },
        { from: 'root', to: 'a', kind: 'branch' },
        { from: 'a', to: 'b', kind: 'sequence' },
        { from: 'b', to: 'merge', kind: 'sequence' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    const yById = Object.fromEntries(layout.nodes.map((node) => [node.id, node.y]));
    expect(yById.root).toBe(CANVAS_PADDING);
    expect(yById.a).toBe(CANVAS_PADDING + ROW_HEIGHT);
    expect(yById.b).toBe(CANVAS_PADDING + ROW_HEIGHT * 2);
    expect(yById.merge).toBe(CANVAS_PADDING + ROW_HEIGHT * 3);
    const longBranch = layout.edges.find((edge) => edge.from === 'root' && edge.to === 'merge')!;
    for (const nodeId of ['a', 'b']) {
      expectPathToClearNode(
        longBranch.d,
        layout.nodes.find((node) => node.id === nodeId)!,
        LOOP_BACK_NODE_CLEARANCE - 0.5
      );
    }
  });

  it('handles multiple DAG roots in original node order', () => {
    const flow: IntentFlow = {
      flowLabel: 'multiple-roots',
      nodes: [
        { id: 'r2', label: 'Root 2', type: 'process' },
        { id: 'r1', label: 'Root 1', type: 'start' },
        { id: 'c2', label: 'Child 2', type: 'end' },
        { id: 'c1', label: 'Child 1', type: 'end' },
      ],
      edges: [
        { from: 'r1', to: 'c1' },
        { from: 'r2', to: 'c2' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    expect(layout.nodes.filter((node) => node.y === CANVAS_PADDING).map((node) => node.id)).toEqual(
      ['r2', 'r1']
    );
    expect(
      layout.nodes.filter((node) => node.y === CANVAS_PADDING + ROW_HEIGHT).map((node) => node.id)
    ).toEqual(['c2', 'c1']);
  });

  it('refuses to lay out a rooted non-loop cycle', () => {
    const flow: IntentFlow = {
      flowLabel: 'rooted-cycle',
      nodes: [
        { id: 'root', label: 'Root', type: 'start' },
        { id: 'a', label: 'A', type: 'process' },
        { id: 'b', label: 'B', type: 'end' },
      ],
      edges: [
        { from: 'root', to: 'a' },
        { from: 'a', to: 'b' },
        { from: 'b', to: 'a' },
      ],
    };
    expect(() => computeIntentFlowLayout(flow)).toThrow(/non-loop edges contain a cycle/);
  });

  it('refuses to lay out a rootless non-loop cycle', () => {
    const flow: IntentFlow = {
      flowLabel: 'rootless-cycle',
      nodes: [
        { id: 'b', label: 'B', type: 'process' },
        { id: 'a', label: 'A', type: 'end' },
      ],
      edges: [
        { from: 'b', to: 'a' },
        { from: 'a', to: 'b' },
      ],
    };
    expect(() => computeIntentFlowLayout(flow)).toThrow(/non-loop edges contain a cycle/);
  });

  it('lays out two branch children of a decision on distinct, equidistant x values', () => {
    const flow: IntentFlow = {
      flowLabel: 'branchy',
      nodes: [
        { id: 'd', label: 'D', type: 'decision' },
        { id: 'y', label: 'Y', type: 'process' },
        { id: 'n', label: 'N', type: 'end' },
      ],
      edges: [
        { from: 'd', to: 'y', kind: 'branch', label: 'Yes' },
        { from: 'd', to: 'n', kind: 'branch', label: 'No' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    const ny = layout.nodes.find((n) => n.id === 'y');
    const nn = layout.nodes.find((n) => n.id === 'n');
    const nd = layout.nodes.find((n) => n.id === 'd');
    expect(ny && nn && nd).toBeTruthy();
    expect(ny!.x).not.toBe(nn!.x);
    // Equidistant from parent decision x.
    expect(Math.abs(ny!.x - nd!.x)).toBe(Math.abs(nn!.x - nd!.x));
  });

  it('places a sole non-loop child directly below an off-center parent', () => {
    const flow: IntentFlow = {
      flowLabel: 'single-child-centering',
      nodes: [
        { id: 'root', label: 'Root', type: 'decision' },
        { id: 'parent', label: 'Parent', type: 'process' },
        { id: 'sibling', label: 'Sibling', type: 'end' },
        { id: 'child', label: 'Child', type: 'end' },
      ],
      edges: [
        { from: 'root', to: 'parent', kind: 'branch' },
        { from: 'root', to: 'sibling', kind: 'branch' },
        { from: 'parent', to: 'child', kind: 'sequence' },
      ],
    };

    const layout = computeIntentFlowLayout(flow);
    const parent = layout.nodes.find((node) => node.id === 'parent')!;
    const child = layout.nodes.find((node) => node.id === 'child')!;

    expect(child.x).toBeCloseTo(parent.x);
    expect(child.y).toBeGreaterThan(parent.y);
  });

  it('centers multiple non-loop children below an off-center parent', () => {
    const flow: IntentFlow = {
      flowLabel: 'nested-branch-centering',
      nodes: [
        { id: 'root', label: 'Root', type: 'loop' },
        { id: 'decision', label: 'Decision', type: 'decision' },
        { id: 'after', label: 'After', type: 'end' },
        { id: 'left', label: 'Left', type: 'process' },
        { id: 'right', label: 'Right', type: 'process' },
      ],
      edges: [
        { from: 'root', to: 'decision', kind: 'branch' },
        { from: 'root', to: 'after', kind: 'branch' },
        { from: 'decision', to: 'left', kind: 'branch' },
        { from: 'decision', to: 'right', kind: 'branch' },
      ],
    };

    const layout = computeIntentFlowLayout(flow);
    const decision = layout.nodes.find((node) => node.id === 'decision')!;
    const left = layout.nodes.find((node) => node.id === 'left')!;
    const right = layout.nodes.find((node) => node.id === 'right')!;

    expect((left.x + right.x) / 2).toBeCloseTo(decision.x);
    expect(right.x - left.x).toBeCloseTo(COL_WIDTH);
  });

  it('keeps neighboring nested fan-outs centered without overlapping their children', () => {
    const flow: IntentFlow = {
      flowLabel: 'neighboring-fan-outs',
      nodes: [
        { id: 'root', label: 'Root', type: 'decision' },
        { id: 'left-parent', label: 'Left parent', type: 'decision' },
        { id: 'right-parent', label: 'Right parent', type: 'decision' },
        { id: 'left-a', label: 'Left A', type: 'process' },
        { id: 'left-b', label: 'Left B', type: 'process' },
        { id: 'right-a', label: 'Right A', type: 'process' },
        { id: 'right-b', label: 'Right B', type: 'process' },
      ],
      edges: [
        { from: 'root', to: 'left-parent', kind: 'branch' },
        { from: 'root', to: 'right-parent', kind: 'branch' },
        { from: 'left-parent', to: 'left-a', kind: 'branch' },
        { from: 'left-parent', to: 'left-b', kind: 'branch' },
        { from: 'right-parent', to: 'right-a', kind: 'branch' },
        { from: 'right-parent', to: 'right-b', kind: 'branch' },
      ],
    };

    const layout = computeIntentFlowLayout(flow);
    const x = (id: string): number => layout.nodes.find((node) => node.id === id)!.x;

    expect((x('left-a') + x('left-b')) / 2).toBeCloseTo(x('left-parent'));
    expect((x('right-a') + x('right-b')) / 2).toBeCloseTo(x('right-parent'));
    expect((x('left-parent') + x('right-parent')) / 2).toBeCloseTo(x('root'));
    const orderedChildren = ['left-a', 'left-b', 'right-a', 'right-b'].map(x);
    for (let index = 1; index < orderedChildren.length; index += 1) {
      expect(orderedChildren[index] - orderedChildren[index - 1]).toBeGreaterThanOrEqual(COL_WIDTH);
    }
  });

  it('ignores loop-backs and FlowIntent groups when centering ordinary children', () => {
    const flow: IntentFlow = {
      flowLabel: 'semantic-layout-boundaries',
      nodes: [
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'body', label: 'Body', type: 'process' },
        { id: 'after', label: 'After', type: 'end' },
        { id: 'child', label: 'Child', type: 'process' },
      ],
      edges: [
        { from: 'loop', to: 'body', kind: 'branch' },
        { from: 'loop', to: 'after', kind: 'branch' },
        { from: 'body', to: 'child', kind: 'sequence' },
        { from: 'body', to: 'loop', kind: 'loop-back' },
      ],
      groups: [
        {
          id: 'intent-group',
          description: 'A visual FlowIntent group',
          memberNodeIds: ['after', 'child'],
        },
      ],
    };

    const groupedLayout = computeIntentFlowLayout(flow);
    const ungroupedLayout = computeIntentFlowLayout({ ...flow, groups: [] });
    const groupedX = Object.fromEntries(groupedLayout.nodes.map((node) => [node.id, node.x]));
    const ungroupedX = Object.fromEntries(ungroupedLayout.nodes.map((node) => [node.id, node.x]));
    const relativeToBody = (positions: Record<string, number>): Record<string, number> =>
      Object.fromEntries(
        Object.entries(positions).map(([nodeId, nodeX]) => [nodeId, nodeX - positions.body])
      );

    expect(groupedX.child).toBeCloseTo(groupedX.body);
    expect(relativeToBody(groupedX)).toEqual(relativeToBody(ungroupedX));
  });

  it('produces a group bbox that contains its member card plus GROUP_PADDING', () => {
    const flow = makeIntentFlow();
    const layout = computeIntentFlowLayout(flow);
    const group = layout.groups.find((g) => g.id === 'work_group');
    const act = layout.nodes.find((n) => n.id === 'act');
    expect(group).toBeDefined();
    expect(act).toBeDefined();
    const g = group!;
    const a = act!;
    // Group left/top match member left/top with padding on top.
    expect(g.x).toBeCloseTo(a.x - a.width / 2 - GROUP_PADDING);
    expect(g.y).toBeCloseTo(a.y - GROUP_PADDING);
    expect(g.x + g.width).toBeCloseTo(a.x + a.width / 2 + GROUP_PADDING);
    expect(g.y + g.height).toBeCloseTo(a.y + a.height + GROUP_PADDING);
  });

  it('every edge d starts with "M" and label coords lie within canvas', () => {
    const flow = makeIntentFlow();
    const layout = computeIntentFlowLayout(flow);
    expect(layout.edges.length).toBeGreaterThan(0);
    for (const edge of layout.edges) {
      expect(edge.d.startsWith('M')).toBe(true);
      expect(edge.labelX).toBeGreaterThan(0);
      expect(edge.labelX).toBeLessThan(layout.canvasWidth);
      expect(edge.labelY).toBeGreaterThan(0);
      expect(edge.labelY).toBeLessThan(layout.canvasHeight);
      // Endpoint circles are drawn at these coords; they must sit on-canvas.
      for (const coord of [edge.startX, edge.endX]) {
        expect(coord).toBeGreaterThan(0);
        expect(coord).toBeLessThan(layout.canvasWidth);
      }
      for (const coord of [edge.startY, edge.endY]) {
        expect(coord).toBeGreaterThan(0);
        expect(coord).toBeLessThan(layout.canvasHeight);
      }
    }
  });

  it('places every non-loop target later and uses only bottom-to-top ports', () => {
    const flow: IntentFlow = {
      flowLabel: 'strict-downward-ports',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'left', label: 'Left', type: 'process' },
        { id: 'right', label: 'Right', type: 'process' },
        { id: 'handler', label: 'Fault handler', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'left', kind: 'branch' },
        { from: 'start', to: 'right', kind: 'branch' },
        { from: 'left', to: 'handler', kind: 'fault' },
        { from: 'right', to: 'handler', kind: 'sequence' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    const nodes = new Map(layout.nodes.map((node) => [node.id, node]));
    for (const edge of layout.edges) {
      const source = nodes.get(edge.from)!;
      const target = nodes.get(edge.to)!;
      expect(target.y).toBeGreaterThan(source.y);
      expect(edge.startY).toBeCloseTo(source.y + source.height);
      expect(edge.startX).toBeCloseTo(source.x);
      expect(edge.endY).toBeCloseTo(target.y);
      expect(edge.endX).toBeCloseTo(target.x);
      const points = samplePath(edge.d);
      for (let index = 1; index < points.length; index += 1) {
        expect(points[index].y).toBeGreaterThanOrEqual(points[index - 1].y - 1e-6);
      }
    }
    const branches = layout.edges.filter((edge) => edge.from === 'start');
    const inbound = layout.edges.filter((edge) => edge.to === 'handler');
    expect(branches[0].startX).toBeCloseTo(branches[1].startX);
    expect(inbound[0].endX).toBeCloseTo(inbound[1].endX);
    expect(new Set(layout.ports.map((port) => `${port.nodeId}:${port.face}`)).size).toBe(
      layout.ports.length
    );
  });

  it('aligns the horizontal arms of two branches merging into one node (shared bus)', () => {
    // Two source nodes at the same depth, differing heights, both flowing down
    // into a shared destination — the merge shape from the reported bug.
    const flow: IntentFlow = {
      flowLabel: 'merge',
      nodes: [
        { id: 'root', label: 'Root', type: 'decision' },
        { id: 'left', label: 'Left', type: 'process', intent: 'short' },
        {
          id: 'right',
          label: 'Right',
          type: 'process',
          intent: 'a much longer intent that wraps across several lines to force a taller card',
        },
        { id: 'merge', label: 'Merge', type: 'end' },
      ],
      edges: [
        { from: 'root', to: 'left', kind: 'branch', label: 'L' },
        { from: 'root', to: 'right', kind: 'branch', label: 'R' },
        { from: 'left', to: 'merge', kind: 'sequence' },
        { from: 'right', to: 'merge', kind: 'sequence' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    const leftToMerge = layout.edges.find((e) => e.from === 'left' && e.to === 'merge');
    const rightToMerge = layout.edges.find((e) => e.from === 'right' && e.to === 'merge');
    expect(leftToMerge).toBeDefined();
    expect(rightToMerge).toBeDefined();

    const inboundTrunk = layout.trunks.find(
      (trunk) => trunk.nodeId === 'merge' && trunk.face === 'top'
    );
    expect(inboundTrunk).toBeDefined();
    const trunkPoints = Array.from(inboundTrunk!.d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)).map(
      (match) => ({ x: Number(match[1]), y: Number(match[2]) })
    );
    const horizontalBus = trunkPoints.find(
      (point, index) => index > 0 && point.y === trunkPoints[index - 1].y
    );
    expect(horizontalBus).toBeDefined();
    const mergeNode = layout.nodes.find((n) => n.id === 'merge')!;
    expect(horizontalBus!.y).toBeLessThan(mergeNode.y);
    expect(leftToMerge!.endX).toBeCloseTo(mergeNode.x);
    expect(rightToMerge!.endX).toBeCloseTo(mergeNode.x);
  });

  it('uses one row-aligned split depth for unequal-height sibling cards', () => {
    const flow: IntentFlow = {
      flowLabel: 'aligned-splits',
      nodes: [
        { id: 'root', label: 'Root', type: 'start' },
        { id: 'short', label: 'Short', type: 'decision' },
        {
          id: 'tall',
          label: 'Tall',
          type: 'decision',
          intent: 'Tall content '.repeat(24),
        },
        { id: 's1', label: 'S1', type: 'process' },
        { id: 's2', label: 'S2', type: 'process' },
        { id: 't1', label: 'T1', type: 'process' },
        { id: 't2', label: 'T2', type: 'end' },
      ],
      edges: [
        { from: 'root', to: 'short', kind: 'branch' },
        { from: 'root', to: 'tall', kind: 'branch' },
        { from: 'short', to: 's1', kind: 'branch' },
        { from: 'short', to: 's2', kind: 'branch' },
        { from: 'tall', to: 't1', kind: 'branch' },
        { from: 'tall', to: 't2', kind: 'branch' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    const splitDepth = (nodeId: string): number => {
      const trunk = layout.trunks.find(
        (candidate) => candidate.nodeId === nodeId && candidate.face === 'bottom'
      )!;
      return Math.max(
        ...Array.from(trunk.d.matchAll(/-?[\d.]+,(-?[\d.]+)/g)).map((match) => Number(match[1]))
      );
    };
    expect(splitDepth('short')).toBeCloseTo(splitDepth('tall'));
    expect(layout.nodes.find((node) => node.id === 'short')!.height).toBeLessThan(
      layout.nodes.find((node) => node.id === 'tall')!.height
    );
  });

  it('keeps non-loop geometry stable when semantic edge input order changes', () => {
    const nodes: IntentFlowNode[] = [
      { id: 'root', label: 'Root', type: 'decision' },
      { id: 'left', label: 'Left', type: 'process' },
      { id: 'right', label: 'Right', type: 'process' },
      { id: 'merge', label: 'Merge', type: 'end' },
    ];
    const edges: IntentFlow['edges'] = [
      { from: 'root', to: 'left', kind: 'branch', label: 'Left path' },
      { from: 'root', to: 'right', kind: 'fault', label: 'Right path' },
      { from: 'left', to: 'merge', kind: 'sequence' },
      { from: 'right', to: 'merge', kind: 'sequence' },
    ];
    const geometry = (orderedEdges: IntentFlow['edges']): Record<string, string> =>
      Object.fromEntries(
        computeIntentFlowLayout({ flowLabel: 'stable', nodes, edges: orderedEdges }).edges.map(
          (edge) => [`${edge.from}->${edge.to}`, edge.d]
        )
      );
    expect(geometry(edges)).toEqual(geometry([...edges].reverse()));
  });

  it('retains every edge when a dense valid DAG has no collision-free route', () => {
    const flow: IntentFlow = {
      flowLabel: 'dense-valid-dag',
      nodes: [
        { id: 'n0', label: 'Start', type: 'start' },
        { id: 'n1', label: 'Decide', type: 'decision' },
        { id: 'n2', label: 'Process', type: 'process' },
        { id: 'n3', label: 'End', type: 'end' },
      ],
      edges: [
        { from: 'n0', to: 'n1', kind: 'branch' },
        { from: 'n0', to: 'n2', kind: 'sequence' },
        { from: 'n0', to: 'n3', kind: 'sequence' },
        { from: 'n1', to: 'n2', kind: 'branch' },
        { from: 'n1', to: 'n3', kind: 'sequence' },
      ],
    };

    const layout = computeIntentFlowLayout(flow);

    expect(layout.edges).toHaveLength(flow.edges.length);
    expect(layout.edges.map(({ from, to }) => `${from}->${to}`)).toEqual(
      flow.edges.map(({ from, to }) => `${from}->${to}`)
    );
    for (const edge of layout.edges) {
      const points = samplePath(edge.d);
      for (let index = 1; index < points.length; index += 1) {
        const previous = points[index - 1];
        const point = points[index];
        expect(point.x === previous.x || point.y === previous.y).toBe(true);
      }
    }
  });

  it('places a downward branch label on an edge-specific segment, never the shared trunk', () => {
    // A decision fanning into two children on the next row: each branch is a
    // downward merge-bus route, and the label must sit on the visible
    // horizontal segment (y === busY), not the old edge midpoint.
    const flow: IntentFlow = {
      flowLabel: 'branch-labels',
      nodes: [
        { id: 'd', label: 'Decide', type: 'decision' },
        { id: 'a', label: 'A', type: 'process' },
        { id: 'b', label: 'B', type: 'process' },
      ],
      edges: [
        { from: 'd', to: 'a', kind: 'branch', label: 'Yes' },
        { from: 'd', to: 'b', kind: 'branch', label: 'No' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    for (const e of layout.edges) {
      const points = Array.from(e.d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)).map((match) => ({
        x: Number(match[1]),
        y: Number(match[2]),
      }));
      const labelIsOnEdge = points.some((point, index) => {
        if (index === 0) {
          return false;
        }
        const previous = points[index - 1];
        return (
          (point.y === previous.y &&
            Math.abs(e.labelY - point.y) < 1e-6 &&
            e.labelX >= Math.min(point.x, previous.x) &&
            e.labelX <= Math.max(point.x, previous.x)) ||
          (point.x === previous.x &&
            Math.abs(e.labelX - point.x) < 1e-6 &&
            e.labelY >= Math.min(point.y, previous.y) &&
            e.labelY <= Math.max(point.y, previous.y))
        );
      });
      expect(labelIsOnEdge).toBe(true);
      for (const trunk of layout.trunks) {
        const trunkPoints = Array.from(trunk.d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)).map((match) => ({
          x: Number(match[1]),
          y: Number(match[2]),
        }));
        expect(
          trunkPoints.some(
            (point, index) =>
              index > 0 &&
              point.y === trunkPoints[index - 1].y &&
              Math.abs(e.labelY - point.y) < 1e-6
          )
        ).toBe(false);
      }
    }
  });

  it('routes an upward loop-back orthogonally; plain sequence remains orthogonal', () => {
    const flow: IntentFlow = {
      flowLabel: 'shapes',
      nodes: [
        { id: 'a', label: 'A', type: 'loop' },
        { id: 'b', label: 'B', type: 'end' },
      ],
      edges: [
        { from: 'a', to: 'b', kind: 'sequence' },
        { from: 'b', to: 'a', kind: 'loop-back' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    const seq = layout.edges.find((e) => e.kind === 'sequence');
    const loop = layout.edges.find((e) => e.kind === 'loop-back');
    expect(seq!.d).not.toContain('C');
    expect(loop!.d).not.toContain('C');
    expect(loop!.d.match(/M/g)).toHaveLength(1);
    expect(loop!.d.match(/L/g)).toHaveLength(4);
  });

  it('routes an orthogonal loop-back around an intermediate card', () => {
    const layout = computeIntentFlowLayout({
      flowLabel: 'single-cubic-collision-solver',
      nodes: [
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'middle', label: 'Intermediate card', type: 'process' },
        { id: 'body', label: 'Loop body', type: 'process' },
      ],
      edges: [
        { from: 'loop', to: 'middle', kind: 'sequence' },
        { from: 'middle', to: 'body', kind: 'sequence' },
        { from: 'body', to: 'loop', kind: 'loop-back' },
      ],
    });
    const loop = layout.edges.find((edge) => edge.kind === 'loop-back')!;
    const middle = layout.nodes.find((node) => node.id === 'middle')!;

    expect(loop.d).not.toContain('C');
    expect(loop.d).toContain('L');
    expectPathToClearNode(loop.d, middle, LOOP_BACK_NODE_CLEARANCE - 0.5);
  });

  it('chooses a clear left lane when both loop endpoints are left of other nodes', () => {
    const flow: IntentFlow = {
      flowLabel: 'left-return',
      nodes: [
        { id: 'root', label: 'Root', type: 'start' },
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'right1', label: 'Right branch', type: 'process' },
        { id: 'body', label: 'Loop body', type: 'process' },
        {
          id: 'right2',
          label: 'Tall right branch',
          type: 'process',
          intent: 'A deliberately tall sibling. '.repeat(18),
        },
      ],
      edges: [
        { from: 'root', to: 'loop', kind: 'branch' },
        { from: 'root', to: 'right1', kind: 'branch' },
        { from: 'loop', to: 'body', kind: 'sequence' },
        { from: 'right1', to: 'right2', kind: 'sequence' },
        { from: 'body', to: 'loop', kind: 'loop-back', label: 'Next item' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    const loopEdge = layout.edges.find((edge) => edge.kind === 'loop-back')!;
    const unrelated = layout.nodes.filter((node) => !['body', 'loop'].includes(node.id));
    const minimumNodeLeft = Math.min(...layout.nodes.map((node) => node.x - node.width / 2));

    expect(Math.min(...pathXs(loopEdge.d))).toBeLessThan(minimumNodeLeft);
    for (const node of unrelated) {
      expectPathToClearNode(loopEdge.d, node, LOOP_BACK_NODE_CLEARANCE - 0.5);
    }

    // The long label sits outside the chosen channel and remains fully on-canvas.
    const metrics = measureEdgeLabel(loopEdge.label!);
    const labelLeft = loopEdge.labelX - metrics.width / 2;
    const labelRight = loopEdge.labelX + metrics.width / 2;
    expect(labelLeft).toBeGreaterThan(0);
    expect(labelRight).toBeLessThan(layout.canvasWidth);
    for (const node of layout.nodes) {
      const nodeLeft = node.x - node.width / 2;
      const nodeRight = node.x + node.width / 2;
      const nodeTop = node.y;
      const nodeBottom = node.y + node.height;
      const labelTop = loopEdge.labelY - metrics.height / 2;
      const labelBottom = loopEdge.labelY + metrics.height / 2;
      expect(
        labelLeft < nodeRight &&
          labelRight > nodeLeft &&
          labelTop < nodeBottom &&
          labelBottom > nodeTop
      ).toBe(false);
    }
  });

  it('mirrors the adaptive route to the right when both endpoints are on the right', () => {
    const flow: IntentFlow = {
      flowLabel: 'right-return',
      nodes: [
        { id: 'root', label: 'Root', type: 'start' },
        { id: 'left1', label: 'Left branch', type: 'process' },
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'left2', label: 'Left continuation', type: 'process' },
        { id: 'body', label: 'Loop body', type: 'process' },
      ],
      edges: [
        { from: 'root', to: 'left1', kind: 'branch' },
        { from: 'root', to: 'loop', kind: 'branch' },
        { from: 'left1', to: 'left2', kind: 'sequence' },
        { from: 'loop', to: 'body', kind: 'sequence' },
        { from: 'body', to: 'loop', kind: 'loop-back' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    const loopEdge = layout.edges.find((edge) => edge.kind === 'loop-back')!;
    const maximumNodeRight = Math.max(...layout.nodes.map((node) => node.x + node.width / 2));
    expect(Math.max(...pathXs(loopEdge.d))).toBeGreaterThan(maximumNodeRight);
  });

  it('separates overlapping loop channels and reuses a channel for disjoint spans', () => {
    const nodes: IntentFlowNode[] = [
      { id: 'a', label: 'A', type: 'loop' },
      { id: 'b', label: 'B', type: 'loop' },
      { id: 'c', label: 'C', type: 'loop' },
      { id: 'd', label: 'D', type: 'process' },
    ];
    const structuralEdges: IntentFlow['edges'] = [
      { from: 'a', to: 'b', kind: 'sequence' },
      { from: 'b', to: 'c', kind: 'sequence' },
      { from: 'c', to: 'd', kind: 'sequence' },
    ];
    const overlapping = computeIntentFlowLayout({
      flowLabel: 'overlap',
      nodes,
      edges: [
        ...structuralEdges,
        { from: 'c', to: 'a', kind: 'loop-back' },
        { from: 'd', to: 'b', kind: 'loop-back' },
      ],
    }).edges.filter((edge) => edge.kind === 'loop-back');
    const disjoint = computeIntentFlowLayout({
      flowLabel: 'reuse',
      nodes,
      edges: [
        ...structuralEdges,
        { from: 'b', to: 'a', kind: 'loop-back' },
        { from: 'd', to: 'c', kind: 'loop-back' },
      ],
    }).edges.filter((edge) => edge.kind === 'loop-back');
    const channelX = (edge: (typeof overlapping)[number]): number => Math.max(...pathXs(edge.d));

    expect(Math.abs(channelX(overlapping[0]) - channelX(overlapping[1]))).toBeGreaterThanOrEqual(
      LOOP_BACK_LANE_GAP
    );
    expect(channelX(disjoint[0])).toBeCloseTo(channelX(disjoint[1]));
  });

  it('exits a loop-back from the source bottom and enters the target side', () => {
    const flow: IntentFlow = {
      flowLabel: 'side-anchors',
      nodes: [
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'body', label: 'Body', type: 'process' },
      ],
      edges: [
        { from: 'loop', to: 'body', kind: 'sequence' },
        { from: 'body', to: 'loop', kind: 'loop-back' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    const loop = layout.edges.find((edge) => edge.kind === 'loop-back')!;
    const source = layout.nodes.find((node) => node.id === 'body')!;
    const target = layout.nodes.find((node) => node.id === 'loop')!;
    const usesRight = loop.endX > target.x;
    expect(loop.startX).toBeCloseTo(source.x);
    expect(loop.startY).toBeCloseTo(source.y + source.height);
    expect(loop.endX).toBeCloseTo(
      usesRight ? target.x + target.width / 2 : target.x - target.width / 2
    );
    expect(loop.endY).toBeCloseTo(target.y + target.height / 2);
    expect(loop.d).not.toContain('C');
    expect(loop.d).toContain('L');
    expect(layout.ports).toEqual(
      expect.arrayContaining([expect.objectContaining({ nodeId: 'body', face: 'bottom' })])
    );
    expect(
      layout.ports.some(
        (port) => port.nodeId === 'loop' && port.face === (usesRight ? 'right' : 'left')
      )
    ).toBe(false);
  });

  it('uses an upper target-side clearance corridor when siblings block direct approaches', () => {
    const layout = computeIntentFlowLayout({
      flowLabel: 'blocked-loop-sides',
      nodes: [
        { id: 'root', label: 'Root', type: 'start' },
        { id: 'left', label: 'Left sibling', type: 'process' },
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'right', label: 'Right sibling', type: 'process' },
        { id: 'body', label: 'Loop body', type: 'process' },
      ],
      edges: [
        { from: 'root', to: 'left', kind: 'branch' },
        { from: 'root', to: 'loop', kind: 'branch' },
        { from: 'root', to: 'right', kind: 'branch' },
        { from: 'loop', to: 'body', kind: 'sequence' },
        { from: 'body', to: 'loop', kind: 'loop-back', label: 'Next item' },
      ],
    });
    const loopEdge = layout.edges.find((edge) => edge.kind === 'loop-back')!;
    const source = layout.nodes.find((node) => node.id === 'body')!;
    const target = layout.nodes.find((node) => node.id === 'loop')!;

    expect(loopEdge.startX).toBeCloseTo(source.x);
    expect(loopEdge.startY).toBeCloseTo(source.y + source.height);
    expect(Math.abs(loopEdge.endX - target.x)).toBeCloseTo(target.width / 2);
    expect(loopEdge.endY).toBeCloseTo(target.y + target.height / 2);
    expect(loopEdge.d).not.toContain('C');
    expect(Math.min(...samplePath(loopEdge.d).map((point) => point.y))).toBeLessThan(target.y);
    for (const node of layout.nodes.filter(
      (candidate) => !['body', 'loop'].includes(candidate.id)
    )) {
      expectPathToClearNode(loopEdge.d, node, LOOP_BACK_NODE_CLEARANCE - 0.5);
    }
  });

  it('gaps only the loop-back when its upper corridor crosses a continuous downward path', () => {
    const layout = computeIntentFlowLayout({
      flowLabel: 'loop-crossing-bridge',
      nodes: [
        { id: 'root', label: 'Root', type: 'start' },
        { id: 'left', label: 'Left sibling', type: 'process' },
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'right', label: 'Right sibling', type: 'process' },
        { id: 'leftChild', label: 'Left child', type: 'process' },
        { id: 'body', label: 'Loop body', type: 'process' },
        { id: 'rightChild', label: 'Right child', type: 'process' },
      ],
      edges: [
        { from: 'root', to: 'left', kind: 'branch' },
        { from: 'root', to: 'loop', kind: 'branch' },
        { from: 'root', to: 'right', kind: 'branch' },
        { from: 'left', to: 'leftChild', kind: 'sequence' },
        { from: 'loop', to: 'body', kind: 'sequence' },
        { from: 'right', to: 'rightChild', kind: 'sequence' },
        { from: 'body', to: 'loop', kind: 'loop-back' },
      ],
    });
    const loopEdge = layout.edges.find((edge) => edge.kind === 'loop-back')!;
    const target = layout.nodes.find((node) => node.id === 'loop')!;

    expect(loopEdge.d.match(/M/g)).toHaveLength(2);
    expect(Math.min(...samplePath(loopEdge.d).map((point) => point.y))).toBeLessThan(target.y);
    for (const edge of layout.edges.filter((candidate) => candidate.kind !== 'loop-back')) {
      expect(edge.d.match(/M/g)).toHaveLength(1);
    }
  });

  it('preserves input edge order after canonical loop planning', () => {
    const flow: IntentFlow = {
      flowLabel: 'edge-order',
      nodes: [
        { id: 'a', label: 'A', type: 'loop' },
        { id: 'b', label: 'B', type: 'loop' },
        { id: 'c', label: 'C', type: 'process' },
      ],
      edges: [
        { from: 'a', to: 'b', kind: 'sequence' },
        { from: 'c', to: 'a', kind: 'loop-back' },
        { from: 'b', to: 'c', kind: 'sequence' },
        { from: 'c', to: 'b', kind: 'loop-back' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    expect(layout.edges.map(({ from, to, kind }) => ({ from, to, kind }))).toEqual(flow.edges);
  });

  it('plans identical loop geometry when loop edges arrive in a different order', () => {
    const nodes: IntentFlowNode[] = [
      { id: 'a', label: 'A', type: 'loop' },
      { id: 'b', label: 'B', type: 'loop' },
      { id: 'c', label: 'C', type: 'process' },
      { id: 'd', label: 'D', type: 'process' },
    ];
    const structural: IntentFlow['edges'] = [
      { from: 'a', to: 'b', kind: 'sequence' },
      { from: 'b', to: 'c', kind: 'sequence' },
      { from: 'c', to: 'd', kind: 'sequence' },
    ];
    const loops: IntentFlow['edges'] = [
      { from: 'c', to: 'a', kind: 'loop-back' },
      { from: 'd', to: 'b', kind: 'loop-back' },
    ];
    const geometry = (edges: IntentFlow['edges']): Record<string, string> =>
      Object.fromEntries(
        computeIntentFlowLayout({ flowLabel: 'canonical', nodes, edges })
          .edges.filter((edge) => edge.kind === 'loop-back')
          .map((edge) => [`${edge.from}->${edge.to}`, edge.d])
      );

    expect(geometry([...structural, ...loops])).toEqual(
      geometry([...structural, ...loops.reverse()])
    );
  });

  it('places a shared fault handler below every source and routes faults orthogonally', () => {
    const flow: IntentFlow = {
      flowLabel: 'fault-shape',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'step1', label: 'Step 1', type: 'process' },
        { id: 'step2', label: 'Step 2', type: 'process' },
        { id: 'handler', label: 'Fault Handler', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'step1', kind: 'branch' },
        { from: 'start', to: 'step2', kind: 'branch' },
        { from: 'step1', to: 'handler', kind: 'fault' },
        { from: 'step2', to: 'handler', kind: 'fault' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    const faults = layout.edges.filter((e) => e.kind === 'fault');
    expect(faults).toHaveLength(2);
    const handler = layout.nodes.find((node) => node.id === 'handler')!;
    const nodeById = new Map(layout.nodes.map((node) => [node.id, node]));

    for (const f of faults) {
      // Straight/orthogonal only: no cubic-bezier command anywhere in the path.
      expect(f.d).not.toContain('C');
      // Every segment is axis-aligned — consecutive vertices share x or y.
      const pts = Array.from(f.d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)).map((m) => ({
        x: Number(m[1]),
        y: Number(m[2]),
      }));
      expect(pts.length).toBeGreaterThanOrEqual(2);
      const source = nodeById.get(f.from)!;
      expect(handler.y).toBeGreaterThan(source.y);
      expect(f.startY).toBeCloseTo(source.y + source.height);
      expect(f.endY).toBeCloseTo(handler.y);
      for (let i = 1; i < pts.length; i++) {
        const sameX = Math.abs(pts[i].x - pts[i - 1].x) < 1e-6;
        const sameY = Math.abs(pts[i].y - pts[i - 1].y) < 1e-6;
        expect(sameX || sameY).toBe(true);
        expect(pts[i].y).toBeGreaterThanOrEqual(pts[i - 1].y);
      }
    }
    expect(faults[0].endX).toBeCloseTo(faults[1].endX);
  });

  it('places unreachable nodes without crashing', () => {
    const flow: IntentFlow = {
      flowLabel: 'islands',
      nodes: [
        { id: 'a', label: 'A', type: 'start' },
        { id: 'b', label: 'B', type: 'end' },
        { id: 'x', label: 'X', type: 'process' },
        { id: 'y', label: 'Y', type: 'end' },
      ],
      edges: [
        { from: 'a', to: 'b', kind: 'sequence' },
        { from: 'x', to: 'y', kind: 'sequence' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    const ids = new Set(layout.nodes.map((n) => n.id));
    expect(ids.has('x')).toBe(true);
    expect(ids.has('y')).toBe(true);
    expect(layout.nodes.length).toBe(4);
  });

  it('is deterministic — same input yields byte-identical serialization', () => {
    const flow = JSON.parse(fs.readFileSync(SAMPLE_PATH, 'utf-8')) as IntentFlow;
    const a = JSON.stringify(computeIntentFlowLayout(flow));
    const b = JSON.stringify(computeIntentFlowLayout(flow));
    expect(a).toBe(b);
  });

  describe('auto-height', () => {
    const shortNode: IntentFlowNode = { id: 's', label: 'Short', type: 'process' };
    const longIntent = 'x '.repeat(150).trim(); // ~300 chars, forces many body lines
    const longIntentNode: IntentFlowNode = {
      id: 'l',
      label: 'Also short',
      type: 'process',
      intent: longIntent,
    };

    it('measureCardHeight grows with intent length', () => {
      const shortH = measureCardHeight(shortNode);
      const longH = measureCardHeight(longIntentNode);
      expect(longH).toBeGreaterThan(shortH);
    });

    it('measureCardHeight is at least CARD_MIN_HEIGHT even for minimal input', () => {
      expect(measureCardHeight({ id: 'x', label: '.', type: 'process' })).toBeGreaterThanOrEqual(
        CARD_MIN_HEIGHT
      );
    });

    it('uses browser-measured heights, rounds upward, and aligns ports to them', () => {
      const flow: IntentFlow = {
        flowLabel: 'measured-card-heights',
        nodes: [
          { id: 'root', label: 'Root', type: 'start' },
          {
            id: 'personalized',
            label: 'Send Personalized Welcome Email',
            type: 'process',
            intent: "Send a welcome email that includes the contact's name.",
          },
          {
            id: 'generic',
            label: 'Send Generic Welcome Email',
            type: 'process',
            intent: 'Send a general welcome email without a contact name.',
          },
          { id: 'done', label: 'Done', type: 'end' },
        ],
        edges: [
          { from: 'root', to: 'personalized', kind: 'branch' },
          { from: 'root', to: 'generic', kind: 'branch' },
          { from: 'personalized', to: 'done', kind: 'sequence' },
          { from: 'generic', to: 'done', kind: 'sequence' },
        ],
      };
      const layout = computeIntentFlowLayout(flow, {
        nodeHeights: new Map([
          ['personalized', 110.01],
          ['generic', 110.99],
        ]),
      });
      const personalized = layout.nodes.find((node) => node.id === 'personalized')!;
      const generic = layout.nodes.find((node) => node.id === 'generic')!;
      expect(personalized.height).toBe(111);
      expect(generic.height).toBe(111);
      expect(
        layout.ports.find((port) => port.nodeId === 'personalized' && port.face === 'bottom')!.y
      ).toBeCloseTo(personalized.y + personalized.height);
      expect(
        layout.ports.find((port) => port.nodeId === 'generic' && port.face === 'bottom')!.y
      ).toBeCloseTo(generic.y + generic.height);
    });

    it('falls back independently for missing, zero, negative, and non-finite measurements', () => {
      const flow: IntentFlow = {
        flowLabel: 'invalid-measurements',
        nodes: [
          { id: 'a', label: 'A', type: 'start' },
          { id: 'b', label: 'B', type: 'process' },
          { id: 'c', label: 'C', type: 'process' },
          { id: 'd', label: 'D', type: 'end' },
        ],
        edges: [
          { from: 'a', to: 'b' },
          { from: 'b', to: 'c' },
          { from: 'c', to: 'd' },
        ],
      };
      const layout = computeIntentFlowLayout(flow, {
        nodeHeights: new Map([
          ['a', 0],
          ['b', -1],
          ['c', Number.NaN],
        ]),
      });
      for (const node of layout.nodes) {
        expect(node.height).toBe(measureCardHeight(flow.nodes.find(({ id }) => id === node.id)!));
      }
    });

    it('long intent produces a card taller than the minimum', () => {
      const flow: IntentFlow = {
        flowLabel: 'auto',
        nodes: [shortNode, longIntentNode],
        edges: [{ from: 's', to: 'l', kind: 'sequence' }],
      };
      const layout = computeIntentFlowLayout(flow);
      const l = layout.nodes.find((n) => n.id === 'l')!;
      const s = layout.nodes.find((n) => n.id === 's')!;
      expect(l.height).toBeGreaterThan(s.height);
      expect(l.height).toBeGreaterThan(CARD_MIN_HEIGHT);
    });

    it('same-depth siblings share the same y (row anchored at top)', () => {
      const flow: IntentFlow = {
        flowLabel: 'row',
        nodes: [
          { id: 'root', label: 'R', type: 'decision' },
          { id: 'a', label: 'A', type: 'process' },
          { id: 'b', label: 'B', type: 'process', intent: longIntent },
          { id: 'c', label: 'C', type: 'process' },
        ],
        edges: [
          { from: 'root', to: 'a', kind: 'branch', label: '1' },
          { from: 'root', to: 'b', kind: 'branch', label: '2' },
          { from: 'root', to: 'c', kind: 'branch', label: '3' },
        ],
      };
      const layout = computeIntentFlowLayout(flow);
      const [na, nb, nc] = ['a', 'b', 'c'].map((id) => layout.nodes.find((n) => n.id === id)!);
      expect(na.y).toBe(nb.y);
      expect(nb.y).toBe(nc.y);
    });

    it('a tall card at depth d pushes the next depth down by at least card.height + ROW_GAP', () => {
      const flow: IntentFlow = {
        flowLabel: 'stacked',
        nodes: [
          { id: 'top', label: 'Top', type: 'process', intent: longIntent },
          { id: 'bottom', label: 'Bottom', type: 'end' },
        ],
        edges: [{ from: 'top', to: 'bottom', kind: 'sequence' }],
      };
      const layout = computeIntentFlowLayout(flow);
      const top = layout.nodes.find((n) => n.id === 'top')!;
      const bottom = layout.nodes.find((n) => n.id === 'bottom')!;
      const rowStep = bottom.y - top.y;
      expect(rowStep).toBeGreaterThanOrEqual(top.height + ROW_GAP);
      // Also: the tall top card must have grown beyond CARD_MIN_HEIGHT, so
      // rowStep > ROW_HEIGHT (the floor) — proving the row step is not clipped.
      expect(top.height).toBeGreaterThan(CARD_MIN_HEIGHT);
      expect(rowStep).toBeGreaterThan(ROW_HEIGHT);
    });

    it('ROW_HEIGHT is a floor, not a ceiling — a tall row still exceeds it', () => {
      const flow: IntentFlow = {
        flowLabel: 'floor-not-ceiling',
        nodes: [
          { id: 'top', label: 'Top', type: 'process', intent: longIntent },
          { id: 'bottom', label: 'Bottom', type: 'end' },
        ],
        edges: [{ from: 'top', to: 'bottom', kind: 'sequence' }],
      };
      const layout = computeIntentFlowLayout(flow);
      const top = layout.nodes.find((n) => n.id === 'top')!;
      const bottom = layout.nodes.find((n) => n.id === 'bottom')!;
      expect(bottom.y - top.y).toBeGreaterThan(ROW_HEIGHT);
    });
  });
});
