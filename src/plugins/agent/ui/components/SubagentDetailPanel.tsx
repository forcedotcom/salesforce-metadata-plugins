/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useEffect, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Node as RFNode,
  type NodeTypes,
} from '@xyflow/react';
// @ts-ignore — CSS side-effect import; no type declarations needed.
import '@xyflow/react/dist/style.css';
import { LegendPanel, ZoomBar, type LegendItem } from '@salesforce/metadata-core-sdk/components';

import type { ActionDetail, SubagentNodeData } from '../../extract/ast-to-graph.js';
import { collectActionRefs, parseReasoning } from '../../extract/reasoningParser.js';
import { ActionsCard, ActionDetailCard } from './actions/ActionsCard';
import { PromptCard } from './PromptCard';
import { SubagentHeaderCard } from './SubagentHeaderCard';
import { ReasoningCard } from './ReasoningCard';
import { buildLabelMap, buildActionTargets, nullProtoRecord } from './labelMaps';
import { SubagentActionsContext, type SubagentActionsMaps } from './subagentActionsContext';

export interface SubagentDetailPanelProps {
  /** Sub-agent node data; `null` collapses the overlay. */
  subagent: SubagentNodeData | null;
  onBack: () => void;
}

// Legend for L2 pan/zoom bar. Reuses the same shared ZoomBar as L1 so the
// gesture affordance and keyboard shortcuts stay consistent across views.
const L2_LEGEND: LegendItem[] = [
  {
    key: 'subagent',
    icon: <span className="agent-legend__swatch agent-legend__swatch--subagent" />,
    label: 'Subagent/Topic',
  },
];

/**
 * Payload for the single custom node that carries the L2 card column and
 * the optional L3 action-detail side panel into the React Flow viewport.
 * Hosting L3 inside the same node means pan/zoom applies to both together.
 */
interface DetailCardsData extends Record<string, unknown> {
  subagent: SubagentNodeData;
  actions: ActionDetail[];
  variableTypes: Record<string, string>;
  reasoningBlocks: ReturnType<typeof parseReasoning>;
  flowRefs: string[];
  selectedAction: string | null;
  selectedActionDetail: ActionDetail | null;
  selectAction: (name: string) => void;
  clearAction: () => void;
}

/**
 * Custom React Flow node that renders the L2 card column plus, when a
 * step is selected, the L3 action-detail card immediately to its right.
 *
 * Interactive elements (buttons, pills, expandables) keep native pointer +
 * keyboard behavior because the node is `selectable:false` and
 * `focusable:false` (set at the ReactFlow level) so RF never intercepts
 * events. The wrapper class combines `nopan nodrag nowheel` so pane pan,
 * node drag, and RF wheel-zoom don't swallow child clicks.
 */
function DetailCardsNode({ data }: { data: DetailCardsData }) {
  const {
    subagent,
    actions,
    variableTypes,
    reasoningBlocks,
    flowRefs,
    selectedAction,
    selectedActionDetail,
    selectAction,
    clearAction,
  } = data;

  return (
    <div className="agent-detail-overlay__stage">
      <div className="agent-detail-overlay__cards">
        <SubagentHeaderCard
          data={subagent}
          flowRefs={flowRefs}
          onSelectStep={selectAction}
          selectedAction={selectedAction}
        />
        {actions.length > 0 && (
          <ActionsCard
            actions={actions}
            selectedAction={selectedAction}
            onSelect={selectAction}
            onClear={clearAction}
          />
        )}
        {subagent.beforeReasoning && (
          <PromptCard
            label="BEFORE REASONING"
            text={subagent.beforeReasoning}
            actions={actions}
            onSelectAction={selectAction}
            variableTypes={variableTypes}
          />
        )}
        {subagent.reasoning && (
          <ReasoningCard
            reasoning={subagent.reasoning}
            blocks={reasoningBlocks}
            actions={actions}
            onSelectAction={selectAction}
            onClearAction={clearAction}
            variableTypes={variableTypes}
            selectedAction={selectedAction}
          />
        )}
        {subagent.afterReasoning && (
          <PromptCard
            label="AFTER REASONING"
            text={subagent.afterReasoning}
            actions={actions}
            onSelectAction={selectAction}
            variableTypes={variableTypes}
          />
        )}
      </div>
      {selectedActionDetail && (
        <div className="agent-detail-overlay__side">
          <ActionDetailCard action={selectedActionDetail} onClose={clearAction} />
        </div>
      )}
    </div>
  );
}

const nodeTypes: NodeTypes = { detailCards: DetailCardsNode };

/**
 * Re-fit the card node when the open subagent changes or when the L3 side
 * panel toggles. Runs inside the ReactFlowProvider so `useReactFlow` is
 * available; scoped to a tiny component so state changes here don't
 * rerender the whole overlay.
 */
function FitOnChange({
  fitKey,
  disabled,
}: {
  fitKey: string;
  disabled: boolean;
}) {
  const { fitView } = useReactFlow();
  // Skip the first run: ReactFlow's own `fitView` prop already fits on mount,
  // and racing a second fitView call before the node's ResizeObserver has
  // measured its DOM can leave the viewport off-center.
  const firstRun = React.useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return undefined;
    }
    const id = requestAnimationFrame(() => {
      fitView({ padding: 0.15, duration: disabled ? 0 : 250, maxZoom: 1 });
    });
    return () => cancelAnimationFrame(id);
  }, [fitKey, disabled, fitView]);
  return null;
}

