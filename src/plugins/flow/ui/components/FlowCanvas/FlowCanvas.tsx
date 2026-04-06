/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  useNodesState,
  useEdgesState,
  useReactFlow,
  ReactFlowProvider,
  type Node,
  type Edge,
  type NodeMouseHandler,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { FlowMetadata, FlowNodeData } from '../../../types/FlowMetadata';
import { FlowNode } from '../FlowNode/FlowNode';
import { FlowSidebar } from '../FlowSidebar/FlowSidebar';
import { FlowDetailsPanel } from '../FlowDetailsPanel/FlowDetailsPanel';
import { getLayoutedElements } from '../../layout';
import './FlowCanvas.css';

interface FlowCanvasProps {
  data: FlowMetadata;
}

const nodeTypes = { flowNode: FlowNode };

function FlowCanvasInner({ data }: FlowCanvasProps) {
  const { fitView } = useReactFlow();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [useAutoLayout, setUseAutoLayout] = useState(false);
  const [selectedNode, setSelectedNode] = useState<FlowNodeData | null>(null);

  const initialNodes: Node[] = useMemo(
    () =>
      data.nodes.map((node) => ({
        ...node,
        type: 'flowNode',
      })),
    [data.nodes]
  );

  const initialEdges: Edge[] = useMemo(() => data.edges, [data.edges]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  const applyAutoLayout = useCallback(() => {
    const layouted = getLayoutedElements(nodes, edges, 'TB');
    setNodes([...layouted.nodes]);
    setEdges([...layouted.edges]);
    window.requestAnimationFrame(() => {
      fitView({ padding: 0.2 });
    });
  }, [nodes, edges, setNodes, setEdges, fitView]);

  const resetToOriginalLayout = useCallback(() => {
    setNodes([...initialNodes]);
    setEdges([...initialEdges]);
    window.requestAnimationFrame(() => {
      fitView({ padding: 0.2 });
    });
  }, [initialNodes, initialEdges, setNodes, setEdges, fitView]);

  const toggleLayout = useCallback(() => {
    if (useAutoLayout) {
      resetToOriginalLayout();
    } else {
      applyAutoLayout();
    }
    setUseAutoLayout(!useAutoLayout);
  }, [useAutoLayout, applyAutoLayout, resetToOriginalLayout]);

  // Handle node click
  const onNodeClick: NodeMouseHandler = useCallback((event, node) => {
    setSelectedNode(node.data as FlowNodeData);
  }, []);

  // Handle pane click (deselect node)
  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
  }, []);

  // Note: END node centering is handled via CSS transform in FlowNode.css
  // See .flow-node-end { transform: translateX(90px); }

  // Fit view on initial mount (using original coordinates)
  useEffect(() => {
    const timer = setTimeout(() => {
      fitView({ padding: 0.2 });
    }, 100);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <FlowSidebar
        resources={data.resources}
        properties={data.properties}
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
      />

      {/* Layout toggle button */}
      <button
        className="layout-toggle-button"
        onClick={toggleLayout}
        title={useAutoLayout ? 'Use Flow Builder Layout' : 'Use Auto Layout'}
        style={{ right: selectedNode ? '416px' : '16px' }}
      >
        {useAutoLayout ? '📐 Original Layout' : '🔄 Auto Layout'}
      </button>

      <div
        className="flow-canvas-container"
        style={{ paddingRight: selectedNode ? '400px' : '0' }}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={onNodeClick}
          onPaneClick={onPaneClick}
          nodeTypes={nodeTypes}
          fitView
          minZoom={0.1}
          maxZoom={2}
          profilerId={null}
          defaultEdgeOptions={{
            style: { strokeWidth: 2 },
          }}
        >
          <Background color="#4a4a4a" gap={16} />
          <Controls />
        </ReactFlow>
      </div>

      {/* Details panel for selected node */}
      {selectedNode && (
        <FlowDetailsPanel
          node={selectedNode}
          onClose={() => setSelectedNode(null)}
        />
      )}
    </div>
  );
}

export function FlowCanvas(props: FlowCanvasProps) {
  return (
    <ReactFlowProvider>
      <FlowCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
