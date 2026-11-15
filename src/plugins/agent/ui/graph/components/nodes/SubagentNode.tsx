/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useContext, useId, useRef, useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { SubagentGraphNode } from '../../../../extract/ast-to-graph.js';
import { SubagentActivationContext } from '../../subagentActivationContext';
import { subagentTitleNodeId } from '../../../../agentSelectionGraph.js';
import { t } from '../../../i18n';

/**
 * Subagent overview node. Clicking it opens the detail overlay; for keyboard
 * users we listen for Enter/Space and call the activation callback supplied
 * via context — React Flow's own `onNodeClick` only fires on pointer events.
 *
 * The description popover is hover/focus-revealed (CSS) plus Escape-dismissible
 * to satisfy WCAG 1.4.13 Content on Hover or Focus. Pressing Escape while the
 * node has focus stamps a `data-hide-popover` flag that the CSS uses to
 * suppress the popover until pointer leaves and re-enters (or focus changes).
 */
export const SubagentNode = React.memo(function SubagentNode({ id, data, selected }: NodeProps<SubagentGraphNode>) {
  const actionsCount = data.actionsCount ?? 0;
  const activate = useContext(SubagentActivationContext);
  const descriptionId = useId();
  const [popoverHidden, setPopoverHidden] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setPopoverHidden(true);
      activate?.(data);
      return;
    }
    if (e.key === 'Escape' && data.description) {
      e.stopPropagation();
      setPopoverHidden(true);
    }
  };
  const onClick = () => {
    if (data.description) setPopoverHidden(true);
  };
  // Clear the dismiss flag only on a fresh pointer entry. Clearing on leave
  // would reset state mid-transition when the user clicks into the L2 detail
  // overlay — focus restoration after L2 close would then re-show the popover
  // via :focus-visible. Waiting for re-entry keeps it dismissed until the user
  // genuinely hovers again.
  const onPointerEnter = () => {
    if (popoverHidden) setPopoverHidden(false);
  };
  // Intentionally no blur reset: when the user clicks the node to open the L2
  // detail overlay, focus moves to the overlay back button. A blur-reset here
  // would clear popoverHidden, so when focus is restored to the node on close,
  // :focus-visible would re-show the description. The pointerEnter handler is
  // the single point that clears the dismiss flag.

  // Inline (mid-sentence / subtitle) form, kept separate from the capitalized
  // heading form because casing rules differ by language (German nouns stay capitalized).
  const kindLabel = data.sourceKeyword === 'topic' ? t('kind.topicInline') : t('kind.subagentInline');
  const kindLower = kindLabel;
  const ariaLabel =
    actionsCount === 0
      ? t('aria.nodeOpen', { label: data.label, kind: kindLower })
      : t(actionsCount === 1 ? 'aria.nodeOpenOne' : 'aria.nodeOpenMany', {
          label: data.label,
          kind: kindLower,
          count: actionsCount,
        });

  return (
    <div
      ref={rootRef}
      className="agent-node-subagent"
      data-mv-id={id}
      role="button"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-describedby={data.description && !popoverHidden ? descriptionId : undefined}
      data-hide-popover={popoverHidden ? 'true' : undefined}
      onKeyDown={onKeyDown}
      onClick={onClick}
      onPointerEnter={onPointerEnter}
    >
      <Handle type="target" position={Position.Top} id="top" />

      <div className="agent-node-subagent__row">
        <span className="agent-node-subagent__icon" aria-hidden>
          #
        </span>
        <div className="agent-node-subagent__heading">
          <div className="agent-node-subagent__title" data-mv-id={subagentTitleNodeId(id)}>
            {data.label}
          </div>
          <div className="agent-node-subagent__subtitle">{kindLabel}</div>
        </div>
      </div>

      {actionsCount > 0 && (
        <div className="agent-node-subagent__action-pill">
          {actionsCount} {actionsCount === 1 ? t('count.action') : t('count.actions')}
        </div>
      )}

      {data.description && (
        <div
          id={descriptionId}
          className="agent-node-popover"
          role="region"
          aria-label={`${data.label} description`}
        >
          {data.description}
        </div>
      )}
    </div>
  );
});
