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
import { useVibeEdit, type SelectedItem, type VibeEditChip, type SpatialContext } from '@salesforce/metadata-core-sdk';
import { schemaSelectionToContext } from '../../vibeEdit';
import { SchemaSelectionContext } from '../../selectionContext';
import { getLayoutedElements } from '../../layout';
import {
  computeFingerprint,
  resolveInitialRestore,
  type PersistedViewState,
} from './restoreState';

import '@xyflow/react/dist/style.css';
import './ERDCanvas.css';

// MODULE-LEVEL position cache that persists across React renders and prop changes
const GLOBAL_POSITION_CACHE = new Map<string, { x: number; y: number; zIndex: number }>();
let HAS_INITIAL_LAYOUT_RUN = false;

// Viewport/position persistence across webview reloads (e.g., theme changes).
// VS Code's getState/setState survives the HTML clear+reset cycle that WebviewHost
// uses on theme change, so the visualization can restore without re-layout or zoom flash.
// A data fingerprint (see restoreState.ts) ensures state is only restored for the
// same data model.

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

  // Vibe-edit: the core-sdk hook owns the marquee overlay (drag + click +
  // shift/cmd-click gestures over the data-mv-* DOM contract), the prompt panel,
  // the select-mode toggle, chip generation, and the SUBMIT_EDIT handoff. Schema
  // supplies only the irreducible mapper (selection → SpatialContext[], including
  // the decomposed-field sourceFilePath fallback) and tags its cards/rows.
  //
  // Stable mapper reference so the hook's contexts/chips memoization holds across
  // renders (re-derives only when `data` changes).
  const mapSelection = useCallback(
    (selected: SelectedItem[]) => schemaSelectionToContext(selected, data),
    [data]
  );

  // Chips: object label = apiName / title `object: <apiName>` (matches the hook
  // default); field label = field apiName / title `field: <Object>.<Field>` with
  // the 'primary' accent variant — the parent-qualified title is schema-specific,
  // so override the default chip projection.
  const chipFor = useCallback((ctx: SpatialContext): VibeEditChip => {
    if (ctx.elementType === 'field') {
      return {
        label: ctx.apiName,
        title: `field: ${ctx.parent}.${ctx.apiName}`,
        variant: 'primary',
      };
    }
    return { label: ctx.apiName, title: `object: ${ctx.apiName}` };
  }, []);

  const { toggleButton, overlay, panel, selectMode, isSelected } = useVibeEdit({
    data,
    spec: { map: mapSelection },
    options: {
      placeholder: 'Describe the change you want… (e.g. “add a required Email text field”)',
      chipFor,
    },
  });

  // Bridge the hook's selection state down to deeply-nested ObjectCard/FieldRow
  // through schema's own context (React Flow's nodeTypes prevents prop-drilling).
  // The context is unchanged as a delivery mechanism — only its source moved from
  // a local useMarqueeSelection to the hook's isSelected/selectMode.
  const schemaSelectionValue = useMemo(
    () => ({ active: selectMode, isSelected }),
    [selectMode, isSelected]
  );

  // Resolve any pending persisted state purely (no module-level mutation here).
  // The commit-time effect below handles all writes so speculative renders
  // (StrictMode double-invoke, concurrent React) can never corrupt module
  // globals. See restoreState.ts for the pure helper and its unit tests.
  const initialRestore = useMemo(
    () => resolveInitialRestore(
      dataFingerprint,
      CURRENT_FINGERPRINT,
      HAS_INITIAL_LAYOUT_RUN,
      SAVED_VIEWPORT,
      PENDING_RESTORE,
    ),
    [dataFingerprint],
  );

  const [layoutReady, setLayoutReady] = useState<boolean>(initialRestore.hasLayout);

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

  // Build nodes/edges. Reads positions from GLOBAL_POSITION_CACHE (live cache
  // updated by drag handlers / prior layouts) with initialRestore.seed as the
  // first-mount fallback. Reads only -- no writes during render. Dagre layout
  // runs synchronously here so nodes never paint at (0,0).
  const { laidOutNodes, laidOutEdges } = useMemo(() => {
    const lookupPosition = (id: string) =>
      GLOBAL_POSITION_CACHE.get(id) ?? initialRestore.seed?.get(id);

    const baseNodes: Node[] = filteredObjects.map((obj) => {
      const cached = lookupPosition(obj.apiName);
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

    const allCached = baseNodes.length > 0 && baseNodes.every((n) => lookupPosition(n.id) != null);
    if (allCached || baseNodes.length === 0) {
      return { laidOutNodes: baseNodes, laidOutEdges: initialEdges };
    }

    const layouted = getLayoutedElements(baseNodes, initialEdges, 'LR');
    return { laidOutNodes: layouted.nodes, laidOutEdges: layouted.edges };
  }, [filteredObjects, initialEdges, activeObjectName, initialRestore]);

  // Commit-time sync of resolved layout to module-level state. Runs only on
  // real commits (StrictMode + concurrent React safe), so PENDING_RESTORE is
  // never cleared by a discarded speculative render. On model switch we replace
  // the cache; on filter changes within the same model we only merge updates
  // so positions of filtered-out objects are preserved. try/finally keeps the
  // bookkeeping consistent even if a downstream call were to throw.
  useEffect(() => {
    try {
      const isModelSwitch = CURRENT_FINGERPRINT !== dataFingerprint;
      if (isModelSwitch) {
        GLOBAL_POSITION_CACHE.clear();
        SAVED_VIEWPORT = initialRestore.viewport;
      }
      laidOutNodes.forEach((node) => {
        GLOBAL_POSITION_CACHE.set(node.id, {
          x: node.position.x,
          y: node.position.y,
          zIndex: (node as any).zIndex || 10,
        });
      });
      if (laidOutNodes.length > 0) HAS_INITIAL_LAYOUT_RUN = true;
    } finally {
      CURRENT_FINGERPRINT = dataFingerprint;
      PENDING_RESTORE = undefined;
    }
  }, [laidOutNodes, dataFingerprint, initialRestore.viewport]);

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
    <SchemaSelectionContext.Provider value={schemaSelectionValue}>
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
        // In select mode the marquee overlay owns drag gestures, so disable
        // React Flow's own pan/drag to avoid conflicts; nodes aren't draggable
        // while selecting.
        panOnDrag={!selectMode}
        nodesDraggable={!selectMode}
      >
        <Panel position="bottom-right" style={{ margin: 'var(--mv-spacing-md)', marginBottom: '60px', zIndex: 16 }}>
          <div className="erd-zoom-bar" ref={filterRef}>
            {toggleButton}
            <span className="erd-zoom-bar__divider" />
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
      {overlay}
      {panel}
      </div>
    </SchemaSelectionContext.Provider>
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
