/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { t } from '../../../i18n';
import { memo } from 'react';
import { VSCODE_TOKENS as V } from '../vscode-tokens';
import { FONT, NESTED_ROW_PAD, TICK_COL_WIDTHS } from '../constants';
import { Bool } from './Bool';
import { Highlight } from './Highlight';

/**
 * Column labels for the 7 nested-tick slots, in the same order as
 * TICK_COL_WIDTHS. Passed to Bool so each tick names its column to screen
 * readers — the nested rows are flex divs (not real table cells), so
 * `<th scope="col">` context can't carry across.
 */
const tickColLabels = () => [
  t('col.create'),
  t('col.read'),
  t('col.edit'),
  t('col.delete'),
  t('col.viewAll'),
  t('col.modifyAll'),
  t('col.viewAllFields'),
];

/**
 * One nested FIELD row, laid out as flex cells whose widths mirror the object
 * table's tick columns so every tick lands under its heading. `ticks` is a
 * 7-slot array aligned to Create…View All Fields; `null` leaves a cell blank so
 * only the field-relevant grants show (Read/Edit).
 *
 * Memoized so parent re-renders (scroll, unrelated state, other row toggles)
 * skip reconciling every field row. The `ticks` prop is a fresh array on each
 * render, so a custom equality check compares its contents.
 */
function NestedFieldRowImpl({
  mvId,
  name,
  mono = false,
  ticks,
  divider = true,
  term = '',
}: {
  /** vibe-edit selectable-node id (data-mv-id) for this field-permission row. */
  mvId?: string;
  name: string;
  mono?: boolean;
  ticks: (boolean | null)[];
  divider?: boolean;
  term?: string;
}) {
  return (
    <div
      data-mv-id={mvId}
      style={{
        display: 'flex',
        alignItems: 'center',
        borderTop: divider ? `1px solid ${V.separator}` : 'none',
      }}
    >
      <div
        style={{
          flex: 1,
          minWidth: 0,
          padding: '7px 16px 7px 0',
          paddingLeft: NESTED_ROW_PAD,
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
      </div>
      {ticks.map((t, i) => (
        <div
          key={i}
          style={{
            width: TICK_COL_WIDTHS[i],
            flexShrink: 0,
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          {t === null ? null : <Bool value={t} columnLabel={`${tickColLabels()[i]} for ${name}`} />}
        </div>
      ))}
    </div>
  );
}

const ticksEqual = (a: (boolean | null)[], b: (boolean | null)[]) => {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

export const NestedFieldRow = memo(NestedFieldRowImpl, (prev, next) => {
  return (
    prev.mvId === next.mvId &&
    prev.name === next.name &&
    prev.mono === next.mono &&
    prev.divider === next.divider &&
    prev.term === next.term &&
    ticksEqual(prev.ticks, next.ticks)
  );
});
