/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { EdgeLayer, EndpointLayer } from '../ui/components/Edge.js';
import type { LayoutedEdge, LayoutedTrunk } from '../ui/layout/computeIntentFlowLayout.js';

function returnEdge(from: string, isFaultPath: boolean): LayoutedEdge {
  return {
    from,
    to: 'loop',
    kind: 'loop-back',
    d: 'M100,100 L100,140',
    startX: 100,
    startY: 100,
    endX: 40,
    endY: 20,
    labelX: 100,
    labelY: 120,
    isFaultPath,
  };
}

/** Collect elements in a React element tree (layers are hook-free, so they can be called directly). */
function collectElements(
  node: React.ReactNode,
  predicate: (props: Record<string, unknown>) => boolean,
  found: Array<Record<string, unknown>> = []
): Array<Record<string, unknown>> {
  if (Array.isArray(node)) {
    node.forEach((child) => collectElements(child, predicate, found));
  } else if (React.isValidElement(node)) {
    const props = node.props as Record<string, unknown>;
    if (predicate(props)) {
      found.push(props);
    }
    collectElements(props.children as React.ReactNode, predicate, found);
  }
  return found;
}

function classNamesOf(props: Record<string, unknown>): string[] {
  return typeof props.className === 'string' ? props.className.split(/\s+/) : [];
}

function arrowAnchors(edges: LayoutedEdge[], trunks: LayoutedTrunk[]) {
  const tree = EndpointLayer({ edges, trunks, ports: [], width: 1000, height: 1000 });
  return collectElements(tree, (props) => classNamesOf(props).includes('edge-arrow-anchor'));
}

function expectedArrowCount(edges: LayoutedEdge[], trunks: LayoutedTrunk[]): number {
  return (
    trunks.filter((trunk) => trunk.face === 'top' || trunk.face === 'left').length +
    edges.filter((edge) => edge.usesOwnTargetArrow).length
  );
}

function pathClasses(edges: LayoutedEdge[], trunks: LayoutedTrunk[]): string[][] {
  const tree = EdgeLayer({ edges, trunks, width: 1000, height: 1000 });
  return collectElements(tree, (props) => classNamesOf(props).includes('edge-path')).map(
    classNamesOf
  );
}

describe('loop return rendering', () => {
  it.each([
    { name: 'normal', faults: [false, false], railFault: false },
    { name: 'mixed', faults: [false, true], railFault: false },
    { name: 'all-fault', faults: [true, true], railFault: true },
  ])('renders one shared arrow and per-path styling for $name returns', ({ faults, railFault }) => {
    const edges = faults.map((fault, index) => returnEdge(`source-${index}`, fault));
    const rail: LayoutedTrunk = {
      nodeId: 'loop',
      face: 'left',
      d: 'M200,140 L20,140 L20,20 L40,20',
      isFaultPath: railFault,
    };
    for (const [index, edge] of edges.entries()) {
      const [classes] = pathClasses([edge], []);
      expect(classes).toContain('edge-path--loop-back');
      expect(classes.includes('edge-path--fault')).toBe(faults[index]);
    }
    const [railClasses] = pathClasses([], [rail]);
    expect(railClasses).toContain('edge-trunk');
    expect(railClasses.includes('edge-path--fault')).toBe(railFault);
    const arrows = arrowAnchors(edges, [rail]);
    expect(arrows).toHaveLength(expectedArrowCount(edges, [rail]));
    expect(arrows).toHaveLength(1);
    expect(arrows[0].d).toBe(rail.d);
    expect(arrows[0].markerEnd).toBe(`url(#flowintent-${railFault ? 'fault-' : ''}edge-arrow)`);
  });

  it.each([false, true])('renders an owned arrow for a single return (fault: %s)', (fault) => {
    const edge = { ...returnEdge('source', fault), usesOwnTargetArrow: true };
    const arrows = arrowAnchors([edge], []);
    expect(arrows).toHaveLength(expectedArrowCount([edge], []));
    expect(arrows).toHaveLength(1);
    expect(arrows[0].d).toBe(edge.d);
    expect(arrows[0].markerEnd).toBe(`url(#flowintent-${fault ? 'fault-' : ''}edge-arrow)`);
  });

  it('renders a separate shared arrow for each nested loop', () => {
    const inner = returnEdge('inner-source', false);
    const outer = { ...returnEdge('outer-source', false), to: 'outer' };
    const trunks: LayoutedTrunk[] = [
      { nodeId: 'loop', face: 'left', d: 'M200,140 L20,140 L20,20 L40,20', isFaultPath: false },
      { nodeId: 'outer', face: 'left', d: 'M300,240 L0,240 L0,0 L40,0', isFaultPath: false },
    ];
    const arrows = arrowAnchors([inner, outer], trunks);
    expect(arrows).toHaveLength(expectedArrowCount([inner, outer], trunks));
    expect(arrows).toHaveLength(2);
    expect(arrows.map((arrow) => arrow.d)).toEqual(trunks.map((trunk) => trunk.d));
  });
});
