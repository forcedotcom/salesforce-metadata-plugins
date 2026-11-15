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
import { useVibeEdit } from '@salesforce/metadata-core-sdk/vibe-edit';
import { type SelectableNode } from '@salesforce/metadata-core-sdk';
import { computeFingerprint, resolveInitialRestore, type PersistedViewState } from './restoreState';

import '@xyflow/react/dist/style.css';
import './ERDCanvas.css';
import { t } from '../../i18n';
import { vibeEditLabelT } from '@shared/i18n/vibeEditLabels';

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
  /**
   * Host-forwarded SelectionGraph nodes (vibe-edit). The host is the single
   * source of truth: the parser emits these via getSelectableNodes(), the host
   * relays them on PLUGIN_DATA_RESPONSE, and it withholds them when the feature
   * is gated off. We no longer recompute them client-side, so their absence is
   * the feature-off signal and vibe-edit degrades to a plain diagram.
   */
  selectableNodes?: SelectableNode[];
}

const nodeTypes = { objectCard: ObjectCard };
const edgeTypes = { relationship: RelationshipEdge };

function isNamespaced(name: string): boolean {
  const parts = name.replace(/__c$/, '').split('__');
  return parts.length > 1;
}

function isOrphaned(obj: ObjectNode, relationships: SchemaERDData['relationships']): boolean {
  return !relationships.some(
    (r) => r.sourceObject === obj.apiName || r.targetObject === obj.apiName
  );
}

interface ERDCanvasInnerProps extends ERDCanvasProps {
  dataFingerprint: string;
}

