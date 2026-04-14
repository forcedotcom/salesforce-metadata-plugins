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
  BackgroundVariant,
} from '@xyflow/react';
import { SchemaERDData, ObjectNode } from '../../../types/SchemaERDData';
import { ObjectCard } from '../ObjectCard/ObjectCard';
import { RelationshipEdge } from '../RelationshipEdge/RelationshipEdge';
import { FilterState, DEFAULT_FILTER_STATE } from '../FilterPanel/FilterPanel';
import { LegendPanel } from '../LegendPanel/LegendPanel';
import { getLayoutedElements } from '../../layout';

import '@xyflow/react/dist/style.css';
import './ERDCanvas.css';

// MODULE-LEVEL position cache that persists across React renders and prop changes
const GLOBAL_POSITION_CACHE = new Map<string, { x: number; y: number; zIndex: number }>();
let HAS_INITIAL_LAYOUT_RUN = false;

// Viewport/position persistence across webview reloads (e.g., theme changes).
// VS Code's getState/setState survives the HTML clear+reset cycle that WebviewHost
// uses on theme change, so the visualization can restore without re-layout or zoom flash.
type PersistedViewState = {
  positionCache: Record<string, { x: number; y: number; zIndex: number }>;
  viewport?: { x: number; y: number; zoom: number };
};

let SAVED_VIEWPORT: { x: number; y: number; zoom: number } | undefined;

function getVscodeApi(): any {
  try {
    return (window as any).getHostApi?.();
  } catch {
    return undefined;
  }
}

function persistViewState(viewport?: { x: number; y: number; zoom: number }): void {
  const api = getVscodeApi();
  if (!api?.setState) return;
  const positionCache: PersistedViewState['positionCache'] = {};
  GLOBAL_POSITION_CACHE.forEach((val, key) => {
    positionCache[key] = val;
  });
  const prev: PersistedViewState | undefined = api.getState();
  api.setState({ positionCache, viewport: viewport ?? prev?.viewport });
}

(function restorePersistedViewState() {
  const api = getVscodeApi();
  const saved: PersistedViewState | undefined = api?.getState?.();
  if (!saved) return;
  if (saved.positionCache && Object.keys(saved.positionCache).length > 0) {
    for (const [key, value] of Object.entries(saved.positionCache)) {
      GLOBAL_POSITION_CACHE.set(key, value);
    }
    HAS_INITIAL_LAYOUT_RUN = true;
  }
  if (saved.viewport) {
    SAVED_VIEWPORT = saved.viewport;
  }
})();

