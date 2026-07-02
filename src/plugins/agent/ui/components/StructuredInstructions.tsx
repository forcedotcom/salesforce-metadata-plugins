/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useCallback, useMemo, useState } from 'react';
import type { ActionDetail } from '../../extract/ast-to-graph.js';
import type { ReasoningBlock } from '../../extract/reasoningParser.js';
import type { InlineCtx } from './types';
import { IfCard } from './reasoning/IfCard';
import { NonIfBlock } from './reasoning/NonIfBlock';
import { useSubagentActions } from './subagentActionsContext';
import { OpenCardsContext, type OpenCardsContextValue } from './reasoning/openCardsContext';

/**
 * Render parsed reasoning. Top-level `If` blocks become collapsible
 * cards (one per branch); non-If blocks (headers, bullets, declarations,
 * prose) render inline as preamble above the If cards.
 */
export function StructuredInstructions({
  blocks,
  actionNames,
  labelByName,
  onSelectAction,
  variableTypes,
  actions,
  reasoningActions,
}: {
  blocks: ReasoningBlock[];
  actionNames: Set<string>;
  labelByName: Map<string, string>;
  onSelectAction: (name: string) => void;
  variableTypes: Record<string, string>;
  actions: ActionDetail[];
  /**
   * Optional `reasoning.actions:` entries. Inline `@actions.X` references in
   * the instructions may resolve to entries that exist only here (not in the
   * subagent's top-level `actions:`); seeding their targets ensures the right
   * icon decoration regardless. Top-level entries still win on conflict and
   * still control click semantics via [[actionNames]].
   */
  reasoningActions?: ActionDetail[];
}) {
  // actionTargets comes from panel-level context — same map every render.
  const { actionTargets } = useSubagentActions();
  const inlineCtx: InlineCtx = useMemo(
    () => ({
      actionNames,
      labelByName,
      onSelectAction,
      variableTypes,
      actionTargets,
    }),
    [actionNames, labelByName, onSelectAction, variableTypes, actionTargets]
  );

  // Single open-card Set replaces per-card `useState`. Each IfCard / NestedIf /
  // RunCard reads its open bit via [[useOpenCard]] keyed by its `useId()`.
  // Centralizing here also keeps future "collapse all" trivial.
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set());
  const openCards = useMemo<OpenCardsContextValue>(
    () => ({
      isOpen: (id: string) => openIds.has(id),
      toggle: (id: string) =>
        setOpenIds((prev) => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        }),
    }),
    [openIds]
  );
  // useCallback to keep the renderNonIf reference stable across renders so
  // React.memo'd IfCard children don't bust their memoization on every parent
  // re-render triggered by openIds churn.
  const renderNonIf = useCallback(
    (block: ReasoningBlock, ctx: InlineCtx) => <NonIfBlock block={block} ctx={ctx} />,
    []
  );

  return (
    <OpenCardsContext.Provider value={openCards}>
      <div className="agent-detail-flow">
        {blocks.map((b, i) => {
          if (b.kind === 'if') {
            return (
              <IfCard
                key={i}
                block={b}
                ctx={inlineCtx}
                renderNonIf={renderNonIf}
              />
            );
          }
          return <NonIfBlock key={i} block={b} ctx={inlineCtx} />;
        })}
      </div>
    </OpenCardsContext.Provider>
  );
}
