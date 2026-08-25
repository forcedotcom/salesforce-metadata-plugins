/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { IntentFlow } from '../types/index.js';
import { analyzeFlowBuilderGraph } from '../types/analyzeFlowBuilderGraph.js';

describe('analyzeFlowBuilderGraph', () => {
  it('preserves depth-first context ownership across nested fault and loop regions', () => {
    const flow: IntentFlow = {
      flowLabel: 'Nested execution contexts',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'work', label: 'Work', type: 'process' },
        { id: 'main', label: 'Main', type: 'process' },
        { id: 'fault-entry', label: 'Fault entry', type: 'process' },
        { id: 'fault-loop', label: 'Fault loop', type: 'loop' },
        { id: 'fault-body', label: 'Fault body', type: 'process' },
        { id: 'handler-done', label: 'Handler done', type: 'process' },
        { id: 'end', label: 'End', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'work' },
        { from: 'work', to: 'main' },
        { from: 'work', to: 'fault-entry', kind: 'fault' },
        { from: 'fault-entry', to: 'fault-loop' },
        { from: 'fault-loop', to: 'fault-body', label: 'For Each' },
        { from: 'fault-loop', to: 'handler-done', label: 'After Last' },
        { from: 'fault-body', to: 'fault-loop', kind: 'loop-back' },
        { from: 'handler-done', to: 'main' },
        { from: 'main', to: 'end' },
      ],
    };

    const analysis = analyzeFlowBuilderGraph(flow);
    const faultContext = 'root|fault:work:2';
    expect([...analysis.contextByNode]).toEqual([
      ['start', 'root'],
      ['work', 'root'],
      ['main', 'root'],
      ['end', 'root'],
      ['fault-entry', faultContext],
      ['fault-loop', faultContext],
      ['fault-body', `${faultContext}|loop:fault-loop`],
      ['handler-done', faultContext],
    ]);
    expect([...analysis.crossContextEdgeIndexes]).toEqual([7]);
    expect(analysis.roleByEdgeIndex.get(7)).toBe('go-to');
    expect([...analysis.faultPathEdgeIndexes]).toEqual([2, 3, 4, 5, 6, 7]);
  });

  it('analyzes a graph beyond the recursive JavaScript stack limit', () => {
    const nodeCount = 15_000;
    const nodes: IntentFlow['nodes'] = Array.from({ length: nodeCount }, (_, index) => ({
      id: `node-${index}`,
      label: `Node ${index}`,
      type: index === 0 ? 'start' : index === nodeCount - 1 ? 'end' : 'process',
    }));
    const edges: IntentFlow['edges'] = Array.from({ length: nodeCount - 1 }, (_, index) => ({
      from: `node-${index}`,
      to: `node-${index + 1}`,
    }));

    const analysis = analyzeFlowBuilderGraph({ flowLabel: 'Deep graph', nodes, edges });

    expect(analysis.contextByNode.size).toBe(nodeCount);
    expect(analysis.topologicalOrder).toHaveLength(nodeCount);
    expect(analysis.crossContextEdgeIndexes.size).toBe(0);
    expect(analysis.roleByEdgeIndex.size).toBe(nodeCount - 1);
  });

  it('selects the same nearest merge for a wide Decision without comparator rescans', () => {
    const outcomeCount = 64;
    const nodes: IntentFlow['nodes'] = [
      { id: 'start', label: 'Start', type: 'start' },
      { id: 'decision', label: 'Decision', type: 'decision' },
      ...Array.from({ length: outcomeCount }, (_, index) => ({
        id: `outcome-${index}`,
        label: `Outcome ${index}`,
        type: 'process' as const,
      })),
      { id: 'merge', label: 'Merge', type: 'end' },
    ];
    const edges: IntentFlow['edges'] = [
      { from: 'start', to: 'decision' },
      ...Array.from({ length: outcomeCount }, (_, index) => ({
        from: 'decision',
        to: `outcome-${index}`,
        kind: 'branch' as const,
        label: `Outcome ${index}`,
      })),
      ...Array.from({ length: outcomeCount }, (_, index) => ({
        from: `outcome-${index}`,
        to: 'merge',
      })),
    ];

    const analysis = analyzeFlowBuilderGraph({ flowLabel: 'Wide Decision', nodes, edges });

    expect(analysis.mergeByBranchingNode.get('decision')).toBe('merge');
    expect(analysis.mergeOwnerByNode.get('merge')).toBe('decision');
    expect(analysis.mergeTailEdgeIndexes.size).toBe(outcomeCount);
  });
});
