/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useEffect, useId, useRef, useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { MetaGraphNode } from '../../../../extract/ast-to-graph.js';

/**
 * Astro-mascot glyph rendered in `currentColor` (no background), so a
 * parent avatar can control its tint via `color:`. Used inside the Agent
 * meta node's purple avatar tile on L1, and referenced in the L1 legend
 * so the legend entry matches the node exactly.
 */
export const AgentAvatarGlyph = ({ size = 32 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M19.3773 16.983H19.3896C18.8851 17.0261 18.436 17.1124 18.0485 17.2356C18.0485 17.2356 17.4825 17.4142 16.6151 17.5374C16.4121 17.5682 16.1537 17.5682 16.0122 17.5682H15.9076C15.7661 17.5682 15.5016 17.5559 15.3047 17.5251C14.4373 17.3834 13.8775 17.1863 13.8775 17.1863C13.4899 17.0631 13.0408 16.9707 12.5363 16.9152C9.77414 16.6319 8.58067 17.6853 8.513 17.8824C8.44533 18.0795 8.74677 20.6422 8.96824 21.0488C9.18356 21.4492 9.51576 21.6833 9.8172 21.8127C10.1248 21.942 12.6532 22.1946 13.496 22.0776C14.3389 21.9605 14.468 21.6771 14.6957 21.2459C14.8556 20.9379 15.2678 19.5457 15.4954 18.7264C15.5508 18.5662 15.5569 18.2459 15.9445 18.2212C16.3321 18.252 16.3382 18.5785 16.3874 18.7387C16.6089 19.558 16.9965 20.9626 17.1503 21.2706C17.3656 21.708 17.4948 21.9913 18.3376 22.1269C19.1743 22.2562 21.7089 22.0529 22.0164 21.9297C22.324 21.8065 22.6562 21.5786 22.8777 21.1782C23.0992 20.7777 23.4437 18.2212 23.3822 18.0241C23.3207 17.8208 22.1456 16.7489 19.3773 16.983Z"
      fill="currentColor"
    />
    <path
      d="M28.0084 8.93145H28.0146C27.2456 7.95196 26.3351 7.08336 25.3262 6.33796C26.372 6.15315 27.1656 5.24142 27.1656 4.14489C27.1656 2.91282 26.169 1.90869 24.9325 1.90869C23.6959 1.90869 22.6993 2.90666 22.6993 4.14489C22.6993 4.3913 22.7485 4.62539 22.8224 4.84716C21.2352 4.0956 19.5003 3.60278 17.6855 3.41181C14.6465 3.09147 11.712 3.63358 9.18356 4.82868C9.25123 4.61307 9.30044 4.38514 9.30044 4.14489C9.30044 2.91282 8.30383 1.90869 7.0673 1.90869C5.83076 1.90869 4.83415 2.90666 4.83415 4.14489C4.83415 5.24142 5.6216 6.14699 6.65512 6.33796C3.78833 8.45711 1.78896 11.5434 1.33371 15.1226C0.909231 18.4307 1.85047 21.7449 3.99134 24.4555C6.41519 27.5233 10.1802 29.5377 14.3143 29.9751C14.8925 30.0367 15.4647 30.0675 16.0306 30.0675C23.4068 30.0675 29.7925 25.053 30.666 18.2643C31.0905 14.9562 30.1493 11.642 28.0084 8.93145ZM16.0122 26.2481H16.006C10.457 26.2419 5.9415 22.5334 5.9415 17.9748C5.9415 16.601 6.35983 15.2827 7.11651 14.1123C7.18418 14.5312 7.30722 14.8946 7.44256 15.1657C7.62712 15.5353 7.99624 15.7509 8.38381 15.7509C8.5376 15.7509 8.69755 15.7201 8.8452 15.6462C9.36811 15.3936 9.58343 14.7653 9.34351 14.2416C9.21432 13.9644 8.88211 13.0465 9.68801 12.3443C10.4693 13.0527 11.589 13.8843 12.8501 14.2909C15.2001 15.0363 16.978 14.5989 17.0519 14.5805C17.4087 14.4881 17.6855 14.2232 17.7962 13.872C17.907 13.5209 17.827 13.139 17.5871 12.8679C16.3998 11.5003 15.8338 10.5023 15.5877 9.89862C20.3985 10.5516 21.3213 14.3895 21.3582 14.562C21.4628 15.0548 21.8996 15.3936 22.3856 15.3936C22.4594 15.3936 22.5271 15.3875 22.6009 15.369C23.173 15.2519 23.536 14.6913 23.4191 14.1184C23.2714 13.4038 22.8839 12.4367 22.1949 11.4695C24.551 12.9849 26.0767 15.3382 26.0767 17.981C26.0767 22.5396 21.5612 26.2481 16.0122 26.2481Z"
      fill="currentColor"
    />
  </svg>
);

export const MetaInfoNode = React.memo(function MetaInfoNode({ data }: NodeProps<MetaGraphNode>) {
  const hasSystemInstructions =
    typeof data.systemInstructions === 'string' && data.systemInstructions.length > 0;
  const hasMessages =
    (typeof data.welcomeMessage === 'string' && data.welcomeMessage.length > 0) ||
    (typeof data.errorMessage === 'string' && data.errorMessage.length > 0);
  const hasActions = hasSystemInstructions || hasMessages;
  // The popovers carry rich content (preformatted system instructions, full
  // welcome / error messages) and are too large to be tooltips. Track open
  // state so keyboard users can toggle disclosure with Enter / Space.
  const [openPopover, setOpenPopover] = useState<'system' | 'messages' | null>(null);
  const [popoverHidden, setPopoverHidden] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const toggle = (key: 'system' | 'messages') => {
    // Clear any prior Escape-driven hide flag so a fresh button click always
    // reveals the requested popover instead of opening it under a hidden layer.
    setPopoverHidden(false);
    setOpenPopover((curr) => (curr === key ? null : key));
  };
  const systemPopoverId = useId();
  const messagesPopoverId = useId();

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' && hasActions) {
      e.stopPropagation();
      setPopoverHidden(true);
      setOpenPopover(null);
    }
  };

  const onPointerEnter = () => {
    rootRef.current?.closest('.react-flow__node')?.classList.add('is-meta-hover');
  };

  const onPointerLeave = () => {
    rootRef.current?.closest('.react-flow__node')?.classList.remove('is-meta-hover');
    if (popoverHidden) setPopoverHidden(false);
  };

  const onBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    if (!rootRef.current?.contains(e.relatedTarget as Node | null)) {
      setPopoverHidden(false);
    }
  };

  useEffect(() => {
    return () => {
      rootRef.current?.closest('.react-flow__node')?.classList.remove('is-meta-hover');
    };
  }, []);

  const ariaLabel = data.description
    ? `${data.label} — agent. ${data.description}`
    : `${data.label} — agent.`;
  return (
    <div
      ref={rootRef}
      className="agent-node-meta"
      role="group"
      aria-label={ariaLabel}
      tabIndex={0}
      data-hide-popover={popoverHidden ? 'true' : undefined}
      onKeyDown={onKeyDown}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onBlur={onBlur}
    >
      <div className="agent-node-meta__row">
        <span className="agent-node-meta__avatar" aria-hidden>
          <AgentAvatarGlyph />
        </span>
        <div className="agent-node-meta__heading">
          <div className="agent-node-meta__title">{data.label}</div>
          <div className="agent-node-meta__subtitle">Agent</div>
        </div>
      </div>

      {data.description && (
        <div className="agent-node-meta__description">{data.description}</div>
      )}

      {hasActions && (
        <div className="agent-node-meta__actions">
          {hasSystemInstructions && (
            <div
              className={`agent-node-meta__action${openPopover === 'system' ? ' agent-node-meta__action--open' : ''}`}
            >
              <button
                type="button"
                className="agent-node-meta__action-label"
                aria-expanded={openPopover === 'system'}
                aria-controls={systemPopoverId}
                onClick={() => toggle('system')}
              >
                System Instructions
              </button>
              <div id={systemPopoverId} className="agent-node-meta__popover">
                <div className="agent-node-meta__popover-title">System Instructions</div>
                <pre className="agent-node-meta__popover-body">{data.systemInstructions}</pre>
              </div>
            </div>
          )}
          {hasMessages && (
            <div
              className={`agent-node-meta__action${openPopover === 'messages' ? ' agent-node-meta__action--open' : ''}`}
            >
              <button
                type="button"
                className="agent-node-meta__action-label"
                aria-expanded={openPopover === 'messages'}
                aria-controls={messagesPopoverId}
                onClick={() => toggle('messages')}
              >
                Messages
              </button>
              <div id={messagesPopoverId} className="agent-node-meta__popover">
                <div className="agent-node-meta__popover-title">Messages</div>
                {data.welcomeMessage && (
                  <div className="agent-node-meta__popover-section">
                    <div className="agent-node-meta__popover-label">Welcome Message</div>
                    <div className="agent-node-meta__popover-text">{data.welcomeMessage}</div>
                  </div>
                )}
                {data.errorMessage && (
                  <div className="agent-node-meta__popover-section">
                    <div className="agent-node-meta__popover-label">Error Message</div>
                    <div className="agent-node-meta__popover-text">{data.errorMessage}</div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <Handle type="source" position={Position.Bottom} id="bottom" />
    </div>
  );
});
