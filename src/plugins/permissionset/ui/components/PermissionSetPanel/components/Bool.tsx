/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { t } from '../../../i18n';
import { memo } from 'react';
import { Check } from './icons';
import { VSCODE_TOKENS as V } from '../vscode-tokens';
import { srOnly } from '../styles';

/**
 * Granted → green check; not-granted → a muted dash, mirroring how Salesforce
 * Setup renders permissions (checked vs. an empty/unchecked box — never a red
 * "denied" marker). The dash keeps a mostly-ungranted grid calm so the granted
 * checks stand out.
 *
 * Accessibility: the icon itself is `aria-hidden` — its meaning is announced via
 * a visually-hidden text label on a sibling `<span>`. When rendered inside a
 * `<table>` with `<th scope="col">` (Object Permissions table), the header
 * carries the column name and this span just says "Granted" / "Not granted",
 * avoiding the redundant announcement (e.g. Setup convention is "Read: Granted"
 * only when the row header repeats the noun). For flex-div layouts where header
 * context can't carry (nested FLS rows), callers pass `columnLabel` to prefix
 * the state.
 *
 * Memoized because tick cells render once per (object row × 8 columns) plus
 * once per (nested field row × 2 columns) — often thousands per permission set.
 * Every parent re-render (scroll, search keystroke, expand toggle) would
 * otherwise reconcile all of them for no reason.
 */
function BoolImpl({ value, columnLabel }: { value: boolean; columnLabel?: string }) {
  const state = value ? t('state.granted') : t('state.notGranted');
  return (
    <span
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: value ? V.statusPositive : V.textMuted,
      }}
    >
      {value ? (
        <Check size={15} strokeWidth={3} aria-hidden="true" />
      ) : (
        <span aria-hidden="true" style={{ fontSize: V.fontSizeMd, lineHeight: 1 }}>
          –
        </span>
      )}
      <span style={srOnly}>{columnLabel ? `${columnLabel}: ${state}` : state}</span>
    </span>
  );
}

export const Bool = memo(BoolImpl);
