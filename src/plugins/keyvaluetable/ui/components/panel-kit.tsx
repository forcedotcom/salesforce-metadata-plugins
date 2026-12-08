/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useId, useState } from 'react';
import { VSCODE_TOKENS as V } from './tokens';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';
import { toSafeHttpHref } from '@shared/utils/safeUrl';

/**
 * Base-visualization panel primitives for the key/value table plugin: status
 * chip, collapsible count-badged section, "Contains" chip, and the shared value
 * vocabulary. A value's meaning, not the panel it lands in, picks its look:
 * flags are check / cross glyphs, short vocabularies are neutral pills,
 * identifiers are mono tags, formulas are code blocks, addresses are links.
 */

export const FONT = V.fontFamily;

/* --- Icons (inline SVG, stroke follows currentColor) ---------------- */

function Icon({
  size = 16,
  strokeWidth = 2,
  style,
  children,
}: {
  size?: number;
  strokeWidth?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const ChevronRight = (p: { size?: number; style?: React.CSSProperties }) => (
  <Icon {...p}>
    <path d="m9 18 6-6-6-6" />
  </Icon>
);
const Check = (p: { size?: number; strokeWidth?: number }) => (
  <Icon {...p}>
    <path d="M20 6 9 17l-5-5" />
  </Icon>
);
const Search = (p: { size?: number; style?: React.CSSProperties }) => (
  <Icon {...p}>
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </Icon>
);
const ExternalLink = (p: { size?: number; style?: React.CSSProperties }) => (
  <Icon {...p}>
    <path d="M15 3h6v6" />
    <path d="M10 14 21 3" />
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
  </Icon>
);

/* --- Chrome --------------------------------------------------------- */

/** Neutral pill: section counts, enum values, the `+N` overflow. */
export function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 6px',
        borderRadius: V.radiusMd,
        backgroundColor: V.bgSurfaceHover,
        fontFamily: FONT,
        fontSize: V.fontSizeSm,
        fontWeight: 500,
        color: V.textPrimary,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );
}

/** Mono identifier tag (API names, fields). */
export function CodeTag({ children }: { children: React.ReactNode }) {
  return (
    <code
      style={{
        padding: '2px 6px',
        borderRadius: V.radiusMd,
        backgroundColor: V.bgElevated,
        fontFamily: V.fontFamilyMono,
        fontSize: V.fontSizeSm,
        color: V.textSecondary,
        overflowWrap: 'anywhere',
      }}
    >
      {children}
    </code>
  );
}

/** Header chip naming the owning object: database glyph, OBJECT kicker, API name. */
export function ObjectChip({ name }: { name: string }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 7,
        padding: '3px 10px 3px 8px',
        borderRadius: V.radiusFull,
        border: `1px solid ${V.borderDefault}`,
        backgroundColor: V.bgElevated,
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ display: 'inline-flex', color: V.textMuted }}>
        <Icon size={13} strokeWidth={1.8}>
          <ellipse cx="12" cy="5" rx="9" ry="3" />
          <path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5" />
        </Icon>
      </span>
      <span
        style={{
          fontSize: V.fontSizeXs,
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: 0.6,
          color: V.textMuted,
        }}
      >
        Object
      </span>
      <span style={{ fontSize: V.fontSizeSm, color: V.textBright }}>{name}</span>
    </span>
  );
}