interface ERDCanvasProps {
  data: SchemaERDData;
  activeObjectName?: string;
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

function ERDCanvasInner({ data, activeObjectName }: ERDCanvasProps) {
  const { fitView, zoomIn, zoomOut } = useReactFlow();
  const { zoom } = useViewport();
  const [filterOpen, setFilterOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTER_STATE);
  const filterRef = useRef<HTMLDivElement>(null);
  const viewportSaveTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    return () => { if (viewportSaveTimer.current) clearTimeout(viewportSaveTimer.current); };
  }, []);

  const handleViewportChange = useCallback((viewport: { x: number; y: number; zoom: number }) => {
    if (viewportSaveTimer.current) clearTimeout(viewportSaveTimer.current);
    viewportSaveTimer.current = setTimeout(() => persistViewState(viewport), 300);
  }, []);

  const handleNodeDragStop = useCallback((_event: React.MouseEvent, node: Node) => {
    GLOBAL_POSITION_CACHE.set(node.id, {
      x: node.position.x,
      y: node.position.y,
      zIndex: (node as any).zIndex || 10,
    });
    persistViewState();
  }, []);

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

  const initialEdges: Edge[] = useMemo(
    () =>
      filteredRelationships.map((rel) => {
        const sourceObj = filteredObjects.find((o) => o.apiName === rel.sourceObject);
        const targetObj = filteredObjects.find((o) => o.apiName === rel.targetObject);
        return {
          id: `${rel.sourceObject}-${rel.fieldApiName}-${rel.targetObject}`,
          source: rel.sourceObject,
          target: rel.targetObject,
          sourceHandle: rel.fieldApiName,
          type: 'relationship',
          data: {
            relType: rel.type,
            fieldApiName: rel.fieldApiName,
            sourceType: sourceObj?.type || 'custom',
            targetType: targetObj?.type || 'custom',
          },
          animated: rel.type === 'MasterDetail',
        };
      }),
    [filteredRelationships, filteredObjects]
  );

  // Track structure changes
  const prevObjectIdsRef = useRef<string>('');
  const currentObjectIds = filteredObjects.map(o => o.apiName).sort().join(',');

  // Effect: Detect structure changes and clear cache when nodes are added/removed
  useEffect(() => {
    const structureChanged = currentObjectIds !== prevObjectIdsRef.current && prevObjectIdsRef.current !== '';

    if (structureChanged) {
      // Clear cache when structure changes (nodes added/removed)
      GLOBAL_POSITION_CACHE.clear();
      HAS_INITIAL_LAYOUT_RUN = false;
    }
    prevObjectIdsRef.current = currentObjectIds;
  }, [currentObjectIds]);

  // Build nodes with cached positions if they exist, otherwise use defaults
  const nodesWithCachedPositions: Node[] = useMemo(() => {
    return filteredObjects.map((obj) => {
      const cached = GLOBAL_POSITION_CACHE.get(obj.apiName);
      return {
        id: obj.apiName,
        type: 'objectCard',
        position: cached ? { x: cached.x, y: cached.y } : { x: 0, y: 0 },
        zIndex: cached?.zIndex || 10,
        data: {
          ...obj,
          isActive: obj.apiName === activeObjectName,
          isInactive: activeObjectName && obj.apiName !== activeObjectName,
        },
      };
    });
  }, [filteredObjects, activeObjectName]);

  const [nodes, setNodes, onNodesChange] = useNodesState(nodesWithCachedPositions);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Effect: Sync state when data or active selection changes
  useEffect(() => {
    setNodes(nodesWithCachedPositions);
    setEdges(initialEdges);
  }, [nodesWithCachedPositions, initialEdges, setNodes, setEdges]);

  const onLayout = useCallback(() => {
    const layouted = getLayoutedElements(nodes, edges, 'LR');

    // Store ALL positions in global cache
    layouted.nodes.forEach(node => {
      GLOBAL_POSITION_CACHE.set(node.id, {
        x: node.position.x,
        y: node.position.y,
        zIndex: node.zIndex || 10,
      });
    });

    setNodes(layouted.nodes);
    setEdges(layouted.edges);

    HAS_INITIAL_LAYOUT_RUN = true;
    persistViewState();

    window.requestAnimationFrame(() => {
      fitView({ padding: 0.15 });
    });
  }, [nodes, edges, setNodes, setEdges, fitView]);

  // Effect: Run layout ONCE on initial mount if no positions cached
  useEffect(() => {
    if (!HAS_INITIAL_LAYOUT_RUN && GLOBAL_POSITION_CACHE.size === 0) {
      const timer = setTimeout(onLayout, 100);
      return () => clearTimeout(timer);
    }
  }, [onLayout]);

  const zoomPercent = `${Math.round(zoom * 100)}%`;

  return (
    <div style={{ width: '100%', height: '100%' }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={handleNodeDragStop}
        onViewportChange={handleViewportChange}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        minZoom={0.2}
        maxZoom={2}
        defaultViewport={SAVED_VIEWPORT}
        defaultEdgeOptions={{ type: 'relationship' }}
        proOptions={{ hideAttribution: true }}
      >
        <Panel position="bottom-right" style={{ margin: 'var(--mv-spacing-md)', marginBottom: '60px' }}>
          <div className="erd-zoom-bar" ref={filterRef}>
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
            <span className="erd-zoom-bar__divider" />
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
            {legendOpen && <LegendPanel />}
          </div>
        </Panel>
        <Background variant={BackgroundVariant.Dots} color="var(--mv-canvas-grid)" gap={20} size={1.5} bgColor="var(--mv-canvas-bg)" />
      </ReactFlow>
    </div>
  );
}

export const ERDCanvas: React.FC<ERDCanvasProps> = ({ data, activeObjectName }) => (
  <ReactFlowProvider>
    <ERDCanvasInner data={data} activeObjectName={activeObjectName} />
  </ReactFlowProvider>
);
