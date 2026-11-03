/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useId, useState } from 'react';
import { InfoIcon } from './icons';
import { t } from '../i18n';

/**
 * Small `(i)` badge anchored to the right of a card header. Hovering shows
 * a tooltip with the supplied description text.
 */
export function InfoBadge({ tooltip }: { tooltip: string }) {
  // A focusable `<button>` so keyboard users can reach the tooltip — hover-only
  // tooltips are inaccessible to keyboard and screen-reader users. The button
  // toggles nothing; the tooltip is shown on hover/focus by the CSS rules.
  // `onClick` swallows clicks (no parent collapsible header should toggle).
  const tooltipId = useId();
  const [tooltipHidden, setTooltipHidden] = useState(false);

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      setTooltipHidden(true);
    }
  };

  const onPointerLeave = () => {
    if (tooltipHidden) setTooltipHidden(false);
  };

  const onBlur = () => {
    setTooltipHidden(false);
  };

  return (
    <button
      type="button"
      className="agent-detail-card__info"
      aria-label={t('info.more')}
      aria-describedby={tooltipId}
      data-hide-tooltip={tooltipHidden ? 'true' : undefined}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={onKeyDown}
      onPointerLeave={onPointerLeave}
      onBlur={onBlur}
    >
      <span className="agent-detail-card__info-glyph" aria-hidden>
        <InfoIcon />
      </span>
      <div id={tooltipId} className="agent-detail-card__info-tooltip nowheel">
        {tooltip}
      </div>
    </button>
  );
}

export const CARD_TOOLTIP_KEYS = {
  ACTIONS: 'tip.actions',
  'BEFORE REASONING': 'tip.beforeReasoning',
  REASONING: 'tip.reasoning',
  'AFTER REASONING': 'tip.afterReasoning',
} as const;

/** Tooltip text for a card label, in the active locale. */
export const cardTooltip = (label: string): string | undefined =>
  Object.prototype.hasOwnProperty.call(CARD_TOOLTIP_KEYS, label)
    ? t(CARD_TOOLTIP_KEYS[label as keyof typeof CARD_TOOLTIP_KEYS])
    : undefined;

export const CARD_TOOLTIPS: Record<string, string> = {
  ACTIONS:
    'Defines the actions the agent can invoke based on the user request and reasoning instructions. Customize action inputs and outputs, filters, and post-run logic.',
  'BEFORE REASONING':
    'Runs before each incoming message before any reasoning instructions or actions are applied.',
  REASONING:
    'Instructions tell your agent what to do and how to reply. Inline actions, such as conditionals or setting variables, run before any LLM reasoning.',
  'AFTER REASONING':
    'Runs after reasoning and actions are completed, before the response is sent to the user.',
};
