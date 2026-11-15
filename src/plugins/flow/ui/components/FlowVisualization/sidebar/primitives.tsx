/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Shared sidebar primitives — the small building blocks that make up both the
 * element-inspector and the flow-level panels. Keeping them in one file lets
 * the specialized panels stay focused on layout, not on chrome.
 *
 * - `Section` — collapsible titled group with a chevron.
 * - `PropRow` — right-aligned monospace label/value pair with a separator.
 * - `PropLine` — inline "Label: value" line for flow-level properties.
 * - `EmptyHint` — italic muted "nothing here" placeholder.
 * - `BackToFlowButton` — the "← Back to flow" affordance shared by the two
 *   selected-entity panels (element and group).
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';
import { ChevronDown, ChevronLeft, ChevronRight } from '../ChromeIcons';
import { t } from '../../../i18n';

export function Section({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div style={{ borderBottom: `1px solid ${T.separator}` }}>
      <button
        type="button"
        onClick={onToggle}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '12px 16px',
          background: 'none',
          border: 'none',
          color: T.textPrimary,
          cursor: 'pointer',
          fontSize: 13,
          fontWeight: 600,
          fontFamily: T.fontFamily,
        }}
      >
        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        {title}
      </button>
      {open ? <div style={{ padding: '0 16px 14px 16px' }}>{children}</div> : null}
    </div>
  );
}

/**
 * Vibe-edit row selection wiring, threaded down from `useVibeEdit` so every
 * inspector row can join the SAME unified selection set as the canvas cards.
 *
 * The sidebar lives OUTSIDE the marquee overlay (a sibling flex column), so a
 * click/drag hit-test can never reach these rows — instead each row renders a
 * stable `data-mv-id` (which the engine's document-wide tagger picks up, giving
 * it the `[data-mv-selected]` highlight for free) and calls `onToggle(rowId)`
 * to drive selection imperatively via the hook's `toggle`.
 */
export interface RowSelection {
  /** True while vibe-edit select-mode is active (rows are clickable only then). */
  selectMode: boolean;
  /** Toggle a row's membership in the selection by its `data-mv-id`. */
  onToggle: (rowId: string) => void;
}

/** Props a selectable inspector VALUE element spreads onto itself. */
export interface RowSelectionElementProps {
  'data-mv-id'?: string;
  onClick?: (e: React.MouseEvent) => void;
  onMouseEnter?: (e: React.MouseEvent) => void;
  onMouseLeave?: (e: React.MouseEvent) => void;
  style?: React.CSSProperties;
}

/**
 * Props a selectable inspector row's VALUE spreads onto itself. Selection is
 * scoped to the value (e.g. `New2IterateOverAsset`, `{!NewGetAssets}`, `First
 * to last item`) — NOT the row's label/tag ("Label", "Direction", …), which is
 * inert. So this is spread onto the value element only.
 *
 *  - `data-mv-id` — the id the engine tags + inverts on; also what the
 *    document-wide tagger matches to paint the committed `[data-mv-selected]`
 *    highlight. Always present so a selection survives toggling select-mode off.
 *  - In select-mode only: a click toggles membership, and mouseenter/leave
 *    paint `[data-mv-hover]` LOCALLY — the marquee's mousemove hit-test can't
 *    reach the sidebar (it lives outside the overlay root), so we drive the
 *    same hover attribute (and thus the same 2px-dashed core-sdk CSS) by hand.
 *
 * Returns `{}` when the row isn't wired for selection (no RowSelection) so
 * non-vibe-edit panels are unaffected.
 */
export function rowSelectionProps(
  rowId: string,
  selection: RowSelection | undefined
): RowSelectionElementProps {
  if (!selection) {
    return {};
  }
  if (!selection.selectMode) {
    // Keep the id so a committed selection retains its highlight after
    // select-mode is turned off, but offer no pointer/hover/click affordance.
    return { 'data-mv-id': rowId };
  }
  return {
    'data-mv-id': rowId,
    onClick: (e) => {
      e.stopPropagation();
      selection.onToggle(rowId);
    },
    // Paint the SAME hover outline the canvas cards use, by hand — the marquee
    // mousemove that normally sets this attribute never reaches the sidebar.
    onMouseEnter: (e) => e.currentTarget.setAttribute('data-mv-hover', ''),
    onMouseLeave: (e) => e.currentTarget.removeAttribute('data-mv-hover'),
    // inline-block so the outline hugs the value text, not the full row width.
    // crosshair (not pointer) to stay consistent with the canvas marquee's
    // select-mode cursor (core-sdk MarqueeSelection.css) — the sidebar is part
    // of the SAME selection gesture, so it must not feel like a plain link.
    style: { cursor: 'crosshair', display: 'inline-block' },
  };
}

export function PropRow({
  label,
  value,
  rowId,
  selection,
}: {
  label: string;
  value: string;
  /** When set (with `selection`), makes this row an individually selectable vibe-edit target. */
  rowId?: string;
  selection?: RowSelection;
}) {
  // Selection is scoped to the VALUE only — the label/tag is inert.
  const sel = rowId ? rowSelectionProps(rowId, selection) : {};
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: 10,
        fontSize: 12,
        padding: '3px 0',
        borderBottom: `1px solid ${T.separator}`,
      }}
    >
      <span
        style={{
          color: T.textSecondary,
          fontFamily: T.fontFamilyMono,
          flexShrink: 0,
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </span>
      <span
        {...sel}
        style={{
          color: T.textPrimary,
          fontFamily: T.fontFamilyMono,
          textAlign: 'right',
          wordBreak: 'break-word',
          minWidth: 0,
          ...sel.style,
        }}
      >
        {value}
      </span>
    </div>
  );
}

export function PropLine({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div style={{ marginBottom: 8, fontSize: 12.5, lineHeight: 1.5 }}>
      <span style={{ color: T.textMuted }}>{label}: </span>
      <span style={{ color: T.textSecondary, fontFamily: mono ? T.fontFamilyMono : undefined }}>
        {value}
      </span>
    </div>
  );
}

export function EmptyHint({ text }: { text: string }) {
  return <div style={{ fontSize: 12, color: T.textMuted }}>{text}</div>;
}

/** "← Back to flow" — used by both element and group selected-entity panels. */
export function BackToFlowButton({ onBack }: { onBack: () => void }) {
  return (
    <button
      type="button"
      onClick={onBack}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        background: 'none',
        border: 'none',
        borderBottom: `1px solid ${T.separator}`,
        color: T.interactivePrimary,
        cursor: 'pointer',
        fontSize: 12,
        fontWeight: 600,
        fontFamily: T.fontFamily,
        padding: '10px 16px',
        textAlign: 'left',
      }}
    >
      <ChevronLeft size={14} />
      {t('nav.backToFlow')}
    </button>
  );
}
