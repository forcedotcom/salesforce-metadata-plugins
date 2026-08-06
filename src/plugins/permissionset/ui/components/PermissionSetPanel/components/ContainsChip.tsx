/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { useState } from 'react';
import { VSCODE_TOKENS as V } from '../vscode-tokens';
import { FONT } from '../constants';

/**
 * A clickable "Contains" summary chip that jumps to (and expands) its section.
 * Shows the section's count + name; hover/focus states signal it's actionable.
 */
export function ContainsChip({
  count,
  label,
  onClick,
}: {
  count: number;
  label: string;
  onClick: () => void;
}) {
  const [hover, setHover] = useState(false);
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      title={`Go to ${label}`}
      // Default accessible name would just concatenate "<count> <label>" (e.g.
      // "3 Object Settings") which reads as a count, not an action. Explicit
      // label makes the destination + magnitude clear to screen readers.
      aria-label={`Go to ${label}, ${count} ${count === 1 ? 'item' : 'items'}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        backgroundColor: hover ? V.bgSurfaceHover : V.bgElevated,
        border: `1px solid ${hover ? V.borderStrong : V.borderDefault}`,
        borderRadius: V.radiusMd,
        padding: '5px 12px',
        fontSize: V.fontSizeSm,
        color: V.textSecondary,
        cursor: 'pointer',
        fontFamily: FONT,
      }}
    >
      <strong style={{ color: V.textPrimary, fontFamily: V.fontFamilyMono }}>{count}</strong>
      {label}
    </button>
  );
}
