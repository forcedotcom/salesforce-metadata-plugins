/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

// `Graph.tsx` pulls in React Flow's stylesheet as a side-effect import; Jest
// has no CSS transformer, so stub it before any module under test loads.
jest.mock('@xyflow/react/dist/style.css', () => ({}), { virtual: true });

import * as graphIndex from '../index';
import { Graph as GraphDirect } from '../Graph';
import { applyOverviewLayout as applyOverviewLayoutDirect } from '../ast/graph-layout';
import { graphNodeTypes as graphNodeTypesDirect } from '../components/nodes';

describe('graph/index barrel', () => {
  it('re-exports Graph from ./Graph', () => {
    expect(graphIndex.Graph).toBe(GraphDirect);
    expect(typeof graphIndex.Graph).toBe('function');
  });

  it('re-exports applyOverviewLayout from ./ast/graph-layout', () => {
    expect(graphIndex.applyOverviewLayout).toBe(applyOverviewLayoutDirect);
    expect(typeof graphIndex.applyOverviewLayout).toBe('function');
  });

  it('re-exports graphNodeTypes from ./components/nodes', () => {
    expect(graphIndex.graphNodeTypes).toBe(graphNodeTypesDirect);
    expect(Object.keys(graphIndex.graphNodeTypes).sort()).toEqual([
      'junction',
      'meta',
      'start-agent',
      'subagent',
    ]);
  });

  it('exposes only the documented runtime surface', () => {
    // Type-only re-exports (GraphProps, GraphNode, GraphEdge, GraphNodeData,
    // GraphNodeType, AgentScriptAST) are erased at runtime, so the barrel's
    // value-level exports are exactly these three.
    expect(Object.keys(graphIndex).sort()).toEqual([
      'Graph',
      'applyOverviewLayout',
      'graphNodeTypes',
    ]);
  });
});
