/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { ArrowUp, ArrowDown } from './icons';
import { VSCODE_TOKENS as V } from '../vscode-tokens';
import { FONT } from '../constants';

/**
 * A clickable table header that sorts its column. Shows an up/down arrow when
 * it's the active sort column. Clicking cycles asc → desc → unsorted (handled
 * by the parent's toggleSort). The button fills the cell so the whole header is
 * the hit target.
 */
export function SortableTh({
  label,
  title,
  active,
  dir,
  onClick,
  style,
  center,
}: {
  label: string;
  title?: string;
  active?: boolean;
  dir?: 'asc' | 'desc';
  onClick: () => void;
  style: React.CSSProperties;
  center?: boolean;
}) {
  return (
    // aria-sort belongs on the columnheader (`<th>`), not the inner button:
    // ARIA 1.2 defines it only for `columnheader`/`rowheader` roles. When it
    // lives on the button, JAWS/NVDA table-navigation shortcuts (Ctrl+Alt+
    // Arrow across the header row) don't hear the sort state — only users who
    // land on the button do.
    <th
      scope="col"
      aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}
      style={{ ...style, padding: 0 }}
      title={title}
    >
      <button
        type="button"
        onClick={onClick}
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: center ? 'center' : 'flex-start',
          gap: 4,
          // Tight horizontal padding on centered tick columns so the label +
          // check sit close together; the Object header keeps its roomier gutter.
          padding: center ? '8px 4px' : '8px 16px',
          whiteSpace: 'nowrap',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          font: 'inherit',
          fontWeight: 700,
          color: active ? V.textBright : V.textSecondary,
          fontFamily: FONT,
        }}
      >
        {label}
        {active &&
          (dir === 'asc' ? (
            <ArrowUp size={12} strokeWidth={2.5} aria-hidden="true" />
          ) : (
            <ArrowDown size={12} strokeWidth={2.5} aria-hidden="true" />
          ))}
      </button>
    </th>
  );
}
