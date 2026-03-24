import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Panel,
  useNodesState,
  useEdgesState,
  useReactFlow,
  useViewport,
  ReactFlowProvider,
  type Node,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { SchemaERDData, ObjectNode } from '../../../types/SchemaERDData';
import { ObjectCard } from '../ObjectCard/ObjectCard';
import { RelationshipEdge } from '../RelationshipEdge/RelationshipEdge';
import { FilterPanel, FilterState, DEFAULT_FILTER_STATE } from '../FilterPanel/FilterPanel';
import { LegendPanel } from '../LegendPanel/LegendPanel';
import { getLayoutedElements } from '../../layout';
import './ERDCanvas.css';

interface ERDCanvasProps {
  data: SchemaERDData;
}

const nodeTypes = { objectCard: ObjectCard };
const edgeTypes = { relationship: RelationshipEdge };

function isNamespaced(name: string): boolean {
  const parts = name.replace(/__c$/, '').split('__');
  return parts.length > 1;
}

function isOrphaned(obj: ObjectNode, relationships: SchemaERDData['relationships']): boolean {
  return !relationships.some((r) => r.sourceObject === obj.apiName || r.targetObject === obj.apiName);
}

function ERDCanvasInner({ data }: ERDCanvasProps) {
  const { fitView, zoomIn, zoomOut } = useReactFlow();
  const { zoom } = useViewport();
  const [filterOpen, setFilterOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTER_STATE);
  const filterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as HTMLElement)) {
        setFilterOpen(false);
        setLegendOpen(false);
      }
    };
    if (filterOpen || legendOpen) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [filterOpen, legendOpen]);

  const filteredObjects = useMemo(() => {
    return data.objects.filter((obj) => {
      if (filters.searchQuery) {
        const q = filters.searchQuery.toLowerCase();
        if (!obj.apiName.toLowerCase().includes(q) && !obj.label.toLowerCase().includes(q)) return false;
      }
      const isCustom = obj.type === 'custom';
      const isStandard = obj.type === 'standard';
      const namespaced = isCustom && isNamespaced(obj.apiName);
      const orphaned = isOrphaned(obj, data.relationships);

      if (isStandard && !filters.showStandard) return false;
      if (isCustom && !namespaced && !filters.showCustom) return false;
      if (namespaced && !filters.showNamespaced) return false;
      if (orphaned && filters.showOrphaned === false && !filters.showStandard && !filters.showCustom) return false;

      return true;
    });
  }, [data.objects, data.relationships, filters]);

  const visibleObjectNames = useMemo(() => new Set(filteredObjects.map((o) => o.apiName)), [filteredObjects]);

  const filteredRelationships = useMemo(() => {
    if (!filters.displayRelationships) return [];
    return data.relationships.filter(
      (r) => visibleObjectNames.has(r.sourceObject) && visibleObjectNames.has(r.targetObject)
    );
  }, [data.relationships, visibleObjectNames, filters.displayRelationships]);

  const initialNodes: Node[] = useMemo(
    () =>
      filteredObjects.map((obj, i) => ({
        id: obj.apiName,
        type: 'objectCard',
        position: { x: i * 320, y: 0 },
        data: obj,
      })),
    [filteredObjects]
  );

  const initialEdges: Edge[] = useMemo(
    () =>
      filteredRelationships.map((rel) => ({
        id: `${rel.sourceObject}-${rel.fieldApiName}-${rel.targetObject}`,
        source: rel.sourceObject,
        target: rel.targetObject,
        type: 'relationship',
        data: { relType: rel.type, fieldApiName: rel.fieldApiName },
        animated: rel.type === 'MasterDetail',
      })),
    [filteredRelationships]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  const onLayout = useCallback(() => {
    const layouted = getLayoutedElements(nodes, edges, 'LR');
    setNodes([...layouted.nodes]);
    setEdges([...layouted.edges]);
    window.requestAnimationFrame(() => {
      fitView({ padding: 0.15 });
    });
  }, [nodes, edges, setNodes, setEdges, fitView]);

  useEffect(() => {
    const timer = setTimeout(onLayout, 100);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (filters.autoLayout) {
      const timer = setTimeout(onLayout, 150);
      return () => clearTimeout(timer);
    }
  }, [filteredObjects.length, filteredRelationships.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomPercent = `${Math.round(zoom * 100)}%`;

  return (
    <div style={{ width: '100%', height: '100%' }}>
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
        <Panel position="top-left" style={{ margin: 'var(--mv-spacing-sm)' }}>
          <div className="erd-zoom-bar" ref={filterRef}>
            <button className="erd-zoom-bar__btn" onClick={() => zoomOut()} aria-label="Zoom out">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.5"/>
                <line x1="11" y1="11" x2="14" y2="14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                <line x1="4.5" y1="7" x2="9.5" y2="7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </button>
            <span className="erd-zoom-bar__level">{zoomPercent}</span>
            <button className="erd-zoom-bar__btn" onClick={() => zoomIn()} aria-label="Zoom in">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.5"/>
                <line x1="11" y1="11" x2="14" y2="14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                <line x1="4.5" y1="7" x2="9.5" y2="7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                <line x1="7" y1="4.5" x2="7" y2="9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </button>
            <span className="erd-zoom-bar__divider" />
            <button className="erd-zoom-bar__btn erd-zoom-bar__btn--disabled" disabled aria-label="Filter">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M2 3h12L9.5 8.5V12L6.5 13.5V8.5L2 3z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
              </svg>
            </button>
            <button className={`erd-zoom-bar__btn ${legendOpen ? 'erd-zoom-bar__btn--active' : ''}`} onClick={() => { setLegendOpen(!legendOpen); setFilterOpen(false); }} aria-label="Legend">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <line x1="6" y1="3.5" x2="14" y2="3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                <line x1="6" y1="8" x2="14" y2="8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                <line x1="6" y1="12.5" x2="14" y2="12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                <circle cx="3" cy="3.5" r="1.5" fill="currentColor"/>
                <circle cx="3" cy="8" r="1.5" fill="currentColor"/>
                <circle cx="3" cy="12.5" r="1.5" fill="currentColor"/>
              </svg>
            </button>
            {legendOpen && <LegendPanel />}
          </div>
        </Panel>
        <Background variant={"dots" as any} color="var(--mv-canvas-grid)" gap={20} size={1.5} bgColor="var(--mv-canvas-bg)" />
      </ReactFlow>
    </div>
  );
}

export const ERDCanvas: React.FC<ERDCanvasProps> = ({ data }) => (
  <ReactFlowProvider>
    <ERDCanvasInner data={data} />
  </ReactFlowProvider>
);
