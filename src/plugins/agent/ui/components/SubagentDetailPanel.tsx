/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useEffect, useMemo, useState } from 'react';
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

  // Reset selection whenever the open subagent changes (or the panel closes).
  // Keyed on the subagent reference so distinct subagents with the same label
  // still trigger a reset.
  useEffect(() => {
    setSelectedAction(null);
  }, [subagent]);

  // Restore focus to the back button when the action detail card closes.
  // When selectedAction transitions from non-null to null (via × or Escape),
  // return focus to a stable element so keyboard users don't lose their place.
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
    // Defensively focus the back button with retry to defeat enter-transition
    // races. If the button is still in an animation or temporarily unfocusable,
    // retry once on the next frame; if that still fails, fall back to the first
    // sentinel which we know is mounted.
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
        // Peel the inner ActionDetailCard first if one is open — closing the
        // whole overlay in a single keystroke loses context for users who
        // drilled into an action and only want to back out of that view.
        if (selectedActionRef.current !== null) {
          setSelectedAction(null);
        } else {
          onBack();
        }
        return;
      }
      // Focus trap using sentinel elements: when Tab lands on a sentinel,
      // cycle focus to the opposite sentinel. This avoids per-keystroke
      // querySelectorAll + getClientRects() DOM scans. If focus is outside
      // the overlay (escaped before the trap was ready), redirect it back in.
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
      // Restore focus to the originating element. Guard the ref in case the
      // node was removed from the DOM between open and close.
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
  // Build the three derived maps from `actions` (and `reasoning.actions`) in a
  // single useMemo, then distribute via context so descendant cards no longer
  // recompute identical maps. Centralizing here also keeps `actionNames`
  // available for collectActionRefs without a separate useMemo.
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

  if (!subagent) return null;

  // Selecting an action only opens / re-targets the side panel. Re-clicking
  // the same action (in the ACTIONS list or in a reasoning pill elsewhere)
  // is a no-op and keeps the panel open — users close it explicitly via the
  // × button or Escape, not by accidentally re-clicking the source pill.
  const selectAction = (name: string) => {
    setSelectedAction(name);
  };
  const clearAction = () => setSelectedAction(null);

  // Selection can come from either the top-level ACTIONS card or the
  // REASONING card's pill list — the latter resolves against
  // `reasoning.actions` (inline shorthand actions like `@utils.escalate`).
  const reasoningActions = subagent.reasoning?.actions ?? [];
  const selectedActionDetail = selectedAction
    ? actions.find((a) => a.name === selectedAction) ??
      reasoningActions.find((a) => a.name === selectedAction) ??
      null
    : null;

  return (
    <SubagentActionsContext.Provider value={actionMaps}>
    <div
      ref={overlayRef}
      className={`agent-detail-overlay${selectedActionDetail ? ' agent-detail-overlay--with-side' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Subagent details: ${subagent.label}`}
    >
      {/* First sentinel for focus trap — invisible but focusable */}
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
      <div className="agent-detail-overlay__scroll">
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
        <ActionDetailCard
          action={selectedActionDetail}
          onClose={() => setSelectedAction(null)}
        />
      )}
      {/* Last sentinel for focus trap — invisible but focusable */}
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

