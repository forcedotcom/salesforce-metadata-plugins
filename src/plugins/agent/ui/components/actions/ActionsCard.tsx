/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useState } from 'react';
import type { ActionDetail, ActionParam } from '../../../extract/ast-to-graph.js';
import {
  actionNodeId,
  actionTargetNodeId,
  actionParamNodeId,
  actionHeadingNodeId,
  headingNodeId,
} from '../../../agentSelectionGraph.js';
import { actionTargetDecoration, typeKind } from '../chips/RefChip';
import { iconForActionKind, iconForVariableKind, ChevronIcon } from '../icons';
import { InfoBadge, CARD_TOOLTIPS } from '../InfoBadge';

/**
 * Collapsible ACTIONS card. Renders each action as a compact pill chip.
 * Clicking a chip selects it; the floating ActionDetailCard renders the
 * full TARGET / INPUTS / OUTPUTS for the selected action.
 */
export function ActionsCard({
  actions,
  selectedAction,
  onSelect,
  onClear,
}: {
  actions: ActionDetail[];
  selectedAction: string | null;
  onSelect: (name: string) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(true);
  return (
    <div className={`agent-detail-card agent-detail-card--actions${open ? ' agent-detail-card--open' : ''}`}>
      <button
        type="button"
        className="agent-detail-card__collapsible-header"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="agent-detail-card__chevron" aria-hidden>
          <ChevronIcon />
        </span>
        <span
          className="agent-detail-card__badge-text"
          role="heading"
          aria-level={2}
          data-mv-id={headingNodeId('actions')}
        >
          ACTIONS
        </span>
        <InfoBadge tooltip={CARD_TOOLTIPS.ACTIONS} />
      </button>
      {open && (
        <div className="agent-detail-actions-pills">
          {actions.map((action) => {
            const isSelected = action.name === selectedAction;
            const deco = actionTargetDecoration(action.target);
            const Icon = iconForActionKind(deco.kind);
            return (
              <button
                key={action.name}
                type="button"
                className={`agent-detail-actions-pill${isSelected ? ' agent-detail-actions-pill--selected' : ''}`}
                data-mv-id={actionNodeId(action.name)}
                onClick={() => onSelect(action.name)}
                aria-pressed={isSelected}
                title={action.name}
              >
                <span
                  className={`agent-detail-actions-pill__icon agent-detail-actions-pill__icon--${deco.kind} agent-detail-actions-pill__icon--svg`}
                  aria-hidden
                >
                  <Icon size={18} />
                </span>
                <span className="agent-detail-actions-pill__label">
                  {action.label ?? action.name}
                </span>
                {isSelected && (
                  <button
                    type="button"
                    className="agent-detail-actions-pill__clear"
                    aria-label="Clear selection"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClear();
                    }}
                  >
                    <span aria-hidden>×</span>
                  </button>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Floating side card showing the full detail for the selected action.
 * Positioned to the right of the main detail column, matching the
 * Expanded States reference.
 */
export function ActionDetailCard({ action, onClose }: { action: ActionDetail; onClose: () => void }) {
  const deco = actionTargetDecoration(action.target);
  const Icon = iconForActionKind(deco.kind);
  // Use `role="complementary"` instead of nesting `role="dialog"` inside the
  // overlay's own `role="dialog"`. ARIA does not allow nested dialogs, and a
  // screen reader would otherwise announce two modal contexts at once.
  return (
    <aside
      className="agent-detail-action-card"
      role="complementary"
      aria-label={`Action ${action.name}`}
    >
      <div className="agent-detail-action-card__header">
        <span
          className={`agent-detail-action-card__icon agent-detail-action-card__icon--${deco.kind} agent-detail-action-card__icon--svg`}
          aria-hidden
        >
          <Icon size={28} />
        </span>
        <div className="agent-detail-action-card__heading-group">
          <h2
            className="agent-detail-action-card__title"
            data-mv-id={actionHeadingNodeId(action.name, 'title')}
          >
            {action.label ?? action.name}
          </h2>
          <div className="agent-detail-action-card__subtitle">{action.name}</div>
        </div>
        <button
          type="button"
          className="agent-detail-action-card__close"
          aria-label="Close"
          onClick={onClose}
        >
          <span aria-hidden>×</span>
        </button>
      </div>
      <div className="agent-detail-action-card__body">
        <div
          className="agent-detail-action-card__name"
          data-mv-id={actionHeadingNodeId(action.name, 'name')}
        >
          {action.name}
        </div>
        {action.target && (
          <div
            className="agent-detail-action-card__target"
            data-mv-id={actionTargetNodeId(action.name)}
          >
            <span aria-hidden>◎</span>
            <span className="agent-detail-action-card__target-label">TARGET</span>
            <span className="agent-detail-action-card__target-value">{action.target}</span>
          </div>
        )}
        <ParamList label="INPUTS" icon="↓" params={action.inputs} actionName={action.name} direction="input" />
        <ParamList label="OUTPUTS" icon="↑" params={action.outputs} actionName={action.name} direction="output" />
      </div>
    </aside>
  );
}

export function ParamList({
  label,
  icon,
  params,
  actionName,
  direction,
}: {
  label: string;
  icon: string;
  params: ActionParam[];
  /** Owning action name — used to build each param's selectable id. */
  actionName?: string;
  /** Which slot these params belong to — namespaces the selectable id. */
  direction?: 'input' | 'output';
}) {
  if (params.length === 0) return null;
  const headingId =
    actionName && direction
      ? actionHeadingNodeId(actionName, direction === 'input' ? 'inputs' : 'outputs')
      : undefined;
  return (
    <div className="agent-detail-card__params">
      <div className="agent-detail-card__section-label" data-mv-id={headingId}>
        <span aria-hidden>{icon}</span> {label}
      </div>
      <div className="agent-detail-card__param-pills">
        {params.map((p) => {
          const kind = typeKind(p.type);
          // Neutral (#6B7281) variant: this list is the L3 Action Details
          // side panel — the surrounding chip already provides the type
          // signal via its own tint, so the icon uses a neutral background
          // to avoid competing colour blocks.
          const Icon = iconForVariableKind(kind, { neutral: true });
          const mvId =
            actionName && direction ? actionParamNodeId(actionName, direction, p.name) : undefined;
          return (
            <span
              key={p.name}
              className={`agent-detail-param-pill agent-detail-param-pill--${kind}`}
              title={p.label ?? p.name}
              data-mv-id={mvId}
            >
              <span
                className="agent-detail-param-pill__icon agent-detail-param-pill__icon--svg"
                aria-hidden
              >
                <Icon size={16} />
              </span>
              <span className="agent-detail-param-pill__name">{p.name}</span>
              {p.type && <span className="agent-detail-param-pill__type">{p.type}</span>}
            </span>
          );
        })}
      </div>
    </div>
  );
}
