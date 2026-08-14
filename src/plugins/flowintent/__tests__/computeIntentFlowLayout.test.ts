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
  MAX_ISLAND_ROW,
} from '../ui/layout/computeIntentFlowLayout';
import { makeIntentFlow } from './testUtils';
import type { IntentFlow, IntentFlowNode } from '../types';

const SAMPLE_PATH = path.join(__dirname, 'sample', 'sample.flowjam-intent.json');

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
        { id: 'a', label: 'A', type: 'start' },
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
        { id: 'a', label: 'A', type: 'start' },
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

  it('uses a deterministic fallback for a root feeding a non-loop-back cycle', () => {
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
    const first = computeIntentFlowLayout(flow);
    const second = computeIntentFlowLayout(flow);
    expect(first.nodes.map((node) => node.id)).toEqual(['root', 'a', 'b']);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });

  it('uses the first input node as a deterministic pseudo-root for a rootless cycle', () => {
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
    const layout = computeIntentFlowLayout(flow);
    expect(layout.nodes.map((node) => node.id)).toEqual(['b', 'a']);
    expect(layout.nodes[0].y).toBe(CANVAS_PADDING);
    expect(layout.nodes[1].y).toBe(CANVAS_PADDING + ROW_HEIGHT);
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

  it('routes same-depth fallback edges without crossing either card', () => {
    const flow: IntentFlow = {
      flowLabel: 'sibling-jump',
      nodes: [
        { id: 'd', label: 'D', type: 'decision' },
        { id: 'y', label: 'Y', type: 'process' },
        { id: 'n', label: 'N', type: 'end' },
      ],
      edges: [
        { from: 'd', to: 'y', kind: 'branch', label: 'Yes' },
        { from: 'd', to: 'n', kind: 'branch', label: 'No' },
        { from: 'y', to: 'n', kind: 'sequence' },
        // A non-loop-back cycle selects the deterministic BFS fallback, where
        // y and n remain siblings and exercise the horizontal route.
        { from: 'n', to: 'y', kind: 'sequence' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    const nodeById = Object.fromEntries(layout.nodes.map((n) => [n.id, n]));
    const yNode = nodeById.y;
    const nNode = nodeById.n;
    const sibling = layout.edges.find((e) => e.from === 'y' && e.to === 'n');
    expect(sibling).toBeDefined();

    const coords = Array.from(sibling!.d.matchAll(/[-\d.]+,[-\d.]+/g)).map((m) => {
      const [x, y] = m[0].split(',').map(Number);
      return { x, y };
    });
    const yLeft = yNode.x - yNode.width / 2;
    const yRight = yNode.x + yNode.width / 2;
    const nLeft = nNode.x - nNode.width / 2;
    const nRight = nNode.x + nNode.width / 2;
    const yTop = yNode.y;
    const yBottom = yNode.y + yNode.height;
    const nTop = nNode.y;
    const nBottom = nNode.y + nNode.height;

    expect(coords[0].x).toBeCloseTo(yRight);
    expect(coords[coords.length - 1].x).toBeCloseTo(nLeft);
    for (const p of coords) {
      const insideY = p.x > yLeft && p.x < yRight && p.y > yTop && p.y < yBottom;
      const insideN = p.x > nLeft && p.x < nRight && p.y > nTop && p.y < nBottom;
      expect(insideY).toBe(false);
      expect(insideN).toBe(false);
    }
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

    // Pull the horizontal-segment y from each path (the middle two vertices of
    // the L-route share the bus y). Both inbound edges must turn at the same y.
    const busY = (dAttr: string): number => {
      const pts = Array.from(dAttr.matchAll(/[-\d.]+,([-\d.]+)/g)).map((m) => Number(m[1]));
      return pts[1]; // first elbow
    };
    expect(busY(leftToMerge!.d)).toBeCloseTo(busY(rightToMerge!.d));
    // And that shared bus sits just above the destination card's top.
    const mergeNode = layout.nodes.find((n) => n.id === 'merge')!;
    expect(busY(leftToMerge!.d)).toBeLessThan(mergeNode.y);
  });

  it('places a downward branch label on its horizontal bus segment (not floating above)', () => {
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
      // Vertices of the L-route; the label y must equal the horizontal run's y.
      const ys = Array.from(e.d.matchAll(/[-\d.]+,([-\d.]+)/g)).map((m) => Number(m[1]));
      const horizontalY = ys[1]; // the elbow / bus y
      expect(e.labelY).toBeCloseTo(horizontalY);
    }
  });

  it('loop-back edge uses a cubic bezier ("C"); plain sequence does not', () => {
    const flow: IntentFlow = {
      flowLabel: 'shapes',
      nodes: [
        { id: 'a', label: 'A', type: 'start' },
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
    expect(loop!.d).toContain('C');
  });

  it('routes upward fault edges with square 90° elbows (no curve), unlike loop-back', () => {
    // A shared fault handler ABOVE two deeper steps: each fault edge points back
    // up to it. These upward edges must use straight/right-angle segments (the
    // reported bug: some faults curved), reserving the bezier for loop-back.
    const flow: IntentFlow = {
      flowLabel: 'fault-shape',
      nodes: [
        { id: 'handler', label: 'Fault Handler', type: 'process' },
        { id: 'step1', label: 'Step 1', type: 'process' },
        { id: 'step2', label: 'Step 2', type: 'process' },
      ],
      edges: [
        { from: 'handler', to: 'step1', kind: 'sequence' },
        { from: 'step1', to: 'step2', kind: 'sequence' },
        { from: 'step1', to: 'handler', kind: 'fault' },
        { from: 'step2', to: 'handler', kind: 'fault' },
      ],
    };
    const layout = computeIntentFlowLayout(flow);
    const faults = layout.edges.filter((e) => e.kind === 'fault');
    expect(faults).toHaveLength(2);

    for (const f of faults) {
      // Straight/orthogonal only: no cubic-bezier command anywhere in the path.
      expect(f.d).not.toContain('C');
      // Every segment is axis-aligned — consecutive vertices share x or y.
      const pts = Array.from(f.d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)).map((m) => ({
        x: Number(m[1]),
        y: Number(m[2]),
      }));
      expect(pts.length).toBeGreaterThanOrEqual(2);
      for (let i = 1; i < pts.length; i++) {
        const sameX = Math.abs(pts[i].x - pts[i - 1].x) < 1e-6;
        const sameY = Math.abs(pts[i].y - pts[i - 1].y) < 1e-6;
        expect(sameX || sameY).toBe(true);
      }
    }

    // The two faults into the same handler ride different vertical lanes, so the
    // channel x of one differs from the other (they don't draw on top).
    const channelX = (dAttr: string): number => {
      const xs = Array.from(dAttr.matchAll(/(-?[\d.]+),/g)).map((m) => Number(m[1]));
      return Math.max(...xs); // the side channel is the rightmost x in the route
    };
    expect(channelX(faults[0].d)).not.toBeCloseTo(channelX(faults[1].d));

    // The wider channel still lies within the canvas (width folds in edge x's).
    for (const f of faults) {
      expect(channelX(f.d)).toBeLessThan(layout.canvasWidth);
    }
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

  it('chunks many un-depthed nodes across multiple rows with bounded width ([6546444])', () => {
    // A disconnected CYCLE of 20 nodes: every member has in-degree 1, so none is
    // a root and none is reached by BFS from the main component's root — they all
    // fall into `assignDepths`'s un-depthed tail. (Truly isolated nodes have
    // in-degree 0 → they become roots at depth 0, so a cycle is what exercises
    // the tail.) Before the fix the tail dumped all 20 into a single row, making
    // the canvas ~20×COL_WIDTH wide; the fix wraps them across bounded rows.
    const ISLAND = 20;
    const islandNodes: IntentFlowNode[] = Array.from({ length: ISLAND }, (_, i) => ({
      id: `i${i}`,
      label: `Island ${i}`,
      type: 'process',
    }));
    const islandEdges = islandNodes.map((n, i) => ({
      from: n.id,
      to: islandNodes[(i + 1) % ISLAND].id,
      kind: 'sequence' as const,
    }));
    const flow: IntentFlow = {
      flowLabel: 'big-island',
      nodes: [{ id: 'root', label: 'Root', type: 'start' }, ...islandNodes],
      edges: [...islandEdges],
    };
    const layout = computeIntentFlowLayout(flow);

    // No node dropped.
    expect(layout.nodes.length).toBe(ISLAND + 1);

    // The island spans more than one row (distinct y values), not one giant row.
    const islandYs = new Set(layout.nodes.filter((n) => n.id.startsWith('i')).map((n) => n.y));
    expect(islandYs.size).toBe(Math.ceil(ISLAND / MAX_ISLAND_ROW));
    const nodesPerIslandRow = [...islandYs].map(
      (y) => layout.nodes.filter((n) => n.id.startsWith('i') && n.y === y).length
    );
    expect(nodesPerIslandRow).toEqual([6, 6, 6, 2]);

    // Canvas width stays bounded — nowhere near the ~20×COL_WIDTH a single row of
    // 20 cards would demand.
    expect(layout.canvasWidth).toBeLessThan(ISLAND * COL_WIDTH);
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
