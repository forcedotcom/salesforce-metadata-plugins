/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useMemo, useState } from 'react';
import type { ActionDetail, SubagentNodeData } from '../../extract/ast-to-graph.js';
import { hasStructure, parseInline, type ReasoningBlock } from '../../extract/reasoningParser.js';
import { parseNamespacedRef } from '../../extract/parseNamespacedRef.js';
import { humanize, variableTypeDecoration, actionTargetDecoration } from './chips/RefChip';
import { iconForActionKind, iconForVariableKind, ChevronIcon } from './icons';
import { InfoBadge, CARD_TOOLTIPS } from './InfoBadge';
import { InlineNodes } from './reasoning/InlineNodes';
import { StructuredInstructions } from './StructuredInstructions';
import { useSubagentActions } from './subagentActionsContext';
import { reasoningNodeId, headingNodeId, reasoningActionNodeId } from '../../agentSelectionGraph.js';
import { t } from '../i18n';

// `reasoning.actions:` aliases like `myAlias: @actions.foo` resolve through
// this pattern — capture group is the dotted path after the namespace.
// Hoisted to module scope so each pill render doesn't recompile the regex.
const ACTION_ALIAS_RE = /^@actions?\.([\w.]+)$/;

export function ReasoningCard({
  reasoning,
  blocks,
  actions,
  onSelectAction,
  onClearAction,
  variableTypes,
  selectedAction,
}: {
  reasoning: NonNullable<SubagentNodeData['reasoning']>;
  blocks: ReasoningBlock[];
  actions: ActionDetail[];
  onSelectAction: (name: string) => void;
  onClearAction: () => void;
  variableTypes: Record<string, string>;
  selectedAction: string | null;
}) {
  const { actionNames, labelByName, actionTargets } = useSubagentActions();
  const [open, setOpen] = useState(false);
  const structured = hasStructure(blocks);
  const inlineTokens = useMemo(
    () => (open && reasoning.instructions ? parseInline(reasoning.instructions) : []),
    [open, reasoning.instructions]
  );

  return (
    <div
      className={`agent-detail-card agent-detail-card--reasoning${open ? ' agent-detail-card--open' : ''}`}
      // Only stamp the instructions-editing target when instructions actually
      // exist. The graph emits reasoningNodeId('reasoning') / headingNodeId('reasoning')
      // solely when `reasoning.instructions` is truthy (agentSelectionGraph.ts:247,282),
      // but this card also renders for a reasoning block that has only actionRefs
      // (readReasoning keeps such a block — ast-to-graph.ts:340). Without this guard
      // an instructions-less block would stamp two data-mv-ids with no matching
      // SelectableNode, so clicks/marquee on them fall through silently.
      data-mv-id={reasoning.instructions ? reasoningNodeId('reasoning') : undefined}
    >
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
          // Same instructions-gate as the card's reasoningNodeId above: the graph
          // only emits this heading node when reasoning.instructions is truthy.
          data-mv-id={reasoning.instructions ? headingNodeId('reasoning') : undefined}
        >
          REASONING
        </span>
        <InfoBadge tooltip={CARD_TOOLTIPS.REASONING} />
      </button>
      {open && (
        <div className="agent-detail-card__collapsible-body">
          {reasoning.instructions &&
            (structured ? (
              <StructuredInstructions
                blocks={blocks}
                actionNames={actionNames}
                labelByName={labelByName}
                onSelectAction={onSelectAction}
                variableTypes={variableTypes}
                actions={actions}
                reasoningActions={reasoning.actions}
              />
            ) : (
              <div className="agent-detail-card__instructions">
                <InlineNodes
                  inline={inlineTokens}
                  actionNames={actionNames}
                  labelByName={labelByName}
                  onSelectAction={onSelectAction}
                  variableTypes={variableTypes}
                  actionTargets={actionTargets}
                />
              </div>
            ))}
          {reasoning.actionRefs && reasoning.actionRefs.length > 0 && (
            <ReasoningActionsSection
              actionRefs={reasoning.actionRefs}
              variableTypes={variableTypes}
              selectedAction={selectedAction}
              onSelect={onSelectAction}
              onClear={onClearAction}
            />
          )}
        </div>
      )}
    </div>
  );
}

/**
 * "Actions available for reasoning" pill list rendered at the bottom of the
 * REASONING card body. Lists every name declared under `reasoning.actions:`.
 *
 * Icons come from each ref's `reasoning.actions:` entry (so shorthand
 * `@utils.escalate` etc. get the right icon). Clickability is a separate
 * gate: a pill is interactive only when the same name is also declared at
 * the subagent's top-level `actions:` block — clicking opens that action's
 * detail card. Inline `@utils.*` shorthands that exist only inside
 * `reasoning.actions:` render as non-interactive chips.
 *
 * Refs that match a declared variable get the variable-type icon; anything
 * else falls back to the generic bolt glyph.
 */
