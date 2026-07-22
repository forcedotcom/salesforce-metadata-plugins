/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { edgeGeometry } from '../ui/components/FlowVisualization/routing/edges';
import {
  FAULT_BADGE_W,
  FAULT_STUB_LEN,
  NODE_H,
  NODE_W,
  Placed,
} from '../ui/components/FlowVisualization/layout/types';
import type { FlowEdgeView, FlowNodeView } from '../types/FlowData';

function node(id: string): FlowNodeView {
  return {
    id,
    kind: 'assignment',
    label: id,
    typeLabel: 'Assignment',
    metaTypeLabel: 'Assignment',
    details: [],
    autoLabel: false,
  };
}

function placed(id: string, x: number, y: number, w = NODE_W, h = NODE_H): Placed {
  return { node: node(id), x, y, w, h, cx: x + w / 2 };
}

/**
 * Count polyline legs in a path. Corners are rounded as `L p1 Q corner p2`,
 * which keeps the original `L` count intact (each interior corner still
 * bookends two straight legs). So counting `L` commands still yields the
 * original leg count.
 */
function segmentCount(d: string): number {
  return (d.match(/L /g) ?? []).length;
}

/**
 * Parse a path into an ordered list of waypoints. Understands `M x y`,
 * `L x y`, and `Q cx cy x y` (rounded corners); for `Q` we take the corner
 * control point (`cx cy`) as the waypoint so downstream tests can reason
 * about the original orthogonal geometry.
 */
function pathPoints(d: string): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  const tokens = d.trim().split(/\s+/);
  let i = 0;
  while (i < tokens.length) {
    const cmd = tokens[i];
    if (cmd === 'M' || cmd === 'L') {
      out.push({ x: Number(tokens[i + 1]), y: Number(tokens[i + 2]) });
      i += 3;
    } else if (cmd === 'Q') {
      // Q cx cy x y — treat the control point as the corner waypoint.
      out.push({ x: Number(tokens[i + 1]), y: Number(tokens[i + 2]) });
      i += 5;
    } else {
      i += 1;
    }
  }
  return out;
}

/** Does the polyline `d` cross the axis-aligned rect `box`? Endpoints exempt. */
function pathCrossesBox(d: string, box: { x: number; y: number; w: number; h: number }): boolean {
  const pts = pathPoints(d);
  const bx1 = box.x;
  const bx2 = box.x + box.w;
  const by1 = box.y;
  const by2 = box.y + box.h;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (a.x === b.x) {
      const lo = Math.min(a.y, b.y);
      const hi = Math.max(a.y, b.y);
      if (a.x > bx1 && a.x < bx2 && lo < by2 && hi > by1) {
        return true;
      }
    } else if (a.y === b.y) {
      const lo = Math.min(a.x, b.x);
      const hi = Math.max(a.x, b.x);
      if (a.y > by1 && a.y < by2 && lo < bx2 && hi > bx1) {
        return true;
      }
    }
  }
  return false;
}

describe('edgeGeometry — collapsed fault stub', () => {
  it('draws a short horizontal stub with the label at the badge center', () => {
    const from = placed('A', 100, 100);
    const edge: FlowEdgeView = { from: 'A', to: 'FaultStub', isFaultStub: true };
    const { d, lx, ly } = edgeGeometry(edge, from, undefined);
    const sx = 100 + NODE_W;
    const sy = 100 + NODE_H / 2;
    expect(d).toBe(`M ${sx} ${sy} L ${sx + FAULT_STUB_LEN} ${sy}`);
    expect(lx).toBe(sx + FAULT_STUB_LEN + FAULT_BADGE_W / 2);
    expect(ly).toBe(sy);
  });

  it('treats a fault edge with no target as a stub', () => {
    const from = placed('A', 0, 0);
    const edge: FlowEdgeView = { from: 'A', to: 'X', isFault: true };
    const { d } = edgeGeometry(edge, from, undefined);
    expect(d).toContain(`L ${NODE_W + FAULT_STUB_LEN}`);
  });
});

