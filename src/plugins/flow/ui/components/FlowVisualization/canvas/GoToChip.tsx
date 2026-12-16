/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Inline "Go To" jump reference: the small `→ Target` chip Flow Builder's
 * Auto-Layout Canvas renders in place of a connector line when a source
 * element's outcome is authored as `<isGoTo>true</isGoTo>`. The chip sits at
 * the source's exit slot (just below the card) and reads as "this branch
 * jumps to Target elsewhere" — no line is drawn to the target, so the target
 * stays in its own structural column.
 *
 * Clicking the chip selects the target element in the sidebar.
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';

export function GoToChip({
  x,
  y,
  targetLabel,
  onSelect,
  variant = 'below',
  fault = false,
}: {
  x: number;
  y: number;
  targetLabel: string;
  onSelect?: () => void;
  /**
   * `below` (default) — chip sits below the source, centered on `x`.
   * `right` — chip sits to the right of the source, its LEFT edge anchored at
   * `x` and vertically centered on `y`. Used for fault-GoTo references so the
   * chip lives in the fault lane instead of stacking below the card.
   */
  variant?: 'below' | 'right';
  /** Fault-styled accent (red border + text) — for fault-GoTo edges. */
  fault?: boolean;
}) {
  const transform = variant === 'right' ? 'translate(0, -50%)' : 'translate(-50%, 0)';
  const border = fault ? T.statusNegative : T.borderDefault;
  const color = fault ? T.statusNegative : T.textSecondary;
  return (
    <div
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      // When the chip is clickable, opt out of the CanvasViewport pan. Otherwise
      // the pointerdown starts a pan and captures the pointer, so the following
      // click is delivered to the viewport, not the chip, and onSelect never
      // fires (a pointer-capture behaviour in Chromium/Electron). A non-interactive
      // chip stays pannable (it's just a label).
      {...(onSelect ? { 'data-no-pan': '' } : {})}
      onClick={onSelect}
      onKeyDown={
        onSelect
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelect();
              }
            }
          : undefined
      }
      style={{
        position: 'absolute',
        top: y,
        left: x,
        transform,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '2px 8px',
        borderRadius: 10,
        border: `1px solid ${border}`,
        background: T.bgSurface,
        color,
        fontFamily: T.fontFamily,
        fontSize: 11,
        fontWeight: fault ? 700 : 600,
        whiteSpace: 'nowrap',
        lineHeight: 1.4,
        cursor: onSelect ? 'pointer' : 'default',
        userSelect: 'none',
      }}
    >
      <span aria-hidden="true">→</span>
      {targetLabel}
    </div>
  );
}