function ERDCanvasInner({
  data,
  activeObjectName,
  dataFingerprint,
  selectableNodes,
}: ERDCanvasInnerProps) {
  const { fitView, zoomIn, zoomOut } = useReactFlow();
  const { zoom } = useViewport();
  const [filterOpen, setFilterOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTER_STATE);
  const filterRef = useRef<HTMLDivElement>(null);
  const viewportSaveTimer = useRef<ReturnType<typeof setTimeout>>();

  // Resolve any pending persisted state purely (no module-level mutation here).
  // The commit-time effect below handles all writes so speculative renders
  // (StrictMode double-invoke, concurrent React) can never corrupt module
  // globals. See restoreState.ts for the pure helper and its unit tests.
  const initialRestore = useMemo(
    () =>
      resolveInitialRestore(
        dataFingerprint,
        CURRENT_FINGERPRINT,
        HAS_INITIAL_LAYOUT_RUN,
        SAVED_VIEWPORT,
        PENDING_RESTORE
      ),
    [dataFingerprint]
  );

  const [layoutReady, setLayoutReady] = useState<boolean>(initialRestore.hasLayout);

  useEffect(() => {
    return () => {
      if (viewportSaveTimer.current) clearTimeout(viewportSaveTimer.current);
    };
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
        if (!obj.apiName.toLowerCase().includes(q) && !obj.label.toLowerCase().includes(q))
          return false;
      }
      const isCustom = obj.type === 'custom';
      const isStandard = obj.type === 'standard';
      const namespaced = isCustom && isNamespaced(obj.apiName);
      const orphaned = isOrphaned(obj, data.relationships);

      if (isStandard && !filters.showStandard) return false;
      if (isCustom && !namespaced && !filters.showCustom) return false;
      if (namespaced && !filters.showNamespaced) return false;
      if (
        orphaned &&
        filters.showOrphaned === false &&
        !filters.showStandard &&
        !filters.showCustom
      )
        return false;

      return true;
    });
  }, [data.objects, data.relationships, filters]);

  const visibleObjectNames = useMemo(
    () => new Set(filteredObjects.map((o) => o.apiName)),
    [filteredObjects]
  );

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

  // Vibe-edit (SelectionGraph / C1): Schema's per-plugin code is (a) rendering
  // data-mv-id on ObjectCard/FieldRow (done in those components) and (b) handing
  // the host-forwarded nodes to useVibeEdit. The HOST is the single source of
  // truth — the parser emits nodes via getSelectableNodes(), the framework
  // relays them on PLUGIN_DATA_RESPONSE, and it withholds them when vibe-edit is
  // gated off (e.g. App Studio's SPA drops them when the gate is closed). We no
  // longer recompute nodes client-side, so their absence is the feature-off
  // signal: useVibeEdit renders no selection UI and the diagram degrades to a
  // plain ERD. Node ids are deterministic (structuralId), so they match the
  // data-mv-id the cards render by construction.
  const { toggleButton, overlay, panel } = useVibeEdit({
    nodes: selectableNodes ?? [],
    options: {
      selectLabel: vibeEditLabelT('vibeEdit.selectToEdit'),
      selectingLabel: vibeEditLabelT('vibeEdit.selectingEllipsis'),
      placeholder: t('canvas.describeChanges'),
    },
  });

  return (
    // position:relative anchors the marquee overlay (absolute; inset:0) to this
    // canvas wrapper, which is also the overlay's hit-test root.
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        visibility: layoutReady ? 'visible' : 'hidden',
      }}
    >
      {overlay}
      {/* vibe-edit Select-to-Edit toggle. Mounted here — a sibling of the
          overlay inside this position:relative wrapper — rather than inside a
          ReactFlow <Panel>. A <Panel> lives in the .react-flow__panel stacking
          context (z-index:5), which sits BELOW the marquee overlay (z-index:15),
          so in select-mode the overlay covered the button and the second click
          (which toggles select-mode off and clears the selection) never landed —
          selection only cleared on submit or refresh. Lifting it above the
          overlay (z-index:25) restores the click-to-deselect gesture. */}
      <div className="erd-vibe-toggle">{toggleButton}</div>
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
        <Panel
          position="bottom-right"
          style={{ margin: 'var(--mv-spacing-md)', marginBottom: '60px' }}
        >
          <div className="erd-zoom-bar" ref={filterRef}>
            <button
              className={`erd-zoom-bar__btn ${legendOpen ? 'erd-zoom-bar__btn--active' : ''}`}
              onClick={() => {
                setLegendOpen(!legendOpen);
                setFilterOpen(false);
              }}
              aria-label={t('canvas.legend')}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <line
                  x1="6"
                  y1="3.5"
                  x2="14"
                  y2="3.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <line
                  x1="6"
                  y1="8"
                  x2="14"
                  y2="8"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <line
                  x1="6"
                  y1="12.5"
                  x2="14"
                  y2="12.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <circle cx="3" cy="3.5" r="1.5" fill="currentColor" />
                <circle cx="3" cy="8" r="1.5" fill="currentColor" />
                <circle cx="3" cy="12.5" r="1.5" fill="currentColor" />
              </svg>
            </button>
            <span className="erd-zoom-bar__divider" />
            <button
              className="erd-zoom-bar__btn"
              onClick={() => zoomOut()}
              aria-label={t('canvas.zoomOut')}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.5" />
                <line
                  x1="11"
                  y1="11"
                  x2="14"
                  y2="14"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <line
                  x1="4.5"
                  y1="7"
                  x2="9.5"
                  y2="7"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            <span className="erd-zoom-bar__level">{zoomPercent}</span>
            <button
              className="erd-zoom-bar__btn"
              onClick={() => zoomIn()}
              aria-label={t('canvas.zoomIn')}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.5" />
                <line
                  x1="11"
                  y1="11"
                  x2="14"
                  y2="14"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <line
                  x1="4.5"
                  y1="7"
                  x2="9.5"
                  y2="7"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <line
                  x1="7"
                  y1="4.5"
                  x2="7"
                  y2="9.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            {legendOpen && <LegendPanel />}
          </div>
        </Panel>
        <Background
          variant={BackgroundVariant.Dots}
          color="var(--mv-canvas-grid)"
          gap={20}
          size={1.5}
          bgColor="var(--mv-canvas-bg)"
        />
      </ReactFlow>
      {panel}
    </div>
  );
}

export const ERDCanvas: React.FC<ERDCanvasProps> = ({
  data,
  activeObjectName,
  selectableNodes,
}) => {
  const dataFingerprint = useMemo(() => computeFingerprint(data), [data]);
  return (
    <ReactFlowProvider key={dataFingerprint}>
      <ERDCanvasInner
        data={data}
        activeObjectName={activeObjectName}
        dataFingerprint={dataFingerprint}
        selectableNodes={selectableNodes}
      />
    </ReactFlowProvider>
  );
};