describe('edgeGeometry — fault to target', () => {
  it('draws a straight horizontal hop when source and target share a Y', () => {
    const from = placed('A', 100, 100);
    const to = placed('B', 500, 100);
    const edge: FlowEdgeView = { from: 'A', to: 'B', isFault: true };
    const { d } = edgeGeometry(edge, from, to);
    expect(segmentCount(d)).toBe(1);
    expect(d).toMatch(/^M \d+ \d+ L \d+ \d+$/);
  });

  it('L-routes into target top when target sits below the source', () => {
    const from = placed('A', 100, 100);
    const to = placed('B', 500, 300);
    const edge: FlowEdgeView = { from: 'A', to: 'B', isFault: true };
    const { d } = edgeGeometry(edge, from, to, [from, to]);
    // L-shape has 2 legs: horizontal from source-right → vertical drop into
    // target-top. Flow Builder parity for a Decision-branch fault chain.
    expect(segmentCount(d)).toBe(2);
    const pts = pathPoints(d);
    // Final waypoint is the target's top-center.
    const last = pts[pts.length - 1];
    expect(last.x).toBe(to.cx);
    expect(last.y).toBe(to.y);
  });

  it('elbow-routes when source and target rows disagree but target sits above the source', () => {
    const from = placed('A', 100, 300);
    const to = placed('B', 500, 100);
    const edge: FlowEdgeView = { from: 'A', to: 'B', isFault: true };
    const { d } = edgeGeometry(edge, from, to, [from, to]);
    // Elbow has 3 legs: horizontal, vertical, horizontal.
    expect(segmentCount(d)).toBe(3);
  });
});

describe('edgeGeometry — main connector', () => {
  it('draws a straight drop when target column matches source column', () => {
    const from = placed('A', 100, 100);
    const to = placed('B', 100, 300);
    const edge: FlowEdgeView = { from: 'A', to: 'B' };
    const { d, lx, ly } = edgeGeometry(edge, from, to);
    expect(segmentCount(d)).toBe(1);
    expect(lx).toBe(from.cx);
    // Label sits somewhere between the two boxes.
    expect(ly).toBeGreaterThan(from.y + from.h);
    expect(ly).toBeLessThan(to.y);
  });

  it('fans out through a horizontal bar when the target is in a different column', () => {
    const from = placed('A', 100, 100);
    const to = placed('B', 500, 300);
    const edge: FlowEdgeView = { from: 'A', to: 'B' };
    const { d, lx } = edgeGeometry(edge, from, to, [from, to]);
    // Stub → bar → drop: 3 segments in the clear-column case.
    expect(segmentCount(d)).toBe(3);
    expect(lx).toBe(to.cx);
  });

  it('routes around a blocking box in the target column without crossing it', () => {
    const from = placed('A', 0, 0);
    const to = placed('B', 400, 400);
    // Block sits in the target column between the two rows.
    const blocker = placed('X', 400, 200);
    const edge: FlowEdgeView = { from: 'A', to: 'B' };
    const { d } = edgeGeometry(edge, from, to, [from, to, blocker]);
    // The path may take the near-target elbow (3 segments) or divert
    // through a gutter (5 segments) — either is fine as long as it doesn't
    // cut through the blocker.
    expect(pathCrossesBox(d, blocker)).toBe(false);
  });

  it('degenerate case: no target renders a zero-length hop', () => {
    const from = placed('A', 0, 0);
    const edge: FlowEdgeView = { from: 'A', to: 'X' };
    const { d } = edgeGeometry(edge, from, undefined);
    // "M x y L x y" with the same coords.
    expect(d).toMatch(/^M (\d+) (\d+) L \1 \2$/);
  });
});

describe('edgeGeometry — clearGutterX indirect coverage', () => {
  it('finds a route that clears every blocking box even when the target column is walled', () => {
    const from = placed('A', 0, 0);
    const to = placed('B', 400, 400);
    // Wall of boxes shielding the target column between rows.
    const wall: Placed[] = [];
    for (let i = 0; i < 3; i++) {
      wall.push(placed(`W${i}`, 400 - NODE_W / 2 + i * 4, 100 + i * 30));
    }
    const edge: FlowEdgeView = { from: 'A', to: 'B' };
    const { d } = edgeGeometry(edge, from, to, [from, to, ...wall]);
    for (const w of wall) {
      expect(pathCrossesBox(d, w)).toBe(false);
    }
  });
});
