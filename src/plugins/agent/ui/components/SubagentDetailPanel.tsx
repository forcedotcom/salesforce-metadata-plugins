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
import { useVibeEdit } from '@salesforce/metadata-core-sdk/vibe-edit';

import type { ActionDetail, SubagentNodeData } from '../../extract/ast-to-graph.js';
import {
  agentDetailSelectableNodes,
  subagentDetailNodeId,
  reasoningNodeId,
} from '../../agentSelectionGraph.js';
import { collectActionRefs, parseReasoning } from '../../extract/reasoningParser.js';
import { ActionsCard, ActionDetailCard } from './actions/ActionsCard';
import { PromptCard } from './PromptCard';
import { SubagentHeaderCard } from './SubagentHeaderCard';
import { ReasoningCard } from './ReasoningCard';
import { buildLabelMap, buildActionTargets, nullProtoRecord } from './labelMaps';
import { SubagentActionsContext, type SubagentActionsMaps } from './subagentActionsContext';
import { actionTargetDecoration, typeKind } from './chips/RefChip';
import { iconForActionKind, iconForVariableKind } from './icons';
import { SHARED_VIBE_EDIT_OPTIONS } from './AgentApp';
import { t } from '../i18n';

export interface SubagentDetailPanelProps {
  /** Sub-agent node data; `null` collapses the overlay. */
  subagent: SubagentNodeData | null;
  onBack: () => void;
  /** The `.agent` file path — surfaced to the agent as edit context for L2 selections. */
  filePath?: string;
  /**
   * Whether vibe-edit is enabled for this file — mirrors the host gate that L1
   * reads from `PLUGIN_DATA_RESPONSE.selectableNodes`. L2's selectable nodes are
   * view-dependent (computed per open subagent) so they can't be forwarded by
   * the host the way L1's are; instead we follow the SAME gate signal here. When
   * off, we feed `useVibeEdit` an empty list so it renders no Select-to-Edit UI.
   */
  vibeEditEnabled?: boolean;
}

// Human-readable labels for the action-target and variable-type kinds that
// `actionTargetDecoration()` / `typeKind()` produce. Only kinds we render
// need entries; anything missing falls back to a title-cased kind string.
const ACTION_KIND_KEYS = {
  flow: 'actionKind.flow',
  apex: 'actionKind.apex',
  prompt: 'actionKind.prompt',
  knowledge: 'actionKind.knowledge',
  retriever: 'actionKind.retriever',
  mcp: 'actionKind.mcp',
  mulesoft: 'actionKind.mulesoft',
  placeholder: 'actionKind.placeholder',
  quickaction: 'actionKind.quickaction',
  runexpressionset: 'actionKind.runexpressionset',
  external: 'actionKind.external',
  transition: 'actionKind.transition',
  'standard-invocable': 'actionKind.standard',
  escalate: 'actionKind.escalate',
} as const;

const VARIABLE_KIND_KEYS = {
  string: 'varKind.string',
  number: 'varKind.number',
  boolean: 'varKind.boolean',
  date: 'varKind.date',
  timestamp: 'varKind.timestamp',
  id: 'varKind.id',
  object: 'varKind.object',
  array: 'varKind.list',
  currency: 'varKind.currency',
  knowledge: 'varKind.knowledge',
  system: 'varKind.system',
} as const;

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);
const actionKindLabel = (kind: string): string =>
  has(ACTION_KIND_KEYS, kind)
    ? t(ACTION_KIND_KEYS[kind as keyof typeof ACTION_KIND_KEYS])
    : titleCase(kind);
const variableKindLabel = (kind: string): string =>
  has(VARIABLE_KIND_KEYS, kind)
    ? t(VARIABLE_KIND_KEYS[kind as keyof typeof VARIABLE_KIND_KEYS])
    : titleCase(kind);

function titleCase(kind: string): string {
  return kind
    .split(/[-_]/g)
    .map((s) => (s.length > 0 ? s[0].toUpperCase() + s.slice(1) : s))
    .join(' ');
}

/**
 * Build the L2 legend from the kinds actually present in the subagent's
 * data — action-target kinds from the ACTIONS card + inline reasoning
 * actions, and variable-type kinds derived from every action's INPUTS /
 * OUTPUTS. Empty kinds are skipped so the legend only shows what the
 * user can actually see rendered on the panel.
 *
 * The script-wide `variables:` map is intentionally NOT consulted here:
 * it's identical across every subagent, so including it would make the
 * legend static instead of reflecting the currently opened subagent.
 */
