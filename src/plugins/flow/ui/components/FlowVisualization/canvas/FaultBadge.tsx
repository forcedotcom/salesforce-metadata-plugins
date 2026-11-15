/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * The interactive "Fault" badge — Flow Builder's fault-path collapse control.
 * Always visible (expanded and collapsed); the chevron shows the state
 * (down = expanded, right = collapsed). An HTML `<button>` overlay (not SVG) so
 * it can receive clicks — the connector layer is pointer-events:none. Mirrors
 * GroupHeader's styling with the fault-red accent.
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';
import { ChevronDown, ChevronRight } from '../ChromeIcons';
import { t } from '../../../i18n';

export function FaultBadge({
  x,
  y,
  collapsed,
  onToggle,
}: {
  x: number;
  y: number;
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      data-no-pan
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      title={collapsed ? t('fault.expand') : t('fault.collapse')}
      style={{
        position: 'absolute',
        top: y,
        left: x,
        transform: 'translate(-50%, -50%)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '4px 10px',
        borderRadius: T.radiusFull,
        // Match element cards' fill (bgSurface), not the lighter bgElevated, so
        // the badge reads as the same gray as the nodes it sits beside.
        backgroundColor: T.bgSurface,
        border: `1px solid ${T.statusNegative}`,
        // canvas-colored moat so the dashed connector reads as separated.
        boxShadow: `0 0 0 3px ${T.canvasBg}`,
        fontSize: 11.5,
        fontWeight: 700,
        color: T.statusNegative,
        fontFamily: T.fontFamily,
        whiteSpace: 'nowrap',
        cursor: 'pointer',
      }}
    >
      {t('edge.fault')}
      {collapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
    </button>
  );
}
