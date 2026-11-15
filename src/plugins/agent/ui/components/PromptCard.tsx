/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useMemo, useState } from 'react';
import type { ActionDetail } from '../../extract/ast-to-graph.js';
import { hasStructure, parseInline, parseReasoning } from '../../extract/reasoningParser.js';
import { InfoBadge, cardTooltip } from './InfoBadge';
import { InlineNodes } from './reasoning/InlineNodes';
import { StructuredInstructions } from './StructuredInstructions';
import { useSubagentActions } from './subagentActionsContext';
import { ChevronIcon } from './icons';
import { reasoningNodeId, headingNodeId } from '../../agentSelectionGraph.js';
import { t } from '../i18n';

const CARD_TITLE_KEYS = {
  'BEFORE REASONING': 'card.beforeReasoning',
  'AFTER REASONING': 'card.afterReasoning',
} as const;
const cardTitle = (label: string): string =>
  Object.prototype.hasOwnProperty.call(CARD_TITLE_KEYS, label)
    ? t(CARD_TITLE_KEYS[label as keyof typeof CARD_TITLE_KEYS])
    : label;

/**
 * Collapsible card rendering a `|`-block template (`before_reasoning` /
 * `after_reasoning`). The body uses the same structural parser as the
 * REASONING card so chips, If branches, Run blocks, Set / Transition rows,
 * `{! ... }` stripping, and `@actions` / `@variables` / `@system_variables`
 * / `@subagent` icons all apply consistently. Falls back to inline-token
 * rendering when the source has no detectable structure, and finally to
 * preformatted prose when there are no inline anchors either.
 */
export function PromptCard({
  label,
  slot,
  text,
  actions,
  onSelectAction,
  variableTypes,
}: {
  label: string;
  slot: 'before' | 'after';
  text: string;
  actions: ActionDetail[];
  onSelectAction: (name: string) => void;
  variableTypes: Record<string, string>;
}) {
  const [open, setOpen] = useState(false);
  const blocks = useMemo(() => (open ? parseReasoning(text) : []), [open, text]);
  const { actionNames, labelByName, actionTargets } = useSubagentActions();
  const structured = hasStructure(blocks);
  const inlineTokens = useMemo(() => (open ? parseInline(text) : []), [open, text]);
  const mvId = reasoningNodeId(slot);
  // The heading text itself is separately selectable from the card body.
  const headingId = headingNodeId(slot === 'before' ? 'before-reasoning' : 'after-reasoning');
  return (
    <div
      className={`agent-detail-card agent-detail-card--prompt${open ? ' agent-detail-card--open' : ''}`}
      data-mv-id={mvId}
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
        {/* role+aria-level instead of <h3>: nesting block headings inside
            a <button> is invalid HTML. ARIA roles give SR heading-jump (H)
            something to land on for each card section. */}
        <span
          className="agent-detail-card__badge-text"
          role="heading"
          aria-level={2}
          data-mv-id={headingId}
        >
          {cardTitle(label)}
        </span>
        {cardTooltip(label) && <InfoBadge tooltip={cardTooltip(label)!} />}
      </button>
      {open && (
        <div className="agent-detail-card__collapsible-body">
          {structured ? (
            <StructuredInstructions
              blocks={blocks}
              actionNames={actionNames}
              labelByName={labelByName}
              onSelectAction={onSelectAction}
              variableTypes={variableTypes}
              actions={actions}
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
          )}
        </div>
      )}
    </div>
  );
}
