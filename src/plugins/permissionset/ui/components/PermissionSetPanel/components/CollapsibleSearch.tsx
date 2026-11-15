/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { useId, useRef, useState } from 'react';
import { Search } from './icons';
import { VSCODE_TOKENS as V } from '../vscode-tokens';
import { FONT } from '../constants';
import { srOnly } from '../styles';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';
import { t } from '../../../i18n';

/**
 * Panel-wide search box. Was formerly a click-to-expand pill; the collapsed
 * branch was retired (it created an ARIA-role-on-div trap when the input
 * beneath it stayed reachable via `htmlFor`) so this component now renders a
 * plain expanded input. Kept as a separate component so the panel toolbar
 * still composes its search from a single import.
 */
export function CollapsibleSearch({
  value,
  onChange,
  placeholder = 'Search by keyword or permission…',
  expandedWidth = 420,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  expandedWidth?: number;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: V.spacingSm,
        width: expandedWidth,
        maxWidth: '100%',
        height: 34,
        padding: '0 10px',
        backgroundColor: V.bgInput,
        border: `1px solid ${V.borderDefault}`,
        borderRadius: V.radiusMd,
        color: V.textMuted,
        cursor: 'text',
        overflow: 'hidden',
        // Focus-visible ring replaces the `outline: none` on the input below —
        // the input's own outline is suppressed because it renders square
        // corners past this container's rounded border; the ring is redrawn
        // here on the whole pill instead so keyboard focus stays visible.
        boxShadow: focused
          ? `0 0 0 2px color-mix(in srgb, ${V.focusBorder} 60%, transparent)`
          : 'none',
        transition: reducedMotion ? 'none' : 'box-shadow 120ms ease',
      }}
    >
      <label htmlFor={inputId} style={srOnly}>
        {placeholder}
      </label>
      <Search size={15} color={V.textMuted} style={{ flexShrink: 0 }} aria-hidden="true" />
      <input
        id={inputId}
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onChange('');
        }}
        placeholder={placeholder}
        style={{
          flex: 1,
          minWidth: 0,
          height: '100%',
          background: 'none',
          border: 'none',
          color: V.textPrimary,
          fontSize: V.fontSizeSm,
          fontFamily: FONT,
          outline: 'none',
        }}
      />
      {value && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onChange('')}
          aria-label={t('search.clear')}
          style={{
            flexShrink: 0,
            background: 'none',
            border: 'none',
            color: V.textMuted,
            cursor: 'pointer',
            fontSize: V.fontSizeMd,
            lineHeight: 1,
            padding: 0,
            // Focus ring for the clear button — the container's ring only lights
            // up while the input is focused, so tabbing to this button needs
            // its own visible indicator.
            borderRadius: V.radiusSm,
            outline: 'none',
          }}
          onFocus={(e) => {
            e.currentTarget.style.boxShadow = `0 0 0 2px color-mix(in srgb, ${V.focusBorder} 60%, transparent)`;
          }}
          onBlur={(e) => {
            e.currentTarget.style.boxShadow = 'none';
          }}
        >
          <span aria-hidden="true">✕</span>
        </button>
      )}
    </div>
  );
}
