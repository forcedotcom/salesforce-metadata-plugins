/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { memo } from 'react';
import { VSCODE_TOKENS as V } from '../vscode-tokens';
import { FONT, NESTED_ROW_PAD } from '../constants';
import { srOnly } from '../styles';
import { Highlight } from './Highlight';

/**
 * One nested row for a record type or a tab — things that carry a *visibility*
 * state rather than CRUD. Visibility only means something at this level (never
 * at the object row), so instead of a phantom grid column it rides as a neutral
 * status pill *right beside the name* — pinning it to the far right made it read
 * as a table column, so it sits next to its record-type / tab value to read as a
 * property of that value. `label` reads the status word ("Visible" /
 * a tab-visibility value like "DefaultOn"). "On" states (Visible / DefaultOn)
 * read green like the CRUD/FLS grants; "off" states (Hidden / None / DefaultOff)
 * carry no pill at all — Setup never shows a "Hidden" badge, so the absence is
 * the signal.
 *
 * Memoized so unrelated parent re-renders skip reconciling each visibility row.
 */
function NestedVisibilityRowImpl({
  mvId,
  name,
  mono = false,
  label,
  divider = true,
  term = '',
}: {
  /**
   * vibe-edit selectable-node id (data-mv-id) for this row. Shared component
   * (renders BOTH tabSetting and recordTypeVisibility rows), so the caller
   * passes the already-computed id rather than the row computing its own.
   */
  mvId?: string;
  name: string;
  mono?: boolean;
  label: string;
  divider?: boolean;
  term?: string;
}) {
  const v = label.toLowerCase();
  const on = v.includes('visible') || v === 'defaulton';
  const off = v.includes('hidden') || v === 'none' || v === 'defaultoff';
  return (
    <div
      data-mv-id={mvId}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: V.spacingSm,
        borderTop: divider ? `1px solid ${V.separator}` : 'none',
        padding: '7px 16px 7px 0',
        paddingLeft: NESTED_ROW_PAD,
      }}
    >
      <span
        style={{
          minWidth: 0,
          // L2 sits one step down in the type scale from L1 (fontSizeSm) so the
          // visual hierarchy reads at a glance — the L2 rows are subordinate
          // detail under an expanded L1 object row.
          fontSize: V.fontSizeXs,
          color: V.textPrimary,
          fontFamily: mono ? V.fontFamilyMono : FONT,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        <Highlight text={name} term={term} />
      </span>
      {off ? (
        // Off states carry no visible pill (Setup convention) but AT still
        // needs the state — mirror the sighted user's read via an sr-only span.
        <span style={srOnly}>{label}</span>
      ) : (
        <span
          style={{
            flexShrink: 0,
            display: 'inline-flex',
            alignItems: 'center',
            fontSize: V.fontSizeXs,
            color: on ? V.statusPositive : V.textSecondary,
            backgroundColor: on
              ? `color-mix(in srgb, ${V.statusPositive} 10%, transparent)`
              : V.bgElevated,
            border: `1px solid ${on ? V.statusPositive : V.borderDefault}`,
            borderRadius: V.radiusFull,
            padding: '2px 10px',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </span>
      )}
    </div>
  );
}

export const NestedVisibilityRow = memo(NestedVisibilityRowImpl);