export function ReasoningActionsSection({
  actionRefs,
  variableTypes,
  selectedAction,
  onSelect,
  onClear,
}: {
  actionRefs: string[];
  variableTypes: Record<string, string>;
  selectedAction: string | null;
  onSelect: (name: string) => void;
  onClear: () => void;
}) {
  // Single context read replaces three useMemos building identical maps. The
  // panel-level provider computes labelByName/actionTargets/actionNames once.
  const { labelByName, actionTargets, actionNames: subagentActionNames } = useSubagentActions();

  return (
    <div className="agent-detail-reasoning-actions">
      <div className="agent-detail-reasoning-actions__header">
        <span
          className="agent-detail-reasoning-actions__label"
          data-mv-id={headingNodeId('reasoning-actions')}
        >
          ACTIONS AVAILABLE FOR REASONING
        </span>
      </div>
      <div className="agent-detail-actions-pills">
        {actionRefs.map((rawName) => {
          const refPath = rawName.startsWith('@') ? rawName : `@actions.${rawName}`;
          const parsed = parseNamespacedRef(refPath);
          // Resolve through `reasoning.actions:` aliasing: an entry like
          // `myAlias: @actions.foo` lives in actionTargets as
          // `myAlias -> "@actions.foo"`, so the clickable target is `foo`,
          // not `myAlias`. Without this resolution any aliased pill would
          // fail the subagent-actions check and render as static.
          let resolvedRoot = parsed?.root;
          if (parsed) {
            const targetStr = actionTargets[parsed.root];
            const aliasMatch = targetStr?.match(ACTION_ALIAS_RE);
            if (aliasMatch) resolvedRoot = aliasMatch[1].split('.')[0];
          }
          const isClickable = !!resolvedRoot && subagentActionNames.has(resolvedRoot);
          const isSelected = isClickable && resolvedRoot === selectedAction;
          const pillClass = isClickable
            ? `agent-detail-actions-pill${isSelected ? ' agent-detail-actions-pill--selected' : ''}`
            : 'agent-detail-actions-pill agent-detail-actions-pill--static';

          return (
            <PillWrapper
              key={rawName}
              isClickable={isClickable}
              pillClass={pillClass}
              isSelected={isSelected}
              actionName={resolvedRoot}
              mvId={reasoningActionNodeId(rawName)}
              onSelect={onSelect}
              onClear={onClear}
            >
              <ActionPillContent
                path={refPath}
                variableTypes={variableTypes}
                actionTargets={actionTargets}
                labelByName={labelByName}
              />
            </PillWrapper>
          );
        })}
      </div>
    </div>
  );
}

function PillWrapper({
  isClickable,
  pillClass,
  isSelected,
  actionName,
  mvId,
  onSelect,
  onClear,
  children,
}: {
  isClickable: boolean;
  pillClass: string;
  isSelected: boolean;
  actionName?: string;
  mvId: string;
  onSelect: (name: string) => void;
  onClear: () => void;
  children: React.ReactNode;
}) {
  if (!isClickable) {
    return (
      <span className={pillClass} data-mv-id={mvId}>
        {children}
      </span>
    );
  }
  return (
    <button
      type="button"
      className={pillClass}
      data-mv-id={mvId}
      onClick={actionName ? () => onSelect(actionName) : undefined}
      aria-pressed={isSelected}
    >
      {children}
      {isSelected && actionName && (
        <button
          type="button"
          className="agent-detail-actions-pill__clear"
          aria-label={t('selection.clear')}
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
}

function ActionPillContent({
  path,
  variableTypes,
  actionTargets,
  labelByName,
}: {
  path: string;
  variableTypes: Record<string, string>;
  actionTargets: Record<string, string>;
  labelByName: Map<string, string>;
}) {
  const parsed = parseNamespacedRef(path);
  if (!parsed) {
    return <span className="agent-detail-actions-pill__label">{humanize(path)}</span>;
  }

  const isActionNs = parsed.namespace === 'actions' || parsed.namespace === 'action';
  const isVarNs = parsed.namespace === 'variables' || parsed.namespace === 'system_variables';

  let resolvedRef = parsed;
  if (isActionNs) {
    const targetStr = actionTargets[parsed.root];
    const aliasMatch = targetStr?.match(ACTION_ALIAS_RE);
    if (aliasMatch) {
      const aliasPath = aliasMatch[1];
      const aliasRoot = aliasPath.split('.')[0];
      resolvedRef = { namespace: parsed.namespace, root: aliasRoot, path: aliasPath };
    }
  }

  const label = isActionNs
    ? labelByName.get(resolvedRef.root) ?? humanize(resolvedRef.path)
    : humanize(parsed.path);

  if (isActionNs) {
    const deco = actionTargetDecoration(actionTargets[resolvedRef.root]);
    const Icon = iconForActionKind(deco.kind);
    return (
      <>
        <span
          className={`agent-detail-actions-pill__icon agent-detail-actions-pill__icon--${deco.kind} agent-detail-actions-pill__icon--svg`}
          aria-hidden
        >
          <Icon size={18} />
        </span>
        <span className="agent-detail-actions-pill__label">{label}</span>
      </>
    );
  }

  if (isVarNs) {
    const deco = parsed.namespace === 'system_variables'
      ? { glyph: '🌐', kind: 'system' }
      : variableTypeDecoration(variableTypes[parsed.root]);
    const Icon = iconForVariableKind(deco.kind);
    return (
      <>
        <span
          className={`agent-detail-actions-pill__icon agent-detail-actions-pill__icon--var var-${deco.kind} agent-detail-actions-pill__icon--svg`}
          aria-hidden
        >
          <Icon size={18} />
        </span>
        <span className="agent-detail-actions-pill__label">{label}</span>
      </>
    );
  }

  return (
    <>
      <span
        className="agent-detail-actions-pill__icon agent-detail-actions-pill__icon--standard-invocable"
        aria-hidden
      >
        ⚡
      </span>
      <span className="agent-detail-actions-pill__label">{label}</span>
    </>
  );
}