/**
 * Full-canvas overlay for a single subagent.
 *
 * Layout:
 *   1. Header card — label, description, back button, optional flow strip
 *      of action references found in the reasoning.
 *   2. ACTIONS card — every action visible upfront. Clicking expands
 *      TARGET / INPUTS / OUTPUTS inline; multi-open with search and
 *      expand-all / collapse-all.
 *   3. REASONING card — the instructions body is parsed into structural
 *      blocks. Each top-level `If` becomes its own collapsible card so
 *      the user can drill into one branch at a time. Non-If blocks
 *      (headers, bullets, declarations, prose) render inline above the
 *      collapsible If cards.
 *
 * Both the L2 card column and the L3 action detail card live inside a
 * single React Flow custom node so pan/zoom applies to them together.
 */
export function SubagentDetailPanel({ subagent, onBack }: SubagentDetailPanelProps) {
  const actions = subagent?.actions ?? [];
  // Rehydrate variableTypes from JSON-deserialized payload to null-prototype
  // record. The parser creates `Object.create(null)`, but after JSON
  // round-trip across the message bus the object has a normal prototype, so
  // a poisoned key like `constructor` resolves to the inherited function
  // instead of `undefined`.
  const variableTypes = useMemo(
    () => nullProtoRecord(subagent?.variableTypes),
    [subagent?.variableTypes]
  );
  const [selectedAction, setSelectedAction] = useState<string | null>(null);
  const backButtonRef = React.useRef<HTMLButtonElement>(null);
  const overlayRef = React.useRef<HTMLDivElement>(null);
  const firstSentinelRef = React.useRef<HTMLSpanElement>(null);
  const lastSentinelRef = React.useRef<HTMLSpanElement>(null);
  // Element that held focus when the overlay opened — restored on close so
  // keyboard users land back on the originating subagent node in the graph.
  const triggerRef = React.useRef<Element | null>(null);
  // Mirror of `selectedAction` for the Escape handler. The keydown listener
  // is intentionally bound once per `subagent`, so reading the latest value
  // through a ref avoids rebinding on every selection change.
  const selectedActionRef = React.useRef<string | null>(null);
  selectedActionRef.current = selectedAction;

  // Respect prefers-reduced-motion for the fitView animation.
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  useEffect(() => {
    const mql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    if (!mql) return undefined;
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  // Reset selection whenever the open subagent changes (or the panel closes).
  useEffect(() => {
    setSelectedAction(null);
  }, [subagent]);

  // Restore focus to the back button when the action detail card closes.
  const prevSelectedActionRef = React.useRef<string | null>(null);
  useEffect(() => {
    const wasSelected = prevSelectedActionRef.current !== null;
    if (wasSelected && selectedAction === null) {
      backButtonRef.current?.focus();
    }
    prevSelectedActionRef.current = selectedAction;
  }, [selectedAction]);

  // Auto-focus the back button on open, close the overlay on Escape, trap Tab
  // inside the overlay using sentinel elements, and restore focus to the
  // originating node on close.
  useEffect(() => {
    if (!subagent) return undefined;
    triggerRef.current = document.activeElement;
    const focusBackButton = () => {
      const btn = backButtonRef.current;
      btn?.focus();
      const focused = document.activeElement === btn || overlayRef.current?.contains(document.activeElement);
      if (!focused) {
        requestAnimationFrame(() => {
          const btn2 = backButtonRef.current;
          btn2?.focus();
          const focused2 = document.activeElement === btn2 || overlayRef.current?.contains(document.activeElement);
          if (!focused2) {
            firstSentinelRef.current?.focus();
          }
        });
      }
    };
    focusBackButton();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (selectedActionRef.current !== null) {
          setSelectedAction(null);
        } else {
          onBack();
        }
        return;
      }
      if (e.key === 'Tab') {
        const active = document.activeElement;
        const insideOverlay = overlayRef.current?.contains(active);
        if (!insideOverlay) {
          e.preventDefault();
          (e.shiftKey ? lastSentinelRef.current : backButtonRef.current)?.focus();
          return;
        }
        if (e.shiftKey && active === firstSentinelRef.current) {
          e.preventDefault();
          lastSentinelRef.current?.focus();
        } else if (!e.shiftKey && active === lastSentinelRef.current) {
          e.preventDefault();
          firstSentinelRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const trigger = triggerRef.current as HTMLElement | null;
      if (trigger && typeof trigger.focus === 'function' && document.contains(trigger)) {
        trigger.focus();
      }
    };
  }, [subagent, onBack]);

  const reasoningBlocks = useMemo(
    () =>
      subagent?.reasoning?.instructions ? parseReasoning(subagent.reasoning.instructions) : [],
    [subagent?.reasoning?.instructions]
  );
  const reasoningActionsList = subagent?.reasoning?.actions;
  const actionMaps = useMemo<SubagentActionsMaps>(
    () => ({
      actionNames: new Set(actions.map((a) => a.name)),
      labelByName: buildLabelMap(actions),
      actionTargets: buildActionTargets(actions, reasoningActionsList),
    }),
    [actions, reasoningActionsList]
  );
  const flowRefs = useMemo(
    () => collectActionRefs(reasoningBlocks, actionMaps.actionNames),
    [reasoningBlocks, actionMaps]
  );

  const selectAction = React.useCallback((name: string) => {
    setSelectedAction(name);
  }, []);
  const clearAction = React.useCallback(() => setSelectedAction(null), []);

  // Selection can come from either the top-level ACTIONS card or the
  // REASONING card's pill list — the latter resolves against
  // `reasoning.actions` (inline shorthand actions like `@utils.escalate`).
  const reasoningActions = subagent?.reasoning?.actions ?? [];
  const selectedActionDetail = selectedAction
    ? actions.find((a) => a.name === selectedAction) ??
      reasoningActions.find((a) => a.name === selectedAction) ??
      null
    : null;

  const cardNodes: RFNode<DetailCardsData>[] = useMemo(() => {
    if (!subagent) return [];
    return [
      {
        id: 'detail-cards',
        type: 'detailCards',
        position: { x: 0, y: 0 },
        draggable: false,
        selectable: false,
        focusable: false,
        data: {
          subagent,
          actions,
          variableTypes,
          reasoningBlocks,
          flowRefs,
          selectedAction,
          selectedActionDetail,
          selectAction,
          clearAction,
        },
        // `nodrag` blocks node drag (belt-and-suspenders since
        // nodesDraggable=false). We deliberately DO NOT set `nopan` /
        // `nowheel` — the card node fills most of the viewport, so
        // suppressing pane pan/scroll there would make pan and scroll-pan
        // feel broken. Interactive elements (buttons, pills) still get
        // their clicks because RF only starts a pan on mousemove after
        // mousedown, not on the click itself.
        className: 'agent-detail-overlay__card-node nodrag',
      },
    ];
  }, [
    subagent,
    actions,
    variableTypes,
    reasoningBlocks,
    flowRefs,
    selectedAction,
    selectedActionDetail,
    selectAction,
    clearAction,
  ]);

  if (!subagent) return null;

  // Stable key for FitOnChange. Include selection so re-fit runs when the
  // L3 side panel opens or closes (node width changes ~380px).
  const fitKey = `${subagent.label}::${selectedActionDetail ? selectedActionDetail.name : '-'}`;

  return (
    <SubagentActionsContext.Provider value={actionMaps}>
    <div
      ref={overlayRef}
      className={`agent-detail-overlay${selectedActionDetail ? ' agent-detail-overlay--with-side' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Subagent details: ${subagent.label}`}
    >
      <span
        ref={firstSentinelRef}
        tabIndex={0}
        style={{
          position: 'absolute',
          width: '1px',
          height: '1px',
          opacity: 0,
          clip: 'rect(0 0 0 0)',
          overflow: 'hidden',
        }}
        aria-hidden="true"
      />
      <header className="agent-detail-overlay__header">
        <button
          ref={backButtonRef}
          type="button"
          className="agent-detail-overlay__back"
          aria-label="Back to graph"
          onClick={onBack}
        >
          <span aria-hidden>←</span> Go Back
        </button>
        <span className="agent-detail-overlay__breadcrumb" aria-hidden>›</span>
        <h1 className="agent-detail-overlay__title">{subagent.label}</h1>
      </header>
      <div className="agent-detail-overlay__canvas">
        <ReactFlowProvider>
          <ReactFlow
            nodes={cardNodes}
            edges={[]}
            nodeTypes={nodeTypes}
            colorMode="system"
            fitView
            fitViewOptions={{ padding: 0.15, maxZoom: 1, duration: prefersReducedMotion ? 0 : undefined }}
            nodesDraggable={false}
            nodesConnectable={false}
            nodesFocusable={false}
            edgesFocusable={false}
            elementsSelectable={false}
            panOnDrag
            panOnScroll
            zoomOnScroll={false}
            zoomOnPinch
            zoomOnDoubleClick={false}
            minZoom={0.4}
            maxZoom={2}
            proOptions={{ hideAttribution: true }}
            aria-label="Subagent detail canvas — drag or wheel to pan, pinch or +/- to zoom"
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={20}
              size={1.5}
              color="var(--mv-canvas-grid)"
              bgColor="var(--mv-canvas-bg)"
            />
            <ZoomBar legend={<LegendPanel items={L2_LEGEND} />} />
            <FitOnChange fitKey={fitKey} disabled={prefersReducedMotion} />
          </ReactFlow>
        </ReactFlowProvider>
      </div>
      <span
        ref={lastSentinelRef}
        tabIndex={0}
        style={{
          position: 'absolute',
          width: '1px',
          height: '1px',
          opacity: 0,
          clip: 'rect(0 0 0 0)',
          overflow: 'hidden',
        }}
        aria-hidden="true"
      />
    </div>
    </SubagentActionsContext.Provider>
  );
}
