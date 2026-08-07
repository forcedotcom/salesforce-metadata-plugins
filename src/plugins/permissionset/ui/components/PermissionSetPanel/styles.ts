/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Shared style objects for the table cells in the permission-set panel. Every
 * sticky-header table and its rows use these — pulled out so a padding or color
 * tweak lives in one place, and no component invents its own drift.
 */

import type React from 'react';
import { VSCODE_TOKENS as V } from './vscode-tokens';

export const thStyle: React.CSSProperties = {
  position: 'sticky',
  top: 0,
  zIndex: 1,
  backgroundColor: V.bgSurface,
  fontSize: V.fontSizeSm,
  fontWeight: 700,
  color: V.textSecondary,
  padding: '8px 16px',
  textAlign: 'left',
  borderBottom: `1px solid ${V.borderDefault}`,
};

// Centered tick-column header. Width comes from the table's colgroup; nowrap so
// multi-word labels ("View All Fields") stay on one line — the surrounding
// container scrolls sideways rather than wrapping them.
export const thCenter: React.CSSProperties = {
  ...thStyle,
  textAlign: 'center',
  whiteSpace: 'nowrap',
  padding: '8px 4px',
};

export const tdName: React.CSSProperties = {
  fontSize: V.fontSizeSm,
  color: V.textPrimary,
  fontFamily: V.fontFamilyMono,
  padding: '9px 16px',
};

export const tdCenter: React.CSSProperties = { padding: '9px 4px', textAlign: 'center' };

/**
 * Visually-hidden but screen-reader-accessible text: off-screen via clipping
 * rather than `display:none`/`visibility:hidden`, which assistive tech also
 * skips. Used to give context a purely-visual icon or chip can't say for
 * itself (e.g. a live "N results" count for search).
 */
export const srOnly: React.CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  border: 0,
};
