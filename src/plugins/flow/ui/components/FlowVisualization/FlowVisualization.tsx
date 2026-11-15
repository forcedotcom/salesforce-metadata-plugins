/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow Builder–style renderer for a parsed `.flow-meta.xml`.
 *
 * Top-level container: wires the parsed model into the layout engine, owns
 * every piece of view-only UI state (selection, sidebar toggle, three
 * independent collapse sets), and hands the resulting layout to the canvas /
 * sidebar subtrees. The heavy lifting lives in siblings:
 *
 *   - `layout/`   — longest-path layering, barycenter X, fault lane
 *   - `routing/`  — orthogonal edge geometry
 *   - `transforms.ts` — collapse pipeline (branches, faults, 264 groups)
 *   - `canvas/`   — SVG + card rendering
 *   - `sidebar/`  — element inspector + Resources panel
 */

import React, { useEffect, useMemo, useState } from 'react';
import { LegendPanel } from '@salesforce/metadata-core-sdk/components';
import { useVibeEdit } from '@salesforce/metadata-core-sdk/vibe-edit';
import { type SelectableNode } from '@salesforce/metadata-core-sdk';
import { CanvasViewport } from './CanvasViewport';
import { ChevronRight, Maximize2, Minimize2 } from './ChromeIcons';
import { FlowInfoSidebar } from './sidebar';
import { Canvas, ToolbarButton, EmptyState, LoadingState, ErrorState, buildLegend } from './canvas';
import { SCHEMA_TOKENS as T } from './theme';
import { collectCollapseSources, visibleModel } from './transforms';
import { computeLayout } from './layout';
import type { Layout } from './layout';
import type { FlowModelView } from '../../../types/FlowData';
import { vibeEditLabelT } from '@shared/i18n/vibeEditLabels';
import { t } from '../../i18n';

interface FlowVisualizationProps {
  fileName?: string;
  pluginName?: string;
  model?: FlowModelView;
  error?: string;
  /**
   * Normalized vibe-edit selection graph for this flow, taken verbatim from
   * `PLUGIN_DATA_RESPONSE.selectableNodes` (host-produced from the parser's
   * `getSelectableNodes()`). Undefined/empty when vibe-edit is gated off — the
   * hook then renders no selection UI (graceful degradation to a plain diagram).
   */
  selectableNodes?: SelectableNode[];
}

