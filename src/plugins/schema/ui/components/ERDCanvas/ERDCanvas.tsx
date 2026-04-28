import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
// A data fingerprint ensures state is only restored for the same data model.
type PersistedViewState = {
  fingerprint: string;
  positionCache: Record<string, { x: number; y: number; zIndex: number }>;
  viewport?: { x: number; y: number; zoom: number };
};

let SAVED_VIEWPORT: { x: number; y: number; zoom: number } | undefined;
let CURRENT_FINGERPRINT = '';

// Staged restore: loaded at module init but NOT applied until the component
// validates that the fingerprint matches the incoming data model.
let PENDING_RESTORE: PersistedViewState | undefined;

function getVscodeApi(): any {
  try {
    return (window as any).getHostApi?.();
  } catch {
    return undefined;
  }
}

function computeFingerprint(data: SchemaERDData): string {
  return data.objects.map((o) => o.apiName).sort().join(',');
}

function persistViewState(viewport?: { x: number; y: number; zoom: number }): void {
  const api = getVscodeApi();
  if (!api?.setState || !CURRENT_FINGERPRINT) return;
  const positionCache: PersistedViewState['positionCache'] = {};
  GLOBAL_POSITION_CACHE.forEach((val, key) => {
    positionCache[key] = val;
  });
  const prev: PersistedViewState | undefined = api.getState();
  api.setState({
    fingerprint: CURRENT_FINGERPRINT,
    positionCache,
    viewport: viewport ?? prev?.viewport,
  });
}

(function restorePersistedViewState() {
  const api = getVscodeApi();
  const saved: PersistedViewState | undefined = api?.getState?.();
  if (!saved || !saved.fingerprint) return;
  PENDING_RESTORE = saved;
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

interface ERDCanvasInnerProps extends ERDCanvasProps {
  dataFingerprint: string;
}

function ERDCanvasInner({ data, activeObjectName, dataFingerprint }: ERDCanvasInnerProps) {
  const { fitView, zoomIn, zoomOut } = useReactFlow();
  const { zoom } = useViewport();
  const [filterOpen, setFilterOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTER_STATE);
  const filterRef = useRef<HTMLDivElement>(null);
  const viewportSaveTimer = useRef<ReturnType<typeof setTimeout>>();

  // Module-level state init for THIS data model (component is keyed by fingerprint
  // so this runs cleanly on every model switch). Apply staged restore if same
  // model, otherwise clear stale cache from the previous model.
  if (CURRENT_FINGERPRINT !== dataFingerprint) {
    if (PENDING_RESTORE && PENDING_RESTORE.fingerprint === dataFingerprint) {
      GLOBAL_POSITION_CACHE.clear();
      for (const [key, value] of Object.entries(PENDING_RESTORE.positionCache || {})) {
        GLOBAL_POSITION_CACHE.set(key, value);
      }
      HAS_INITIAL_LAYOUT_RUN = true;
      SAVED_VIEWPORT = PENDING_RESTORE.viewport;
    } else {
      GLOBAL_POSITION_CACHE.clear();
      HAS_INITIAL_LAYOUT_RUN = false;
      SAVED_VIEWPORT = undefined;
    }
    CURRENT_FINGERPRINT = dataFingerprint;
    PENDING_RESTORE = undefined;
  }

  const [layoutReady, setLayoutReady] = useState<boolean>(HAS_INITIAL_LAYOUT_RUN);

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

  // Build nodes/edges from the current filtered data. If positions are cached
  // (from drag, prior layout, or fingerprint-matched restore) use them; otherwise
  // run dagre auto-layout synchronously so nodes never render at (0,0).
  const { laidOutNodes, laidOutEdges } = useMemo(() => {
    const baseNodes: Node[] = filteredObjects.map((obj) => {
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

    const allCached = baseNodes.length > 0 && baseNodes.every((n) => GLOBAL_POSITION_CACHE.has(n.id));
    if (allCached || baseNodes.length === 0) {
      return { laidOutNodes: baseNodes, laidOutEdges: initialEdges };
    }

    const layouted = getLayoutedElements(baseNodes, initialEdges, 'LR');
    layouted.nodes.forEach((node) => {
      GLOBAL_POSITION_CACHE.set(node.id, {
        x: node.position.x,
        y: node.position.y,
        zIndex: node.zIndex || 10,
      });
    });
    HAS_INITIAL_LAYOUT_RUN = true;
    return { laidOutNodes: layouted.nodes, laidOutEdges: layouted.edges };
  }, [filteredObjects, initialEdges, activeObjectName]);

  const [nodes, setNodes, onNodesChange] = useNodesState(laidOutNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(laidOutEdges);

  useEffect(() => {
    setNodes(laidOutNodes);
    setEdges(laidOutEdges);
  }, [laidOutNodes, laidOutEdges, setNodes, setEdges]);

  // After nodes are laid out, fit the view and reveal the canvas. fitView must
  // run after the new nodes are committed to ReactFlow's internal store, so we
  // use useLayoutEffect with rAF.
  useLayoutEffect(() => {
    if (laidOutNodes.length === 0) return;
    if (layoutReady) return;
    const id = window.requestAnimationFrame(() => {
      fitView({ padding: 0.15 });
      persistViewState();
      setLayoutReady(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, [laidOutNodes, layoutReady, fitView]);


  const zoomPercent = `${Math.round(zoom * 100)}%`;

  return (
    <div style={{ width: '100%', height: '100%', visibility: layoutReady ? 'visible' : 'hidden' }}>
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

export const ERDCanvas: React.FC<ERDCanvasProps> = ({ data, activeObjectName }) => {
  const dataFingerprint = useMemo(() => computeFingerprint(data), [data]);
  return (
    <ReactFlowProvider key={dataFingerprint}>
      <ERDCanvasInner data={data} activeObjectName={activeObjectName} dataFingerprint={dataFingerprint} />
    </ReactFlowProvider>
  );
};
