/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { VSCODE_TOKENS as V } from '../vscode-tokens';
import { srOnly } from '../styles';

/**
 * A right-aligned visibility badge for the flat "Other Tabs" / "Other Record
 * Types" tables. "On" states (Visible / DefaultOn) read green like the other
 * grants; "off" states (Hidden / None / DefaultOff) render nothing visually —
 * Setup never shows a "Hidden" badge, so the empty cell is the signal — but a
 * screen-reader-only span still announces the literal state so AT users don't
 * hear silence. Mirrors the semantics of NestedVisibilityRow so both render
 * paths agree.
 */
export function VisibilityCell({ value }: { value: string }) {
  const v = value.toLowerCase();
  const on = v.includes('visible') || v === 'defaulton';
  const off = v.includes('hidden') || v === 'none' || v === 'defaultoff';
  if (off) return <span style={srOnly}>{value}</span>;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '3px 10px',
        borderRadius: V.radiusFull,
        fontSize: V.fontSizeXs,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        color: on ? V.statusPositive : V.textSecondary,
        backgroundColor: on
          ? `color-mix(in srgb, ${V.statusPositive} 10%, transparent)`
          : V.bgElevated,
        border: `1px solid ${on ? V.statusPositive : V.borderDefault}`,
      }}
    >
      {value}
    </span>
  );
}
