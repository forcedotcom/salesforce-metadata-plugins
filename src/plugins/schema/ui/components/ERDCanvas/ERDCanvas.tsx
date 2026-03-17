import React, { useCallback, useEffect, useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  useReactFlow,
  ReactFlowProvider,
  type Node,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { SchemaERDData } from '../../../types/SchemaERDData';
import { ObjectCard } from '../ObjectCard/ObjectCard';
import { RelationshipEdge } from '../RelationshipEdge/RelationshipEdge';
import { getLayoutedElements } from '../../layout';

interface ERDCanvasProps {
  data: SchemaERDData;
}

const nodeTypes = { objectCard: ObjectCard };
const edgeTypes = { relationship: RelationshipEdge };

function ERDCanvasInner({ data }: ERDCanvasProps) {
  const { fitView } = useReactFlow();

  const initialNodes: Node[] = useMemo(
    () =>
      data.objects.map((obj, i) => ({
        id: obj.apiName,
        type: 'objectCard',
        position: { x: i * 320, y: 0 },
        data: obj,
      })),
    [data.objects]
  );

  const initialEdges: Edge[] = useMemo(
    () =>
      data.relationships.map((rel) => ({
        id: `${rel.sourceObject}-${rel.fieldApiName}-${rel.targetObject}`,
        source: rel.sourceObject,
        target: rel.targetObject,
        type: 'relationship',
        data: { relType: rel.type, fieldApiName: rel.fieldApiName },
        animated: rel.type === 'MasterDetail',
      })),
    [data.relationships]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  const onLayout = useCallback(() => {
    const layouted = getLayoutedElements(nodes, edges, 'LR');
    setNodes([...layouted.nodes]);
    setEdges([...layouted.edges]);
    window.requestAnimationFrame(() => {
      fitView({ padding: 0.15 });
    });
  }, [nodes, edges, setNodes, setEdges, fitView]);

  // Auto-layout on first render
  useEffect(() => {
    const timer = setTimeout(onLayout, 100);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ width: '100%', height: '100%' }}>
      {/* Toolbar */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: 12,
          zIndex: 10,
          display: 'flex',
          gap: 8,
          alignItems: 'center',
        }}
      >
        <div
          style={{
            background: '#fff',
            borderRadius: 8,
            padding: '8px 16px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
            border: '1px solid #e5e5e5',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <span style={{ fontSize: 14, fontWeight: 700, color: '#032d60' }}>
            Visualisation
          </span>
          <span style={{ color: '#c9c9c9' }}>|</span>
          <button
            onClick={onLayout}
            style={{
              background: '#0176d3',
              color: '#fff',
              border: 'none',
              borderRadius: 4,
              padding: '4px 12px',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Auto Layout
          </button>
          <button
            onClick={() => fitView({ padding: 0.15 })}
            style={{
              background: '#f3f3f3',
              color: '#3e3e3c',
              border: '1px solid #e5e5e5',
              borderRadius: 4,
              padding: '4px 12px',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            Fit View
          </button>
        </div>

        {/* Legend */}
        <div
          style={{
            background: '#fff',
            borderRadius: 8,
            padding: '8px 16px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
            border: '1px solid #e5e5e5',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            fontSize: 11,
            color: '#706e6b',
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 14, height: 10, background: '#0176d3', borderRadius: 2, display: 'inline-block' }} />
            Standard
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 14, height: 10, background: '#9050e9', borderRadius: 2, display: 'inline-block' }} />
            Custom
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 14, height: 10, background: '#2e844a', borderRadius: 2, display: 'inline-block' }} />
            New
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 20, borderTop: '2.5px solid #3e3e3c', display: 'inline-block' }} />
            M-D
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 20, borderTop: '2px dashed #706e6b', display: 'inline-block' }} />
            Lookup
          </span>
        </div>
      </div>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        minZoom={0.2}
        maxZoom={2}
        defaultEdgeOptions={{ type: 'relationship' }}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#e5e5e5" gap={20} size={1} />
        <Controls
          position="bottom-right"
          style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid #e5e5e5' }}
        />
        <MiniMap
          position="bottom-left"
          nodeColor={(node) => {
            const d = node.data as any;
            return d?.type === 'standard' ? '#0176d3' : '#9050e9';
          }}
          style={{ borderRadius: 8, border: '1px solid #e5e5e5' }}
        />
      </ReactFlow>
    </div>
  );
}

export const ERDCanvas: React.FC<ERDCanvasProps> = ({ data }) => (
  <ReactFlowProvider>
    <ERDCanvasInner data={data} />
  </ReactFlowProvider>
);
