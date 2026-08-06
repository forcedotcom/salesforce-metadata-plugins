/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { VSCODE_TOKENS as V } from '../vscode-tokens';
import { VisibilityCell } from './VisibilityCell';

/**
 * A single flat row for the standalone "Other Tabs" / "Other Record Types"
 * sections: the name with its visibility chip hugging it just to the right.
 * Mirrors the nested tab/record-type rows under an object (name + inline chip
 * sitting next to it, no column header) so the two render paths read the same —
 * the name span sizes to content (minWidth:0 to allow ellipsis, but no flex
 * grow that would shove the chip to the far edge); delegates the chip's on/off
 * styling to {@link VisibilityCell}. Full-width padding (not the nested indent)
 * since these rows sit at the top level of their own section.
 */
export function InlineVisibilityRow({
  name,
  value,
  divider,
}: {
  name: string;
  value: string;
  divider: boolean;
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: V.spacingSm,
        borderTop: divider ? `1px solid ${V.separator}` : 'none',
        padding: '9px 16px',
      }}
    >
      <span
        style={{
          minWidth: 0,
          fontSize: V.fontSizeSm,
          color: V.textPrimary,
          fontFamily: V.fontFamilyMono,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {name}
      </span>
      <VisibilityCell value={value} />
    </div>
  );
}
