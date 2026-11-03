/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useRef, useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { StartAgentGraphNode } from '../../../../extract/ast-to-graph.js';
import { startAgentTitleNodeId } from '../../../../agentSelectionGraph.js';
import { t } from '../../../i18n';

/**
 * Start-agent overview node. The description popover is hover/focus-revealed
 * (CSS) plus Escape-dismissible to satisfy WCAG 1.4.13 Content on Hover or
 * Focus. See [SubagentNode.tsx](../SubagentNode.tsx) for the same pattern.
 */
export const StartAgentNode = React.memo(function StartAgentNode({ id, data }: NodeProps<StartAgentGraphNode>) {
  const [popoverHidden, setPopoverHidden] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const ariaLabel = data.description
    ? `${data.label} — start agent. ${data.description}`
    : `${data.label} — start agent.`;
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' && data.description) {
      e.stopPropagation();
      setPopoverHidden(true);
    }
  };
  // Clear on re-entry, not on leave: clearing on leave would reset the flag
  // when the pointer moves into the L2 detail overlay, and focus restoration
  // on overlay close would then re-show the popover via :focus-visible. See
  // [SubagentNode.tsx](../SubagentNode.tsx) for the same pattern.
  const onPointerEnter = () => {
    if (popoverHidden) setPopoverHidden(false);
  };
  const onClick = () => {
    if (data.description) setPopoverHidden(true);
  };
  return (
    <div
      ref={rootRef}
      className="agent-node-start"
      data-mv-id={id}
      role="group"
      aria-label={ariaLabel}
      tabIndex={data.description ? 0 : undefined}
      data-hide-popover={popoverHidden ? 'true' : undefined}
      onKeyDown={onKeyDown}
      onClick={onClick}
      onPointerEnter={onPointerEnter}
    >
      <Handle type="target" position={Position.Top} id="top" />

      <span className="agent-node-start__icon" aria-hidden>
        #
      </span>
      <div className="agent-node-start__heading">
        <div className="agent-node-start__title" data-mv-id={startAgentTitleNodeId(id)}>
          {data.label}
        </div>
        <div className="agent-node-start__subtitle">{t('meta.startAgent')}</div>
      </div>

      {data.description && (
        <div
          className="agent-node-popover"
          role="region"
          aria-label={`${data.label} description`}
        >
          {data.description}
        </div>
      )}
      <Handle type="source" position={Position.Bottom} id="bottom" />
    </div>
  );
});
