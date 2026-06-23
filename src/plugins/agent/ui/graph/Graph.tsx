/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useMemo } from 'react';
import {
  Background,
  ReactFlow,
  ReactFlowProvider,
} from '@xyflow/react';
// @ts-ignore — CSS side-effect import; no type declarations needed.
import '@xyflow/react/dist/style.css';

import { LegendPanel, ZoomBar, type LegendItem } from '@salesforce/metadata-core-sdk/components';

import type { GraphEdge, GraphNode } from './ast/ast-to-graph';
import { applyOverviewLayout } from './ast/graph-layout';
import { graphEdgeTypes } from './components/edges';
import { graphNodeTypes } from './components/nodes';

const LEGEND_ITEMS: LegendItem[] = [
  {
    key: 'agent',
    icon: <span className="agent-legend__swatch agent-legend__swatch--agent" />,
    label: 'Agent',
  },
  {
    key: 'start-agent',
    icon: <span className="agent-legend__swatch agent-legend__swatch--start" />,
    label: 'Start Agent',
  },
  {
    key: 'subagent',
    icon: <span className="agent-legend__swatch agent-legend__swatch--subagent" />,
    label: 'Subagent',
  },
];

export interface GraphProps {
  /** Pre-built graph payload (host parses + extracts; webview just lays out). */
  graph: { nodes: GraphNode[]; edges: GraphEdge[] } | null;
  emptyMessage?: string;
}

const EDGE_STROKE = 'var(--mv-edge-neutral, var(--vscode-editorIndentGuide-activeBackground, #94a3b8))';

const defaultEdgeOptions = {
  style: { stroke: EDGE_STROKE, strokeWidth: 1.5 },
};

function GraphInner({ graph, emptyMessage }: GraphProps) {
  const laid = useMemo(() => {
    if (!graph || graph.nodes.length === 0) {
      return { nodes: [] as GraphNode[], edges: [] as GraphEdge[] };
    }
    return applyOverviewLayout(graph.nodes, graph.edges);
  }, [graph]);

  if (laid.nodes.length === 0) {
    return (
      <div className="agent-empty">
        {emptyMessage ?? 'No agent definition to visualize.'}
      </div>
    );
  }

  return (
    <ReactFlow
      nodes={laid.nodes}
      edges={laid.edges}
      nodeTypes={graphNodeTypes}
      edgeTypes={graphEdgeTypes}
      defaultEdgeOptions={defaultEdgeOptions}
      colorMode="system"
      fitView
      fitViewOptions={{ padding: 0.1 }}
      nodesDraggable
      nodesConnectable={false}
      elementsSelectable
      proOptions={{ hideAttribution: true }}
      minZoom={0.2}
      maxZoom={2}
    >
      <Background
        gap={32}
        size={0.8}
        color="var(--mv-canvas-grid)"
        bgColor="var(--mv-canvas-bg)"
      />
      <ZoomBar legend={<LegendPanel items={LEGEND_ITEMS} />} />
    </ReactFlow>
  );
}

export function Graph(props: GraphProps) {
  return (
    <ReactFlowProvider>
      <GraphInner {...props} />
    </ReactFlowProvider>
  );
}
