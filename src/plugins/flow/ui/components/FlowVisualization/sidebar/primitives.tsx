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

export function PropRow({ label, value }: { label: string; value: string }) {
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
        style={{
          color: T.textPrimary,
          fontFamily: T.fontFamilyMono,
          textAlign: 'right',
          wordBreak: 'break-word',
          minWidth: 0,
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
      Back to flow
    </button>
  );
}