function buildL2Legend(
  actions: ActionDetail[],
  reasoningActions: ActionDetail[]
): LegendItem[] {
  const actionKinds = new Set<string>();
  for (const a of [...actions, ...reasoningActions]) {
    if (!a.target) continue;
    const kind = actionTargetDecoration(a.target).kind;
    // 'ref' is an alias indirection (target starts with `@actions.…`) — it
    // doesn't represent a distinct action type, so hide it from the legend.
    // 'setvar' (`@utils.setVariables`) is a variable-mutation helper, not
    // a distinct action type worth calling out in the legend.
    if (kind === 'ref' || kind === 'setvar') continue;
    actionKinds.add(kind);
  }

  const variableKinds = new Set<string>();
  for (const a of [...actions, ...reasoningActions]) {
    for (const p of [...a.inputs, ...a.outputs]) {
      const kind = typeKind(p.type);
      if (kind && kind !== 'unknown') variableKinds.add(kind);
    }
  }

  // Section-header pseudo-item. The shared LegendPanel renders every
  // entry as `<icon><label>` — we emit a header by leaving the icon slot
  // empty and tagging the label with `agent-legend__section` so CSS can
  // style it distinctly from a real legend row.
  const section = (key: string, label: string): LegendItem => ({
    key: `section:${key}`,
    icon: <span className="agent-legend__section-icon" aria-hidden />,
    label: (<span className="agent-legend__section">{label}</span>) as unknown as string,
  });

  const items: LegendItem[] = [
    section('type', t('legend.type')),
    {
      key: 'subagent-header',
      icon: (
        <span className="agent-legend__avatar agent-legend__avatar--subagent" aria-hidden>
          #
        </span>
      ),
      label: t('meta.subagentTopic'),
    },
  ];
  const actionKindsSorted = Array.from(actionKinds).sort();
  if (actionKindsSorted.length > 0) items.push(section('action', t('legend.action')));
  for (const kind of actionKindsSorted) {
    const Icon = iconForActionKind(kind);
    items.push({
      key: `action:${kind}`,
      icon: (
        <span
          className={`agent-legend__glyph agent-detail-actions-pill__icon agent-detail-actions-pill__icon--${kind} agent-detail-actions-pill__icon--svg`}
          aria-hidden
        >
          <Icon size={14} />
        </span>
      ),
      label: actionKindLabel(kind),
    });
  }

  const variableKindsSorted = Array.from(variableKinds).sort();
  if (variableKindsSorted.length > 0) items.push(section('variable', t('legend.variable')));
  for (const kind of variableKindsSorted) {
    const Icon = iconForVariableKind(kind);
    items.push({
      key: `var:${kind}`,
      icon: (
        <span
          className={`agent-legend__glyph agent-detail-param-pill__icon agent-detail-param-pill__icon--svg`}
          aria-hidden
        >
          <Icon size={14} />
        </span>
      ),
      label: variableKindLabel(kind),
    });
  }

  return items;
}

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
            slot="before"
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
            slot="after"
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
export function SubagentDetailPanel({
  subagent,
  onBack,
  filePath,
  vibeEditEnabled = false,
}: SubagentDetailPanelProps) {
  const actions = subagent?.actions ?? [];
  // Which action's L3 detail is open (also opened via double-click in select-mode).
  const [selectedAction, setSelectedAction] = useState<string | null>(null);

  // L2 vibe-edit: make EVERYTHING editable in this subagent's detail selectable
  // — the subagent (its description/instructions), its reasoning blocks, its
  // actions, and (once an action is opened) each action's TARGET and individual
  // INPUT / OUTPUT params. Scoped to the open subagent, so the node list changes
  // as the L3 detail opens/closes. Each card/pill carries the matching
  // data-mv-id; the marquee overlay + prompt panel are mounted over the canvas.
  // Only project L2 selectables when the host gate is open (vibeEditEnabled).
  // Gated off → empty list → useVibeEdit renders no toggle/overlay/panel, so L2
  // degrades to a plain detail view exactly like L1.
  const detailNodes = useMemo(
    () => (vibeEditEnabled && subagent ? agentDetailSelectableNodes(subagent, filePath) : []),
    [vibeEditEnabled, subagent, filePath]
  );
  const {
    toggleButton: detailToggle,
    overlay: detailOverlay,
    panel: detailPanel,
  } = useVibeEdit({
    nodes: detailNodes,
    options: {
      ...SHARED_VIBE_EDIT_OPTIONS,
      // Double-click an action pill in select-mode → open its L3 detail (so its
      // TARGET / INPUTS / OUTPUTS become selectable) WITHOUT leaving select-mode.
      // Only the base `action` node opens a detail; its target/param children
      // are leaf selectables, not openable.
      onActivate: (nodeId) => {
        const node = detailNodes.find((n) => n.id === nodeId);
        if (node?.type === 'action') setSelectedAction(node.apiName);
      },
    },
  });
  // Rehydrate variableTypes from JSON-deserialized payload to null-prototype
  // record. The parser creates `Object.create(null)`, but after JSON
  // round-trip across the message bus the object has a normal prototype, so
  // a poisoned key like `constructor` resolves to the inherited function
  // instead of `undefined`.
  const variableTypes = useMemo(
    () => nullProtoRecord(subagent?.variableTypes),
    [subagent?.variableTypes]
  );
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

  const legendItems = useMemo(
    () => buildL2Legend(actions, reasoningActions),
    [actions, reasoningActions]
  );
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
      aria-label={t('aria.subagentDetails', { name: subagent.label })}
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
          aria-label={t('nav.backToGraph')}
          onClick={onBack}
        >
          <span aria-hidden>←</span> {t('nav.goBack')}
        </button>
        <span className="agent-detail-overlay__breadcrumb" aria-hidden>›</span>
        <h1 className="agent-detail-overlay__title">{subagent.label}</h1>
        <div className="agent-detail-overlay__vibe-toggle">{detailToggle}</div>
      </header>
      <div className="agent-detail-overlay__canvas">
        {detailOverlay}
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
            aria-label={t('canvas.detailLabel')}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={20}
              size={1.5}
              color="var(--mv-canvas-grid)"
              bgColor="var(--mv-canvas-bg)"
            />
            <ZoomBar legend={<LegendPanel items={legendItems} />} />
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
      {detailPanel}
    </div>
    </SubagentActionsContext.Provider>
  );
}
