/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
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

function renderArrows(edges: LayoutedEdge[], trunks: LayoutedTrunk[]): string {
  return renderToStaticMarkup(
    React.createElement(EndpointLayer, {
      edges,
      trunks,
      ports: [],
      width: 1000,
      height: 1000,
    })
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
      const svg = renderToStaticMarkup(
        React.createElement(EdgeLayer, {
          edges: [edge],
          trunks: [],
          width: 1000,
          height: 1000,
        })
      );
      expect(svg).toContain(
        `class="edge-path edge-path--loop-back${faults[index] ? ' edge-path--fault' : ''}"`
      );
    }
    const railSvg = renderToStaticMarkup(
      React.createElement(EdgeLayer, {
        edges: [],
        trunks: [rail],
        width: 1000,
        height: 1000,
      })
    );
    expect(railSvg).toContain(
      `class="edge-path edge-trunk${railFault ? ' edge-path--fault' : ''}"`
    );
    const arrows = renderArrows(edges, [rail]);
    expect(arrows.match(/class="edge-arrow-anchor"/g)).toHaveLength(1);
    expect(arrows).toContain(`d="${rail.d}"`);
    expect(arrows).toContain(
      `marker-end="url(#flowintent-${railFault ? 'fault-' : ''}edge-arrow)"`
    );
  });

  it.each([false, true])('renders an owned arrow for a single return (fault: %s)', (fault) => {
    const edge = { ...returnEdge('source', fault), usesOwnTargetArrow: true };
    const arrows = renderArrows([edge], []);
    expect(arrows.match(/class="edge-arrow-anchor"/g)).toHaveLength(1);
    expect(arrows).toContain(`d="${edge.d}"`);
    expect(arrows).toContain(`marker-end="url(#flowintent-${fault ? 'fault-' : ''}edge-arrow)"`);
  });

  it('renders a separate shared arrow for each nested loop', () => {
    const inner = returnEdge('inner-source', false);
    const outer = { ...returnEdge('outer-source', false), to: 'outer' };
    const trunks: LayoutedTrunk[] = [
      { nodeId: 'loop', face: 'left', d: 'M200,140 L20,140 L20,20 L40,20', isFaultPath: false },
      { nodeId: 'outer', face: 'left', d: 'M300,240 L0,240 L0,0 L40,0', isFaultPath: false },
    ];
    const arrows = renderArrows([inner, outer], trunks);
    expect(arrows.match(/class="edge-arrow-anchor"/g)).toHaveLength(2);
    for (const trunk of trunks) {
      expect(arrows).toContain(`d="${trunk.d}"`);
    }
  });
});
