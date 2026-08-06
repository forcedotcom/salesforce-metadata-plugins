/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { VSCODE_TOKENS as V } from '../vscode-tokens';

/**
 * Section count chip. Reuses the exact pill treatment of the variable chip
 * (VariableValueChip in DrilldownCanvas) so counts read in the same visual
 * language as variable references across the app: a translucent purple fill,
 * a hairline border, and the panel font at 11/500. A count has no data-type
 * avatar, so the numeral is the whole content.
 */
export function CountBadge({ count }: { count: number }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        minWidth: 22,
        padding: '4px 8px',
        borderRadius: V.radiusFull,
        // Translucent purple fill + hairline border, both derived from tokens so
        // the badge tracks the active theme rather than dark-only literals.
        backgroundColor: `color-mix(in srgb, ${V.accentData} 12%, transparent)`,
        border: `1px solid ${V.borderDefault}`,
        fontFamily: V.fontFamily,
        fontSize: 11,
        fontWeight: 500,
        color: V.textPrimary,
        lineHeight: 1.2,
        whiteSpace: 'nowrap',
      }}
    >
      {count}
    </span>
  );
}
