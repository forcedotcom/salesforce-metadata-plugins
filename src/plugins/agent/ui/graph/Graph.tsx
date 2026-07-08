/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
  type Node as RFNode,
} from '@xyflow/react';
// @ts-ignore — CSS side-effect import; no type declarations needed.
import '@xyflow/react/dist/style.css';

import { LegendPanel, ZoomBar, type LegendItem } from '@salesforce/metadata-core-sdk/components';

import type { GraphEdge, GraphNode, SubagentNodeData } from '../../extract/ast-to-graph.js';
import { applyOverviewLayout } from './ast/graph-layout';
import { graphEdgeTypes } from './components/edges';
import { graphNodeTypes } from './components/nodes';
import { SubagentActivationContext } from './subagentActivationContext';
import { AgentAvatarGlyph } from './components/nodes/MetaInfoNode';

/**
 * Live `prefers-reduced-motion` hook — listens for OS-level accessibility
 * preference changes and re-renders when the user toggles the setting.
 */
function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    const mql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    if (!mql) return undefined;

    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

// Legend entries mirror the on-canvas node avatars: a rounded tile in the
// same accent colour that the node itself uses, with the same glyph inside.
// Keeping the legend visually identical to the node lets a first-time
// viewer point at the diagram and the legend and see the same shape.
const LEGEND_ITEMS: LegendItem[] = [
  {
    key: 'agent',
    icon: (
      <span className="agent-legend__avatar agent-legend__avatar--agent" aria-hidden>
        <AgentAvatarGlyph size={20} />
      </span>
    ),
    label: 'Agent',
  },
  {
    key: 'start-agent',
    icon: (
      <span className="agent-legend__avatar agent-legend__avatar--start" aria-hidden>
        #
      </span>
    ),
    label: 'Start Agent',
  },
  {
    key: 'subagent',
    icon: (
      <span className="agent-legend__avatar agent-legend__avatar--subagent" aria-hidden>
        #
      </span>
    ),
    label: 'Subagent/Topic',
  },
];

export interface GraphProps {
  /** Pre-built graph payload (host parses + extracts; webview just lays out). */
  graph: { nodes: GraphNode[]; edges: GraphEdge[] } | null;
  emptyMessage?: string;
  /** Invoked when the user clicks a subagent node. */
  onSubagentClick?: (data: SubagentNodeData) => void;
}

const EDGE_STROKE = 'var(--mv-edge-neutral, var(--vscode-editorIndentGuide-activeBackground, #94a3b8))';

const defaultEdgeOptions = {
  style: { stroke: EDGE_STROKE, strokeWidth: 1.5 },
};

function GraphInner({ graph, emptyMessage, onSubagentClick }: GraphProps) {
  const prefersReducedMotion = usePrefersReducedMotion();

  const laid = useMemo(() => {
    if (!graph || graph.nodes.length === 0) {
      return { nodes: [] as GraphNode[], edges: [] as GraphEdge[] };
    }
    return applyOverviewLayout(graph.nodes, graph.edges);
  }, [graph]);

  const fitViewOptions = useMemo(
    () => ({
      padding: 0.1,
      duration: prefersReducedMotion ? 0 : undefined,
    }),
    [prefersReducedMotion]
  );

  const handleNodeClick = useCallback(
    (_e: React.MouseEvent, node: RFNode) => {
      if (!onSubagentClick) return;
      const data = node.data as { nodeType?: string };
      if (data?.nodeType === 'subagent') {
        onSubagentClick(node.data as SubagentNodeData);
      }
    },
    [onSubagentClick]
  );

  // Keyboard activation path — `SubagentNode` reaches into this via context.
  // Sharing the same callback keeps click and keyboard behavior identical.
  const activate = useCallback(
    (data: SubagentNodeData) => {
      onSubagentClick?.(data);
    },
    [onSubagentClick]
  );

  if (laid.nodes.length === 0) {
    return (
      <div className="agent-empty">
        {emptyMessage ?? 'No agent definition to visualize.'}
      </div>
    );
  }

  return (
    <SubagentActivationContext.Provider value={activate}>
      <ReactFlow
        nodes={laid.nodes}
        edges={laid.edges}
        nodeTypes={graphNodeTypes}
        edgeTypes={graphEdgeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        colorMode="system"
        fitView
        fitViewOptions={fitViewOptions}
        nodesDraggable
        nodesConnectable={false}
        elementsSelectable
        onNodeClick={handleNodeClick}
        proOptions={{ hideAttribution: true }}
        minZoom={0.2}
        maxZoom={2}
        aria-label="Agent script overview graph"
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1.5}
          color="var(--mv-canvas-grid)"
          bgColor="var(--mv-canvas-bg)"
        />
        <ZoomBar legend={<LegendPanel items={LEGEND_ITEMS} />} />
      </ReactFlow>
    </SubagentActivationContext.Provider>
  );
}

export function Graph(props: GraphProps) {
  return (
    <ReactFlowProvider>
      <GraphInner {...props} />
    </ReactFlowProvider>
  );
}