export function FlowVisualization({
  model,
  error,
  fileName,
  selectableNodes,
}: FlowVisualizationProps) {
  // Closed by default — the canvas is the focus on open; Flow Information is
  // revealed on demand (the "Flow Information" button, or by clicking an
  // element to inspect it).
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Two independent 262 collapse concerns, keyed by source-element id:
  //  - branch collapse folds a Decision/Loop's reconverging branches to the
  //    merge point (toggle lives on the element card);
  //  - fault collapse folds a fault path's downstream while keeping the "Fault"
  //    badge visible as a stub (toggle lives on the badge).
  const [collapsedBranches, setCollapsedBranches] = useState<Set<string>>(new Set());
  const [collapsedFaults, setCollapsedFaults] = useState<Set<string>>(new Set());
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  // A 264 group container can be "selected" (blue focus ring) independently of
  // element selection — mirrors Flow Builder, where selecting the container
  // opens its property panel. Read-only here, so it just drives the ring.
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  // Selected stage-step row (Flow Orchestrator): clicking a step row inside a
  // stage card opens the step's details in the sidebar. Independent of node/
  // group selection — the stage card itself does NOT get selected when a step
  // is picked, mirroring Flow Builder where each row is its own click target.
  const [selectedStep, setSelectedStep] = useState<{
    stageId: string;
    stepName: string;
  } | null>(null);

  // Reset per-file UI state when the source changes — including collapsing the
  // sidebar, so each newly-opened flow starts on the canvas.
  useEffect(() => {
    setSelectedId(null);
    setSelectedGroupId(null);
    setSelectedStep(null);
    setCollapsedBranches(new Set());
    setCollapsedFaults(new Set());
    setCollapsedGroups(new Set());
    setSidebarOpen(false);
  }, [model?.sourcePath]);

  // Fault owners (fault collapse, toggled on the "Fault" badge) and branching
  // elements whose ≥2 non-fault outcomes re-converge (branch collapse, toggled
  // on the element card). The two are independent — a node can be both.
  const { faultSources, branchSources } = useMemo(() => collectCollapseSources(model), [model]);

  // The model after applying collapse transforms — drives both layout and the
  // rendered nodes/edges (so synthetic reroute + group-summary edges show).
  const viewModel = useMemo(
    () =>
      model ? visibleModel(model, collapsedBranches, collapsedFaults, collapsedGroups) : undefined,
    [model, collapsedBranches, collapsedFaults, collapsedGroups]
  );

  // Layout can take hundreds of ms on large flows (hundreds of elements).
  // Defer it past the current paint so the loading indicator renders first,
  // then compute on the next tick. Small flows still show the loader for one
  // frame, which is imperceptible.
  //
  // `isComputingLayout` starts true whenever a viewModel is present so the
  // FIRST React render already shows the loader — otherwise the first render
  // (before useEffect fires) would show neither loader nor canvas.
  const [layout, setLayout] = useState<Layout | undefined>(undefined);
  const [isComputingLayout, setIsComputingLayout] = useState<boolean>(!!viewModel);
  useEffect(() => {
    if (!viewModel) {
      setLayout(undefined);
      setIsComputingLayout(false);
      return;
    }
    setLayout(undefined);
    setIsComputingLayout(true);
    let cancelled = false;
    const handle = setTimeout(() => {
      if (cancelled) return;
      const next = computeLayout(viewModel);
      if (cancelled) return;
      setLayout(next);
      setIsComputingLayout(false);
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [viewModel]);

  const selectedNode = useMemo(
    () => model?.nodes.find((n) => n.id === selectedId) ?? null,
    [model, selectedId]
  );

  const selectedGroup = useMemo(
    () => model?.groups?.find((g) => g.id === selectedGroupId) ?? null,
    [model, selectedGroupId]
  );

  const { selectedStepStage, selectedStepData } = useMemo(() => {
    if (!model || !selectedStep) {
      return { selectedStepStage: null, selectedStepData: null };
    }
    const stage = model.nodes.find((n) => n.id === selectedStep.stageId) ?? null;
    const step = stage?.steps?.find((s) => s.name === selectedStep.stepName) ?? null;
    return { selectedStepStage: stage, selectedStepData: step };
  }, [model, selectedStep]);

  // Legend reflects only the elements present in this flow.
  const legendItems = useMemo(() => (model ? buildLegend(model) : []), [model]);

  // Vibe-edit selection: feed the marquee overlay + prompt panel the normalized
  // nodes the host forwarded (parser `getSelectableNodes()` is the single source
  // of truth). When the host withholds them (feature gated off), `selectableNodes`
  // is undefined → we pass `[]` and `useVibeEdit` renders NO toggle/overlay/panel
  // (graceful degradation to a plain, non-selectable diagram). Called
  // unconditionally so hook order stays stable; it self-gates internally. The
  // hook stamps the hit-test contract onto our `data-mv-id` cards, owns the
  // marquee state machine + chip generation, and performs the SUBMIT_EDIT
  // handoff to the host.
  const {
    toggleButton: vibeToggle,
    overlay: vibeOverlay,
    panel: vibePanel,
    selectMode: vibeSelectMode,
    toggle: vibeToggleNode,
  } = useVibeEdit({
    nodes: selectableNodes ?? [],
    fileName,
    options: {
      selectLabel: vibeEditLabelT('vibeEdit.selectToEdit'),
      selectingLabel: vibeEditLabelT('vibeEdit.selectingEllipsis'),
    },
  });

  // Vibe-edit row selection for the inspector sidebar. The sidebar renders
  // OUTSIDE the marquee overlay (a sibling column), so its rows can't be
  // marquee-hit-tested — they drive selection imperatively through the hook's
  // `toggle`. Each row's `data-mv-id` (rendered via flowRowId, matching the
  // parser's projection) is still picked up by the engine's document-wide
  // tagger, so the committed-selection highlight is applied automatically.
  // `type: 'detail'` matches the type the parser stamps on every row node.
  const rowSelection = useMemo(
    () => ({
      selectMode: vibeSelectMode,
      onToggle: (rowId: string) => vibeToggleNode('detail', rowId),
    }),
    [vibeSelectMode, vibeToggleNode]
  );

  const toggleInSet = (setter: React.Dispatch<React.SetStateAction<Set<string>>>) => (id: string) =>
    setter((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const toggleCollapse = toggleInSet(setCollapsedBranches);
  const toggleFault = toggleInSet(setCollapsedFaults);
  const toggleGroup = toggleInSet(setCollapsedGroups);

  // "Collapse/Expand All" folds branches and fault paths together.
  const collapsibleTotal = branchSources.size + faultSources.size;
  const allCollapsed =
    collapsibleTotal > 0 &&
    collapsedBranches.size >= branchSources.size &&
    collapsedFaults.size >= faultSources.size;
  const toggleAll = () => {
    setCollapsedBranches(allCollapsed ? new Set() : new Set(branchSources));
    setCollapsedFaults(allCollapsed ? new Set() : new Set(faultSources));
  };

  // Top-right toolbar: the vibe-edit select toggle (only rendered by the hook
  // when the feature is enabled) alongside the collapse-all control. Either can
  // be absent, so the toolbar is shown whenever at least one is present.
  const toolbar =
    model && (collapsibleTotal > 0 || vibeToggle) ? (
      <div style={{ display: 'flex', gap: 8 }}>
        {collapsibleTotal > 0 ? (
          <ToolbarButton
            icon={allCollapsed ? <Maximize2 size={14} /> : <Minimize2 size={14} />}
            label={allCollapsed ? t('all.expand') : t('all.collapse')}
            onClick={toggleAll}
            title={t('branches.toggleAll')}
          />
        ) : null}
        {vibeToggle}
      </div>
    ) : undefined;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        maxHeight: '100%',
        overflow: 'hidden',
        backgroundColor: T.canvasBg,
        color: T.textPrimary,
        fontFamily: T.fontFamily,
      }}
    >
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        {/* Sidebar lives inside a fixed-content clipping wrapper so opening it
            reflows the canvas with an animated width transition. Content stays
            336 px wide (312 card + 12 × 2 margin) regardless of wrapper width,
            so the card doesn't squish mid-animation — it just slides into view
            as the wrapper expands. */}
        <div
          style={{
            width: model && sidebarOpen ? 336 : 0,
            flexShrink: 0,
            overflow: 'hidden',
            transition: 'width 240ms cubic-bezier(0.4, 0, 0.2, 1)',
          }}
          aria-hidden={!(model && sidebarOpen)}
        >
          {model ? (
            <div style={{ width: 336, height: '100%', display: 'flex' }}>
              <FlowInfoSidebar
                model={model}
                selectedNode={selectedNode}
                selectedGroup={selectedGroup}
                selectedStepStage={selectedStepStage}
                selectedStep={selectedStepData}
                onClearSelection={() => {
                  setSelectedId(null);
                  setSelectedGroupId(null);
                  setSelectedStep(null);
                }}
                onClose={() => setSidebarOpen(false)}
                rowSelection={rowSelection}
              />
            </div>
          ) : null}
        </div>
        <div
          style={{
            flex: 1,
            position: 'relative',
            minWidth: 0,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <CanvasViewport
            contentWidth={layout?.width}
            contentHeight={layout?.height}
            contentCenterX={layout?.spineCenterX}
            resetKey={model?.sourcePath ?? ''}
            overlayTopRight={toolbar}
            overlay={vibeOverlay}
            zoomControlsVariant="pill"
            legend={
              model && legendItems.length ? (
                // SDK's LegendPanel is styled to float above a positioned
                // parent (`bottom: 100%; right: 0`), which means the top of the
                // panel grows past the viewport when the legend is tall (Flow
                // legends can carry 20+ rows). `.flow-legend-wrap` in
                // ../../styles.css overrides that so the panel sits inside a
                // top:16/bottom:72 anchor, capped by max-height, with the body
                // scrolling internally when it overflows.
                <div className="flow-legend-wrap">
                  <LegendPanel items={legendItems} />
                </div>
              ) : null
            }
            onBackgroundClick={() => {
              setSelectedId(null);
              setSelectedGroupId(null);
              setSelectedStep(null);
            }}
          >
            {({ zoom, pan }) =>
              error ? (
                <ErrorState message={error} />
              ) : model && (isComputingLayout || !layout) ? (
                <LoadingState />
              ) : layout && model && viewModel ? (
                <Canvas
                  layout={layout}
                  model={viewModel}
                  zoom={zoom}
                  pan={pan}
                  selectedId={selectedId}
                  selectedGroupId={selectedGroupId}
                  collapsedBranches={collapsedBranches}
                  branchSources={branchSources}
                  collapsedFaults={collapsedFaults}
                  onSelect={(id) => {
                    setSelectedId(id);
                    setSelectedGroupId(null);
                    setSelectedStep(null);
                    setSidebarOpen(true);
                  }}
                  onSelectGroup={(id) => {
                    setSelectedGroupId(id);
                    setSelectedId(null);
                    setSelectedStep(null);
                    setSidebarOpen(true);
                  }}
                  onSelectStep={(stageId, stepName) => {
                    setSelectedStep({ stageId, stepName });
                    setSelectedId(null);
                    setSelectedGroupId(null);
                    setSidebarOpen(true);
                  }}
                  selectedStep={selectedStep}
                  onToggleCollapse={toggleCollapse}
                  onToggleFault={toggleFault}
                  onToggleGroup={(id) => {
                    // Selecting the group's container as we fold/unfold keeps
                    // the focus ring on it — "focus is back on the group" per
                    // spec.
                    setSelectedGroupId(id);
                    setSelectedId(null);
                    toggleGroup(id);
                  }}
                />
              ) : (
                <EmptyState />
              )
            }
          </CanvasViewport>
          {/* Vibe-edit prompt / chip / submit panel — bottom-docked over the
              canvas when a selection exists (null when the feature is off). */}
          {vibePanel}
          {!sidebarOpen ? (
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              style={{
                position: 'absolute',
                top: 16,
                left: 16,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                backgroundColor: T.bgElevated,
                color: T.textPrimary,
                border: `1px solid ${T.borderDefault}`,
                borderRadius: T.radiusMd,
                padding: '7px 12px',
                fontSize: 12,
                fontWeight: 600,
                fontFamily: T.fontFamily,
                cursor: 'pointer',
                zIndex: 5,
              }}
            >
              <ChevronRight size={14} />
              {t('info.flowInformation')}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