const srOnly: React.CSSProperties = {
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

const focusRing = `0 0 0 2px color-mix(in srgb, ${V.focusBorder} 60%, transparent)`;

/** Search pill: magnifier, input, clear button; Escape clears. Focus ring is drawn on the whole pill. */
export function SearchBox({
  value,
  onChange,
  placeholder = 'Search…',
  width = 320,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  width?: number;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const [focused, setFocused] = useState(false);
  const inputId = useId();
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: V.spacingSm,
        width,
        maxWidth: '100%',
        height: 32,
        padding: '0 10px',
        boxSizing: 'border-box',
        backgroundColor: V.bgInput,
        border: `1px solid ${V.borderDefault}`,
        borderRadius: V.radiusMd,
        color: V.textMuted,
        cursor: 'text',
        overflow: 'hidden',
        boxShadow: focused ? focusRing : 'none',
        transition: reducedMotion ? 'none' : 'box-shadow 120ms ease',
      }}
    >
      <label htmlFor={inputId} style={srOnly}>
        {placeholder}
      </label>
      <Search size={15} style={{ flexShrink: 0 }} />
      <input
        id={inputId}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onChange('');
        }}
        placeholder={placeholder}
        style={{
          flex: 1,
          minWidth: 0,
          height: '100%',
          background: 'none',
          border: 'none',
          color: V.textPrimary,
          fontSize: V.fontSizeSm,
          fontFamily: FONT,
          outline: 'none',
        }}
      />
      {value && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onChange('')}
          aria-label="Clear search"
          style={{
            flexShrink: 0,
            background: 'none',
            border: 'none',
            color: V.textMuted,
            cursor: 'pointer',
            fontSize: V.fontSizeMd,
            lineHeight: 1,
            padding: 0,
            borderRadius: V.radiusMd,
            outline: 'none',
          }}
          onFocus={(e) => {
            e.currentTarget.style.boxShadow = focusRing;
          }}
          onBlur={(e) => {
            e.currentTarget.style.boxShadow = 'none';
          }}
        >
          <span aria-hidden="true">✕</span>
        </button>
      )}
    </div>
  );
}

/** Header status chip: green dot + "Active", muted "Inactive". */
export function StatusChip({ active }: { active: boolean }) {
  const color = active ? V.statusPositive : V.textMuted;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '3px 10px',
        borderRadius: V.radiusFull,
        border: `1px solid ${V.borderDefault}`,
        backgroundColor: V.bgElevated,
        fontSize: V.fontSizeSm,
        color,
        whiteSpace: 'nowrap',
      }}
    >
      <span
        aria-hidden="true"
        style={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: color }}
      />
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}

/** Clickable "Contains" chip that jumps to (and expands) its section. */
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
      aria-label={`${count} ${label}`}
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

/** Collapsible bordered section: chevron + title + count badge, table body. */
export function Section({
  title,
  count,
  open,
  onToggle,
  sectionRef,
  highlighted,
  mvId,
  children,
}: {
  /** vibe-edit selection id (`data-mv-id`) of this section. */
  mvId?: string;
  title: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  sectionRef?: (el: HTMLDivElement | null) => void;
  /** Transient jump-to ring: fades out once this returns to false. */
  highlighted?: boolean;
  children: React.ReactNode;
}) {
  const bodyId = useId();
  const headingId = useId();
  const reducedMotion = usePrefersReducedMotion();
  return (
    <div
      ref={sectionRef}
      data-mv-id={mvId}
      style={{
        border: `1px solid ${highlighted ? V.focusBorder : V.borderDefault}`,
        borderRadius: V.radiusLg,
        backgroundColor: V.bgSurface,
        overflow: 'hidden',
        scrollMarginTop: V.spacingLg,
        boxShadow: highlighted
          ? `0 0 0 3px color-mix(in srgb, ${V.focusBorder} 30%, transparent)`
          : '0 0 0 0 transparent',
        transition: reducedMotion ? 'none' : 'box-shadow 700ms ease, border-color 700ms ease',
      }}
    >
      <h2 id={headingId} tabIndex={-1} style={{ margin: 0, outline: 'none' }}>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={bodyId}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: V.spacingSm,
            padding: `${V.spacingMd}px ${V.spacingLg}px`,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            textAlign: 'left',
            fontFamily: FONT,
            fontSize: V.fontSizeLg,
            fontWeight: 700,
            color: V.textBright,
          }}
        >
          <span aria-hidden="true" style={{ display: 'inline-flex', color: V.textSecondary }}>
            <ChevronRight
              style={{
                transition: reducedMotion ? 'none' : 'transform 240ms cubic-bezier(0.4, 0, 0.2, 1)',
                transform: open ? 'rotate(90deg)' : 'rotate(0deg)',
              }}
            />
          </span>
          {title}
          <Badge>{count}</Badge>
        </button>
      </h2>
      <div id={bodyId} hidden={!open}>
        {/* Closed sections stay unmounted, so large tables cost nothing until opened. */}
        {open && (
          // Focusable so keyboard users can scroll the clipped table.
          <div
            role="region"
            aria-labelledby={headingId}
            tabIndex={0}
            style={{ overflowX: 'auto', maxHeight: 480, overflowY: 'auto' }}
          >
            {children}
          </div>
        )}
      </div>
    </div>
  );
}

