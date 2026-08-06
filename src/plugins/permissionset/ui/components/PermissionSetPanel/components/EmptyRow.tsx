/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { VSCODE_TOKENS as V } from '../vscode-tokens';

export function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return (
    <tr>
      <td
        colSpan={colSpan}
        style={{
          padding: V.spacingLg,
          textAlign: 'center',
          color: V.textMuted,
          fontStyle: 'italic',
          fontSize: V.fontSizeSm,
        }}
      >
        {text}
      </td>
    </tr>
  );
}
