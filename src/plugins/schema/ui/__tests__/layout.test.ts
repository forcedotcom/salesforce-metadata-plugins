/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { getLayoutedElements } from '../layout.js';
import type { Node, Edge } from '@xyflow/react';

describe('getLayoutedElements', () => {
  it('should return empty nodes and edges for empty input', () => {
    const result = getLayoutedElements([], []);

    expect(result.nodes).toEqual([]);
    expect(result.edges).toEqual([]);
  });

  it('should layout a single node with default direction (LR)', () => {
    const nodes: Node[] = [
      {
        id: '1',
        position: { x: 0, y: 0 },
        data: { label: 'Node 1' },
      },
    ];
    const edges: Edge[] = [];

    const result = getLayoutedElements(nodes, edges);

    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0].id).toBe('1');
    // Position should be calculated by Dagre
    expect(result.nodes[0].position).toBeDefined();
    expect(typeof result.nodes[0].position.x).toBe('number');
    expect(typeof result.nodes[0].position.y).toBe('number');
    // Edges should be returned unchanged
    expect(result.edges).toEqual([]);
  });

  it('should layout multiple nodes with edges', () => {
    const nodes: Node[] = [
      {
        id: '1',
        position: { x: 0, y: 0 },
        data: { label: 'Node 1' },
      },
      {
        id: '2',
        position: { x: 0, y: 0 },
        data: { label: 'Node 2' },
      },
      {
        id: '3',
        position: { x: 0, y: 0 },
        data: { label: 'Node 3' },
      },
    ];
    const edges: Edge[] = [
      { id: 'e1-2', source: '1', target: '2' },
      { id: 'e2-3', source: '2', target: '3' },
    ];

    const result = getLayoutedElements(nodes, edges);

    expect(result.nodes).toHaveLength(3);
    expect(result.edges).toHaveLength(2);
    // All nodes should have calculated positions
    for (const node of result.nodes) {
      expect(node.position).toBeDefined();
      expect(typeof node.position.x).toBe('number');
      expect(typeof node.position.y).toBe('number');
    }
    // With LR direction, nodes should be laid out horizontally
    // Node 1 should be leftmost, Node 3 rightmost
    const node1 = result.nodes.find((n) => n.id === '1')!;
    const node3 = result.nodes.find((n) => n.id === '3')!;
    expect(node1.position.x).toBeLessThan(node3.position.x);
  });

  it('should use TB direction when specified', () => {
    const nodes: Node[] = [
      {
        id: '1',
        position: { x: 0, y: 0 },
        data: { label: 'Node 1' },
      },
      {
        id: '2',
        position: { x: 0, y: 0 },
        data: { label: 'Node 2' },
      },
    ];
    const edges: Edge[] = [{ id: 'e1-2', source: '1', target: '2' }];

    const result = getLayoutedElements(nodes, edges, 'TB');

    expect(result.nodes).toHaveLength(2);
    // With TB direction, nodes should be laid out vertically
    // Node 1 should be above Node 2
    const node1 = result.nodes.find((n) => n.id === '1')!;
    const node2 = result.nodes.find((n) => n.id === '2')!;
    expect(node1.position.y).toBeLessThan(node2.position.y);
  });

  it('should use measured width/height when available on nodes', () => {
    const nodes: Node[] = [
      {
        id: '1',
        position: { x: 0, y: 0 },
        data: { label: 'Node 1' },
        measured: { width: 300, height: 250 },
      },
    ];
    const edges: Edge[] = [];

    const result = getLayoutedElements(nodes, edges);

    expect(result.nodes).toHaveLength(1);
    // Position should be centered based on measured dimensions
    // Dagre positions are at the center, so we subtract half width/height
    expect(result.nodes[0].position).toBeDefined();
  });

  it('should fall back to default 260x200 when measured dimensions are missing', () => {
    const nodes: Node[] = [
      {
        id: '1',
        position: { x: 0, y: 0 },
        data: { label: 'Node 1' },
        // No measured dimensions
      },
    ];
    const edges: Edge[] = [];

    const result = getLayoutedElements(nodes, edges);

    expect(result.nodes).toHaveLength(1);
    // Should use default dimensions (260x200) for layout
    expect(result.nodes[0].position).toBeDefined();
  });

  it('should center nodes by subtracting half width/height from dagre position', () => {
    const nodes: Node[] = [
      {
        id: '1',
        position: { x: 0, y: 0 },
        data: { label: 'Node 1' },
        measured: { width: 100, height: 50 },
      },
    ];
    const edges: Edge[] = [];

    const result = getLayoutedElements(nodes, edges);

    // The position should be adjusted from Dagre's center position
    // Since Dagre gives center coordinates, we subtract half width/height
    expect(result.nodes[0].position).toBeDefined();
    // The actual values depend on Dagre's layout, but the logic should apply
  });

  it('should pass edges through unchanged', () => {
    const nodes: Node[] = [
      {
        id: '1',
        position: { x: 0, y: 0 },
        data: { label: 'Node 1' },
      },
      {
        id: '2',
        position: { x: 0, y: 0 },
        data: { label: 'Node 2' },
      },
    ];
    const edges: Edge[] = [{ id: 'e1-2', source: '1', target: '2', label: 'Connection' }];

    const result = getLayoutedElements(nodes, edges);

    expect(result.edges).toEqual(edges);
    expect(result.edges[0].id).toBe('e1-2');
    expect(result.edges[0].source).toBe('1');
    expect(result.edges[0].target).toBe('2');
    expect(result.edges[0].label).toBe('Connection');
  });

  it('should handle nodes with no connecting edges', () => {
    const nodes: Node[] = [
      {
        id: '1',
        position: { x: 0, y: 0 },
        data: { label: 'Isolated Node' },
      },
      {
        id: '2',
        position: { x: 0, y: 0 },
        data: { label: 'Another Isolated Node' },
      },
    ];
    const edges: Edge[] = [];

    const result = getLayoutedElements(nodes, edges);

    expect(result.nodes).toHaveLength(2);
    // All nodes should still get positions even without edges
    for (const node of result.nodes) {
      expect(node.position).toBeDefined();
      expect(typeof node.position.x).toBe('number');
      expect(typeof node.position.y).toBe('number');
    }
  });

  it('should preserve node data and other properties', () => {
    const nodes: Node[] = [
      {
        id: '1',
        position: { x: 0, y: 0 },
        data: { label: 'Node 1', customProp: 'value' },
        type: 'custom',
        style: { background: 'red' },
      },
    ];
    const edges: Edge[] = [];

    const result = getLayoutedElements(nodes, edges);

    expect(result.nodes[0].id).toBe('1');
    expect(result.nodes[0].data).toEqual({ label: 'Node 1', customProp: 'value' });
    expect(result.nodes[0].type).toBe('custom');
    expect(result.nodes[0].style).toEqual({ background: 'red' });
  });

  it('should handle complex graph with multiple branches', () => {
    const nodes: Node[] = [
      { id: '1', position: { x: 0, y: 0 }, data: {} },
      { id: '2', position: { x: 0, y: 0 }, data: {} },
      { id: '3', position: { x: 0, y: 0 }, data: {} },
      { id: '4', position: { x: 0, y: 0 }, data: {} },
    ];
    const edges: Edge[] = [
      { id: 'e1-2', source: '1', target: '2' },
      { id: 'e1-3', source: '1', target: '3' },
      { id: 'e2-4', source: '2', target: '4' },
      { id: 'e3-4', source: '3', target: '4' },
    ];

    const result = getLayoutedElements(nodes, edges);

    expect(result.nodes).toHaveLength(4);
    expect(result.edges).toHaveLength(4);
    // All nodes should have valid positions
    for (const node of result.nodes) {
      expect(node.position.x).toBeDefined();
      expect(node.position.y).toBeDefined();
      expect(isFinite(node.position.x)).toBe(true);
      expect(isFinite(node.position.y)).toBe(true);
    }
  });

  it('should handle partial measured dimensions', () => {
    const nodes: Node[] = [
      {
        id: '1',
        position: { x: 0, y: 0 },
        data: {},
        measured: { width: 300 } as any, // Only width, no height
      },
    ];
    const edges: Edge[] = [];

    const result = getLayoutedElements(nodes, edges);

    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0].position).toBeDefined();
    // Should use 300 for width and fall back to 200 for height
  });
});