/* --- Value vocabulary ----------------------------------------------- */

/** Fixed share for the leading label column, so the value column starts at the same x in every table. */
export const LABEL_COL_WIDTH = '32%';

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

export const tdStyle: React.CSSProperties = {
  padding: '9px 16px',
  verticalAlign: 'top',
  fontSize: V.fontSizeSm,
  overflowWrap: 'anywhere',
};

export type ValueCell =
  | { kind: 'bool'; value: boolean }
  | { kind: 'number' | 'text' | 'longtext' | 'enum' | 'mono' | 'code'; value: string }
  | { kind: 'url'; value: string };

const CODE_NAME_RE = /(formula|expression|condition|script|query|soql|body|apex|criteria)/i;
const ENUM_NAME_RE =
  /(policy|type|status|level|direction|cardinality|visibility|access|relaxation|mode|strategy|owner)$/i;
const PROSE_NAME_RE = /(description|message|note|comment|summary|help|info|reason|instructions?)$/i;
const API_NAME_RE = /^[A-Za-z][A-Za-z0-9]*(?:[._][A-Za-z0-9]+)*(?:__[a-z]+)?$/;

/**
 * Infer a value's representation from its shape and field name. Prose is
 * claimed before code: `CODE_NAME_RE` matches by substring and "description"
 * contains "script".
 */
export function classifyValue(raw: string, name = ''): ValueCell {
  if (raw === 'true' || raw === 'false') return { kind: 'bool', value: raw === 'true' };
  if (/^-?\d+(\.\d+)?$/.test(raw)) return { kind: 'number', value: raw };
  if (toSafeHttpHref(raw) !== null) return { kind: 'url', value: raw };
  if (PROSE_NAME_RE.test(name) && raw.length > 0) return { kind: 'longtext', value: raw };
  if (CODE_NAME_RE.test(name) && (raw.includes('\n') || raw.length > 24 || /[()!=<>&|]/.test(raw)))
    return { kind: 'code', value: raw };
  if (ENUM_NAME_RE.test(name) && raw.length > 0 && raw.length <= 40 && !raw.includes(' '))
    return { kind: 'enum', value: raw };
  if (raw.includes('\n') || raw.length > 60) return { kind: 'longtext', value: raw };
  if (/__[a-z]+$/.test(raw) && API_NAME_RE.test(raw)) return { kind: 'mono', value: raw };
  return { kind: 'text', value: raw };
}

export function ValueCellView({ cell }: { cell: ValueCell }) {
  switch (cell.kind) {
    case 'bool':
      return cell.value ? (
        <span
          role="img"
          aria-label="true"
          style={{ display: 'inline-flex', color: V.statusPositive }}
        >
          <Check size={15} strokeWidth={3} />
        </span>
      ) : (
        <span role="img" aria-label="false" style={{ color: V.textMuted }}>
          —
        </span>
      );
    case 'enum':
      return <Badge>{cell.value}</Badge>;
    case 'mono':
      return <CodeTag>{cell.value}</CodeTag>;
    case 'code':
      return (
        <pre
          style={{
            margin: 0,
            padding: '6px 10px',
            backgroundColor: V.bgElevated,
            border: `1px solid ${V.borderDefault}`,
            borderRadius: V.radiusMd,
            fontFamily: V.fontFamilyMono,
            fontSize: V.fontSizeXs,
            color: V.textSecondary,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          {cell.value}
        </pre>
      );
    case 'url':
      return (
        <a
          href={toSafeHttpHref(cell.value) ?? undefined}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            color: V.statusInfo,
            textDecoration: 'none',
            wordBreak: 'break-all',
          }}
        >
          {cell.value}
          <ExternalLink size={12} style={{ flexShrink: 0, opacity: 0.8 }} />
        </a>
      );
    case 'longtext':
      return (
        <span style={{ color: V.textSecondary, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
          {cell.value}
        </span>
      );
    default:
      return <span style={{ color: V.textSecondary }}>{cell.value}</span>;
  }
}

export { humanize } from '../../humanize';
