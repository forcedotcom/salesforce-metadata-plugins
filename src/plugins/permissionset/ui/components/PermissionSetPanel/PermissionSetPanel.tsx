/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Info, Search, ArrowUp, ArrowDown } from 'lucide-react';
import { VSCODE_TOKENS as V } from './vscode-tokens';
import type {
  PermissionSetObjectPerm,
  PermissionSetFieldPerm,
  PermissionSetNamedToggle,
  PermissionSetTabSetting,
  PermissionSetSectionKey,
  PermissionSetView,
  PermissionSetPanelProps,
} from './permissionset-types';

const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

/** Field names arrive qualified as "Object.Field"; split into the two parts. */
function splitFieldName(qualified: string): { object: string; field: string } {
  const dot = qualified.indexOf('.');
  return dot < 0
    ? { object: '—', field: qualified }
    : { object: qualified.slice(0, dot), field: qualified.slice(dot + 1) };
}

/**
 * Renders `text`, wrapping any case-insensitive occurrences of `term` in a
 * subtle highlight so a search result reads at a glance which substring matched
 * — the same affordance as find-in-page / VS Code search. No term (or no match)
 * → the text renders untouched.
 */
function Highlight({ text, term }: { text: string; term: string }) {
  const q = term.trim();
  if (!q) return <>{text}</>;
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const parts: React.ReactNode[] = [];
  let i = 0;
  let hit = lower.indexOf(needle);
  if (hit < 0) return <>{text}</>;
  let k = 0;
  while (hit >= 0) {
    if (hit > i) parts.push(text.slice(i, hit));
    parts.push(
      <mark
        key={k++}
        style={{
          backgroundColor: `color-mix(in srgb, ${V.statusPositive} 28%, transparent)`,
          color: 'inherit',
          borderRadius: 2,
          padding: '0 1px',
        }}
      >
        {text.slice(hit, hit + needle.length)}
      </mark>
    );
    i = hit + needle.length;
    hit = lower.indexOf(needle, i);
  }
  if (i < text.length) parts.push(text.slice(i));
  return <>{parts}</>;
}

/**
 * Curated API-name → official Salesforce label map for the common user
 * permissions (PM feedback: lead with the friendly name, not the raw API name).
 * Keys are the permission-set metadata `<name>` values, which are unprefixed
 * (e.g. `ApiEnabled`, not the SObject-field form `PermissionsApiEnabled`). Only
 * the frequent/ambiguous ones need an entry — anything unmapped falls back to
 * de-camelCasing the name (see {@link friendlyPermissionName}), which reads
 * well for the long tail. Entries mainly fix acronym casing (API) and the
 * plural/prose wording Setup uses.
 */
const USER_PERMISSION_LABELS: Record<string, string> = {
  ApiEnabled: 'API Enabled',
  ApiUserOnly: 'API User Only',
  ExportReport: 'Export Reports',
  ViewEventLogFiles: 'View Event Log Files',
  ViewAllData: 'View All Data',
  ModifyAllData: 'Modify All Data',
  ManageUsers: 'Manage Users',
  ViewSetup: 'View Setup and Configuration',
  CustomizeApplication: 'Customize Application',
  AuthorApex: 'Author Apex',
  BulkApiHardDelete: 'Bulk API Hard Delete',
  ViewAllUsers: 'View All Users',
  ManageProfilesPermissionsets: 'Manage Profiles and Permission Sets',
  ResetPasswords: 'Reset User Passwords and Unlock Users',
  ViewEncryptedData: 'View Encrypted Data',
  TransferAnyEntity: 'Transfer Record',
  TransferAnyLead: 'Transfer Leads',
};

/**
 * Human-readable label for a user-permission API name. Prefers the curated
 * map; otherwise de-camelCases the name (e.g. `ViewAllActivities` → "View All
 * Activities"). Also strips a leading "Permissions" if present, so it handles
 * the SObject-field form too. Acronyms like API aren't special-cased in the
 * fallback — those that matter live in the curated map above.
 */
function friendlyPermissionName(apiName: string): string {
  const mapped = USER_PERMISSION_LABELS[apiName];
  if (mapped) return mapped;
  return (
    apiName
      .replace(/^Permissions/, '')
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
      .trim() || apiName
  );
}

/**
 * An object-permission row with its field-level security folded in (PM feedback:
 * FLS is part of an object's access story, so it sits under the object next to
 * CRUD rather than in a separate section). `synthetic` marks a row that exists
 * only because the set grants field access to an object it has no object-level
 * row for — surfaced with dashed CRUD so nothing is dropped from the audit.
 */
type ObjectRow = PermissionSetObjectPerm & {
  fields: { field: string; perm: PermissionSetFieldPerm }[];
  /** Tab visibility for this object's tab, if the set grants one. */
  tabVisibility?: string;
  /** Record types scoped to this object (name = the part after "Object."). */
  recordTypes: { name: string; visible: boolean }[];
  synthetic?: boolean;
};

const SECTION_TITLES: Record<PermissionSetSectionKey, string> = {
  // "Object Settings" is the Setup mental model: a per-object bundle of object
  // permissions + field-level security + tab visibility + record types, all
  // folded onto their object rather than split into separate top-level lists.
  objectPermissions: 'Object Settings',
  fieldPermissions: 'Field Permissions',
  apexClassAccesses: 'Apex Class Access',
  pageAccesses: 'Visualforce Page Access',
  tabSettings: 'Tab Settings',
  recordTypeVisibilities: 'Record Type Visibility',
  // Setup labels metadata's `userPermissions` as "System Permissions"; match
  // what admins actually see.
  userPermissions: 'System Permissions',
  customPermissions: 'Custom Permissions',
  // Setup lists apps the set turns on under "Assigned Apps" (driven by
  // applicationVisibilities/<visible>) — not "App Permissions", which is a
  // different Setup section entirely.
  applicationVisibilities: 'Assigned Apps',
};

/**
 * Canonical presentation order for the sections, by security/access weight —
 * what a reader auditing a permission set cares about, most-impactful first.
 * "Object Settings" leads: it bundles object perms, field-level security, tab
 * visibility, and record types per object (so `tabSettings` and
 * `recordTypeVisibilities` no longer appear as their own top-level sections —
 * they render nested inside each object). Then the UI/executable surface
 * (apex → VF), feature gates (custom perms), powerful org-wide flags (system
 * perms), and finally app permissions.
 *
 * We deliberately do NOT follow the source XML's element order: element order
 * carries no meaning in a permission set (the Metadata API emits blocks
 * alphabetically; hand-authored files are arbitrary), so honoring it would make
 * the same logical permission set look different depending on which tool wrote
 * the file. A fixed order keeps every file predictable and comparable.
 */
const SECTION_DISPLAY_ORDER: PermissionSetSectionKey[] = [
  'objectPermissions',
  'apexClassAccesses',
  'pageAccesses',
  'customPermissions',
  'userPermissions',
  'applicationVisibilities',
];

/**
 * Granted → green check; not-granted → a muted dash, mirroring how Salesforce
 * Setup renders permissions (checked vs. an empty/unchecked box — never a red
 * "denied" marker). The dash keeps a mostly-ungranted grid calm so the granted
 * checks stand out. Wrapped in a centered flex box so the glyph sits dead-center
 * in its cell (text-align alone centers an inline SVG by its text box).
 */
function Bool({ value }: { value: boolean }) {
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
        <Check size={15} strokeWidth={3} />
      ) : (
        <span aria-label="not granted" style={{ fontSize: V.fontSizeMd, lineHeight: 1 }}>
          –
        </span>
      )}
    </span>
  );
}

/**
 * A click-to-toggle info bubble. Preferred over a hover `title` for anything
 * more than a one-word gloss: it works on touch and keyboard, stays open so the
 * text can be read at leisure (and selected/copied), and closes on outside
 * click or Escape. `text` is the explanation shown in the popover.
 */
function InfoPopover({
  text,
  label,
  openOnHover = false,
}: {
  text: string;
  label: string;
  openOnHover?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open || openOnHover) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, openOnHover]);

  const hoverHandlers = openOnHover
    ? {
        onMouseEnter: () => setOpen(true),
        onMouseLeave: () => setOpen(false),
        onFocus: () => setOpen(true),
        onBlur: () => setOpen(false),
      }
    : {};

  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex' }} {...hoverHandlers}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => !openOnHover && setOpen((o) => !o)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          padding: 0,
          border: 'none',
          background: 'transparent',
          color: V.statusWarning,
          cursor: 'pointer',
        }}
      >
        <Info size={14} strokeWidth={2.5} />
      </button>
      {open && (
        <div
          role="tooltip"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            zIndex: 10,
            width: 320,
            maxWidth: '80vw',
            padding: `${V.spacingSm}px ${V.spacingMd}px`,
            backgroundColor: V.bgElevated,
            border: `1px solid ${V.borderDefault}`,
            borderRadius: V.radiusMd,
            boxShadow: V.shadowMd,
            fontSize: V.fontSizeSm,
            fontWeight: 400,
            color: V.textSecondary,
            lineHeight: 1.5,
            whiteSpace: 'normal',
            textTransform: 'none',
            letterSpacing: 0,
          }}
        >
          {text}
        </div>
      )}
    </span>
  );
}

/**
 * Section count chip. Reuses the exact pill treatment of the variable chip
 * (VariableValueChip in DrilldownCanvas) so counts read in the same visual
 * language as variable references across the app: a translucent purple fill,
 * a hairline border, and the panel font at 11/500. A count has no data-type
 * avatar, so the numeral is the whole content.
 */
function CountBadge({ count }: { count: number }) {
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

/**
 * Panel-wide search that rests as a bare icon and grows into a full input on
 * click. One container animates its width/background/border so the icon "opens"
 * into the box (rather than swapping elements); the input fades in and focuses.
 * It collapses again on blur or Escape — but stays open while a query is active,
 * so a live search never disappears out from under the user.
 */
function CollapsibleSearch({
  value,
  onChange,
  placeholder = 'Search all permissions…',
  expandedWidth = 420,
  alwaysExpanded = false,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  expandedWidth?: number;
  alwaysExpanded?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const expanded = alwaysExpanded || open || value.length > 0;

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  return (
    <div
      onClick={() => !expanded && setOpen(true)}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: expanded ? V.spacingSm : 0,
        width: expanded ? expandedWidth : 34,
        maxWidth: '100%',
        height: 34,
        padding: expanded ? '0 10px' : 0,
        justifyContent: 'center',
        backgroundColor: expanded ? V.bgInput : 'transparent',
        border: `1px solid ${expanded ? V.borderDefault : 'transparent'}`,
        borderRadius: V.radiusMd,
        color: V.textMuted,
        cursor: expanded ? 'text' : 'pointer',
        overflow: 'hidden',
        transition:
          'width 220ms ease, background-color 220ms ease, border-color 220ms ease, gap 220ms ease',
      }}
    >
      <Search size={15} color={V.textMuted} style={{ flexShrink: 0 }} />
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => !alwaysExpanded && setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            onChange('');
            if (!alwaysExpanded) setOpen(false);
          }
        }}
        placeholder={placeholder}
        tabIndex={expanded ? 0 : -1}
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
          opacity: expanded ? 1 : 0,
          transition: 'opacity 180ms ease',
        }}
      />
      {expanded && value && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onChange('')}
          title="Clear search"
          style={{
            flexShrink: 0,
            background: 'none',
            border: 'none',
            color: V.textMuted,
            cursor: 'pointer',
            fontSize: V.fontSizeMd,
            lineHeight: 1,
            padding: 0,
          }}
        >
          ✕
        </button>
      )}
    </div>
  );
}

/**
 * A clickable "Contains" summary chip that jumps to (and expands) its section.
 * Shows the section's count + name; hover/focus states signal it's actionable.
 */
function ContainsChip({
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

/**
 * A section shell: a collapsible header (chevron + title + count badge) on the
 * left, then a body that scrolls independently up to a max height so long
 * sections don't push the rest of the page away. The whole header row toggles
 * collapse. Finding rows across (or within) sections is handled by the single
 * global search up top, so a section carries no filter box of its own.
 *
 * `sectionRef` is attached to the outer wrapper so the overview's "Contains"
 * chips can scroll a section into view.
 */
function Section({
  title,
  count,
  open,
  onToggle,
  sectionRef,
  highlighted,
  maxBodyHeight,
  children,
}: {
  title: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  sectionRef?: (el: HTMLDivElement | null) => void;
  highlighted?: boolean;
  maxBodyHeight?: number;
  children: React.ReactNode;
}) {
  return (
    <div
      ref={sectionRef}
      style={{
        // Transient jump-to highlight: a faint blue ring + tint (same language
        // as a selected data-model card) that fades out via the CSS transition
        // once `highlighted` flips back to false ~1.5s after the chip click.
        border: `1px solid ${highlighted ? V.interactivePrimary : V.borderDefault}`,
        borderRadius: V.radiusLg,
        backgroundColor: V.bgSurface,
        overflow: 'hidden',
        scrollMarginTop: V.spacingLg,
        boxShadow: highlighted
          ? `0 0 0 3px color-mix(in srgb, ${V.interactivePrimary} 30%, transparent)`
          : '0 0 0 0 transparent',
        transition: 'box-shadow 700ms ease, border-color 700ms ease',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: V.spacingMd,
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            gap: V.spacingSm,
            padding: `${V.spacingMd}px ${V.spacingLg}px`,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            textAlign: 'left',
            fontFamily: FONT,
          }}
        >
          <span style={{ display: 'inline-flex', color: V.textSecondary }}>
            <ChevronRight
              size={16}
              style={{
                transition: 'transform 240ms cubic-bezier(0.4, 0, 0.2, 1)',
                transform: open ? 'rotate(90deg)' : 'rotate(0deg)',
              }}
            />
          </span>
          <h3 style={{ margin: 0, fontSize: V.fontSizeLg, fontWeight: 700, color: V.textBright }}>
            {title}
          </h3>
          <CountBadge count={count} />
        </button>
      </div>
      {/* Body reveal uses the same CSS-grid 0fr→1fr collapse as the nested
          field rows, so a section eases open/closed rather than snapping. The
          body stays mounted (not gated on `open`) so the transition plays in
          BOTH directions — unmounting on collapse would make closing snap. */}
      <div
        style={{
          display: 'grid',
          gridTemplateRows: open ? '1fr' : '0fr',
          opacity: open ? 1 : 0,
          transition: 'grid-template-rows 300ms cubic-bezier(0.4, 0, 0.2, 1), opacity 220ms ease',
        }}
      >
        <div style={{ overflow: 'hidden', minHeight: 0 }}>
          <ScrollBody maxHeight={maxBodyHeight}>{children}</ScrollBody>
        </div>
      </div>
    </div>
  );
}

/**
 * The scrollable section body with a bottom edge-fade affordance: a soft
 * gradient at the bottom while more rows exist below the fold, cueing that the
 * list scrolls. It tracks scroll position (and content/size changes) so it only
 * shows when content is actually hidden below — a short or fully-scrolled
 * section shows none. Only the bottom edge fades (not the top) because the
 * section tables pin a sticky header at the top that a fade would dim. The
 * overlay is pointer-events:none so it never blocks clicks on the rows beneath.
 */
function ScrollBody({
  children,
  maxHeight = 320,
}: {
  children: React.ReactNode;
  maxHeight?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const { scrollTop, scrollHeight, clientHeight } = el;
      setHasMoreBelow(scrollTop + clientHeight < scrollHeight - 1);
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, []);

  return (
    <div style={{ position: 'relative' }}>
      <div ref={ref} style={{ maxHeight, overflow: 'auto' }}>
        {children}
      </div>
      {hasMoreBelow && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: 32,
            pointerEvents: 'none',
            zIndex: 3,
            background: `linear-gradient(to top, ${V.bgSurface}, transparent)`,
          }}
        />
      )}
    </div>
  );
}

const thStyle: React.CSSProperties = {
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
const thCenter: React.CSSProperties = {
  ...thStyle,
  textAlign: 'center',
  whiteSpace: 'nowrap',
  padding: '8px 4px',
};

/**
 * A clickable table header that sorts its column. Shows an up/down arrow when
 * it's the active sort column. Clicking cycles asc → desc → unsorted (handled
 * by the parent's toggleSort). The button fills the cell so the whole header is
 * the hit target.
 */
function SortableTh({
  label,
  title,
  active,
  dir,
  onClick,
  style,
  center,
}: {
  label: string;
  title?: string;
  active?: boolean;
  dir?: 'asc' | 'desc';
  onClick: () => void;
  style: React.CSSProperties;
  center?: boolean;
}) {
  return (
    <th style={{ ...style, padding: 0 }} title={title}>
      <button
        type="button"
        onClick={onClick}
        aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: center ? 'center' : 'flex-start',
          gap: 4,
          // Tight horizontal padding on centered tick columns so the label +
          // check sit close together; the Object header keeps its roomier gutter.
          padding: center ? '8px 4px' : '8px 16px',
          whiteSpace: 'nowrap',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          font: 'inherit',
          fontWeight: 700,
          color: active ? V.textBright : V.textSecondary,
          fontFamily: FONT,
        }}
      >
        {label}
        {active &&
          (dir === 'asc' ? (
            <ArrowUp size={12} strokeWidth={2.5} />
          ) : (
            <ArrowDown size={12} strokeWidth={2.5} />
          ))}
      </button>
    </th>
  );
}

const tdName: React.CSSProperties = {
  fontSize: V.fontSizeSm,
  color: V.textPrimary,
  fontFamily: V.fontFamilyMono,
  padding: '9px 16px',
};

const tdCenter: React.CSSProperties = { padding: '9px 4px', textAlign: 'center' };

function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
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

/**
 * A capsule used inside the Object Settings detail region for a single grant
 * (Read / Edit / Visible / a record-type state). Green outline + faint fill
 * when active; muted and dashed-feeling when not. `showGlyph` prepends a check
 * for the on/off style pills (Read/Edit); status-word pills (Visible, tab
 * visibility) read cleaner without it.
 */
function Pill({
  active,
  showGlyph = true,
  children,
}: {
  active: boolean;
  showGlyph?: boolean;
  children: React.ReactNode;
}) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '3px 10px',
        borderRadius: V.radiusFull,
        fontSize: V.fontSizeXs,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        border: `1px solid ${active ? V.statusPositive : V.borderDefault}`,
        color: active ? V.statusPositive : V.textMuted,
        backgroundColor: active
          ? `color-mix(in srgb, ${V.statusPositive} 10%, transparent)`
          : 'transparent',
      }}
    >
      {showGlyph && (active ? <Check size={11} strokeWidth={3} /> : <span aria-hidden>–</span>)}
      {children}
    </span>
  );
}

/**
 * A right-aligned visibility badge for the flat "Other Tabs" / "Other Record
 * Types" tables. "On" states (Visible / DefaultOn) read green like the other
 * grants; "off" states (Hidden / None / DefaultOff) render nothing — Setup never
 * shows a "Hidden" badge, so the empty cell is the signal. Mirrors the semantics
 * of NestedVisibilityRow so both render paths agree.
 */
function VisibilityCell({ value }: { value: string }) {
  const v = value.toLowerCase();
  const on = v.includes('visible') || v === 'defaulton';
  const off = v.includes('hidden') || v === 'none' || v === 'defaultoff';
  if (off) return null;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '3px 10px',
        borderRadius: V.radiusFull,
        fontSize: V.fontSizeXs,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        color: on ? V.statusPositive : V.textSecondary,
        backgroundColor: on
          ? `color-mix(in srgb, ${V.statusPositive} 10%, transparent)`
          : V.bgElevated,
        border: `1px solid ${on ? V.statusPositive : V.borderDefault}`,
      }}
    >
      {value}
    </span>
  );
}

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
function InlineVisibilityRow({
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

// The object table uses a fixed layout so the nested detail — which is NOT a
// table (it's flex rows so it can be height-animated) — can mirror the exact
// same column geometry and keep every tick aligned under its heading. Each tick
// column is sized to its header text (tight around short labels like Read/Edit,
// a little wider for "View All Fields") so the checks sit close to their heading
// and the Object column keeps as much room as possible for long field names.
//   Object col: flexible, but never below OBJECT_COL_MIN
//   tick cols: per-column widths (see OBJ_COL_WIDTHS)
const OBJECT_COL_MIN = 200;
// Per-column tick widths, keyed by the OBJ_COLS `col` id — just wide enough for
// each header on one line plus a little breathing room around the tick.
const OBJ_COL_WIDTHS: Record<string, number> = {
  create: 74,
  read: 62,
  edit: 58,
  del: 70,
  viewAll: 82,
  viewAllFields: 112,
  modifyAll: 92,
};
// The 7 tick-column widths in table order (Create…View All Fields), so the
// flex-based nested field rows line their Read/Edit cells up with the header
// columns.
const TICK_COL_WIDTHS = [
  OBJ_COL_WIDTHS.create,
  OBJ_COL_WIDTHS.read,
  OBJ_COL_WIDTHS.edit,
  OBJ_COL_WIDTHS.del,
  OBJ_COL_WIDTHS.viewAll,
  OBJ_COL_WIDTHS.modifyAll,
  OBJ_COL_WIDTHS.viewAllFields,
];

// The table's floor width: below this the header labels would have to wrap, so
// the surrounding container scrolls horizontally instead of letting it break.
const OBJECT_TABLE_MIN_WIDTH =
  OBJECT_COL_MIN + Object.values(OBJ_COL_WIDTHS).reduce((a, b) => a + b, 0);

// Left padding for nested content inside an expanded object, so the hierarchy
// reads at a glance: subgroup eyebrows sit under the object name, field /
// record-type / tab names indent one step deeper again.
const NESTED_HEADER_PAD = 40;
const NESTED_ROW_PAD = 56;

/** Standard easing/duration for the height + fade reveal, shared by both levels. */
const REVEAL_TRANSITION =
  'grid-template-rows 260ms cubic-bezier(0.4, 0, 0.2, 1), opacity 200ms ease';

/**
 * A CSS-grid `0fr → 1fr` height collapse — the one technique that tweens height
 * reliably without measuring the DOM. Children stay mounted so BOTH expand and
 * collapse ease smoothly; the inner wrapper hides the overflow while it slides.
 */
function Collapse({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateRows: open ? '1fr' : '0fr',
        opacity: open ? 1 : 0,
        transition: REVEAL_TRANSITION,
      }}
    >
      <div style={{ overflow: 'hidden', minHeight: 0 }}>{children}</div>
    </div>
  );
}

/**
 * The uppercase eyebrow that opens one subgroup (Field Permissions / Tab
 * Settings / Record Types) inside an expanded object. Its own accordion: a
 * chevron rotates and clicking toggles just this subgroup. `count` shows how
 * many rows the subgroup holds — once an object is expanded, the per-subgroup
 * count carries the tally that the object row's inline summary showed while
 * collapsed, so nothing is lost and the number sits where it's actionable.
 */
function SubgroupHeader({
  label,
  count,
  open,
  onToggle,
}: {
  label: string;
  count: number;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      onClick={onToggle}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        cursor: 'pointer',
        padding: `7px 16px 7px ${NESTED_HEADER_PAD}px`,
        borderTop: `1px solid ${V.separator}`,
        fontSize: V.fontSizeXs,
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: 0.6,
        color: V.textMuted,
      }}
    >
      <ChevronRight
        size={12}
        style={{
          transition: 'transform 200ms cubic-bezier(0.4, 0, 0.2, 1)',
          transform: open ? 'rotate(90deg)' : 'rotate(0deg)',
        }}
      />
      {label}
      <span style={{ fontWeight: 600, letterSpacing: 0, color: V.textMuted, opacity: 0.75 }}>
        {count}
      </span>
    </div>
  );
}

/**
 * One nested FIELD row, laid out as flex cells whose widths mirror the object
 * table's tick columns so every tick lands under its heading. `ticks` is a
 * 7-slot array aligned to Create…View All Fields; `null` leaves a cell blank so
 * only the field-relevant grants show (Read/Edit).
 */
function NestedFieldRow({
  name,
  mono = false,
  ticks,
  divider = true,
  term = '',
}: {
  name: string;
  mono?: boolean;
  ticks: (boolean | null)[];
  divider?: boolean;
  term?: string;
}) {
  return (
    <div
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
          fontSize: V.fontSizeSm,
          color: V.textSecondary,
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
          {t === null ? null : <Bool value={t} />}
        </div>
      ))}
    </div>
  );
}

/**
 * One nested row for a record type or a tab — things that carry a *visibility*
 * state rather than CRUD. Visibility only means something at this level (never
 * at the object row), so instead of a phantom grid column it rides as a neutral
 * status pill *right beside the name* — pinning it to the far right made it read
 * as a table column, so it sits next to its record-type / tab value to read as a
 * property of that value. `label` reads the status word ("Visible" /
 * a tab-visibility value like "DefaultOn"). "On" states (Visible / DefaultOn)
 * read green like the CRUD/FLS grants; "off" states (Hidden / None / DefaultOff)
 * carry no pill at all — Setup never shows a "Hidden" badge, so the absence is
 * the signal.
 */
function NestedVisibilityRow({
  name,
  mono = false,
  label,
  divider = true,
  term = '',
}: {
  name: string;
  mono?: boolean;
  label: string;
  divider?: boolean;
  term?: string;
}) {
  const v = label.toLowerCase();
  const on = v.includes('visible') || v === 'defaulton';
  const off = v.includes('hidden') || v === 'none' || v === 'defaultoff';
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: V.spacingSm,
        borderTop: divider ? `1px solid ${V.separator}` : 'none',
        padding: '7px 16px 7px 0',
        paddingLeft: NESTED_ROW_PAD,
      }}
    >
      <span
        style={{
          minWidth: 0,
          fontSize: V.fontSizeSm,
          color: V.textSecondary,
          fontFamily: mono ? V.fontFamilyMono : FONT,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        <Highlight text={name} term={term} />
      </span>
      {!off && (
        <span
          style={{
            flexShrink: 0,
            display: 'inline-flex',
            alignItems: 'center',
            fontSize: V.fontSizeXs,
            color: on ? V.statusPositive : V.textSecondary,
            backgroundColor: on
              ? `color-mix(in srgb, ${V.statusPositive} 10%, transparent)`
              : V.bgElevated,
            border: `1px solid ${on ? V.statusPositive : V.borderDefault}`,
            borderRadius: V.radiusFull,
            padding: '2px 10px',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </span>
      )}
    </div>
  );
}

// Field-row tick builder (7 columns: Create, Read, Edit, Delete, View All,
// Modify All, View All Fields). Fields only carry Read/Edit.
const flsTicks = (read: boolean, edit: boolean): (boolean | null)[] => [
  null,
  read,
  edit,
  null,
  null,
  null,
  null,
];

export function PermissionSetPanel({ fileName, pluginName, data, error }: PermissionSetPanelProps) {
  // A single global search that narrows every section at once — the only search
  // in the panel. (Per-section filter boxes were removed: they duplicated this
  // and quietly ANDed with it, which read as confusing.)
  const [globalQuery, setGlobalQuery] = useState('');
  const g = globalQuery.trim();

  // When a search BEGINS (query goes from empty to non-empty), expand every
  // section once so matches aren't hidden behind a collapsed header. We only
  // fire on that transition — not on every keystroke — so once the results are
  // showing, an explicit "Collapse all" (or collapsing one section) sticks
  // instead of being re-opened by the next character typed. `collapsed` lives
  // above; setter identity is stable so it needn't be a dependency.
  const prevSearching = useRef(false);
  useEffect(() => {
    const searchingNow = !!g;
    if (searchingNow && !prevSearching.current) setCollapsed({});
    prevSearching.current = searchingNow;
  }, [g]);

  const match = (hay: string) => !g || hay.toLowerCase().includes(g.toLowerCase());

  // Collapse state, keyed by section key (and by object name for field cards).
  // Absent key = expanded, so the default view is identical to before.
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const toggleCollapsed = (key: string) => setCollapsed((c) => ({ ...c, [key]: !c[key] }));

  // Which object rows have their nested field-level security expanded. Absent =
  // collapsed (fields are opt-in per object so the objects table stays compact);
  // an active search auto-expands objects with a matching field regardless.
  const [expandedObjects, setExpandedObjects] = useState<Record<string, boolean>>({});
  // Flip relative to what's CURRENTLY shown, not the raw stored value: during a
  // search the row defaults to open with no stored entry, so a plain `!m[object]`
  // would resolve `!undefined → true` and appear to do nothing on the first
  // click. Passing the effective state records an explicit choice that then wins
  // over the search default (see `expanded` below), so a matched object can be
  // collapsed and re-expanded like any other.
  const toggleObject = (object: string, current: boolean) =>
    setExpandedObjects((m) => ({ ...m, [object]: !current }));

  // Per-object-per-subgroup collapse state, keyed "object:group". Each expanded
  // object shows up to three subgroups (field-level security / record types /
  // tab visibility), each its own accordion. Absent = open (subgroups start
  // revealed once their object is expanded); a click collapses just that one.
  const [collapsedSubgroups, setCollapsedSubgroups] = useState<Record<string, boolean>>({});
  const toggleSubgroup = (objectKey: string, group: string) =>
    setCollapsedSubgroups((m) => {
      const k = `${objectKey}:${group}`;
      return { ...m, [k]: !m[k] };
    });

  // Sort state for the Object Permissions table only. null = source order.
  const [sort, setSort] = useState<{ col: string; dir: 'asc' | 'desc' } | null>(null);
  const toggleSort = (col: string) =>
    setSort((s) =>
      s?.col === col ? (s.dir === 'asc' ? { col, dir: 'desc' } : null) : { col, dir: 'asc' }
    );

  // The Object Settings header row is sticky at top:0; the object rows stick just
  // below it. That second offset must equal the header's ACTUAL rendered height —
  // a hardcoded estimate leaves a sliver of the scrolling row peeking through the
  // gap (or overlaps the header) whenever font metrics/zoom differ. So we measure
  // the live header row and feed its height back as the object-row offset.
  const [objHeaderH, setObjHeaderH] = useState(36);
  const objHeadRef = useRef<HTMLTableRowElement | null>(null);
  const measureObjHeader = () => {
    const h = objHeadRef.current?.getBoundingClientRect().height;
    if (h && Math.abs(h - objHeaderH) > 0.5) setObjHeaderH(h);
  };
  const objHeadRefCb = (el: HTMLTableRowElement | null) => {
    objHeadRef.current = el;
    if (el) measureObjHeader();
  };
  useEffect(() => {
    const el = objHeadRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measureObjHeader);
    ro.observe(el);
    return () => ro.disconnect();
    // measureObjHeader closes over objHeaderH but only to skip no-op updates; the
    // observer itself is stable, so re-subscribing on each height change is
    // unnecessary. Re-run only if the header element identity could change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [objHeaderH]);

  // Refs to each rendered section wrapper so the "Contains" chips can scroll a
  // section into view within the panel's scroll container.
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  // The section a chip just jumped to gets a transient blue outline (same
  // language as a selected data-model card) that fades out after ~1.5s, so the
  // eye lands on the right container. Cleared by a timer we reset on each jump.
  const [highlightedKey, setHighlightedKey] = useState<string | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollToSection = (key: string) => {
    // Expand first so there's something to scroll to, then bring it into view.
    setCollapsed((c) => ({ ...c, [key]: false }));
    requestAnimationFrame(() => {
      sectionRefs.current[key]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    setHighlightedKey(key);
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setHighlightedKey(null), 1500);
  };
  useEffect(
    () => () => {
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
    },
    []
  );

  // "Go to top" FAB: track the panel's scroll position and reveal a floating
  // button once the user has scrolled past a screenful, hiding it again at the
  // top. The ref points at the single outer scroll container below.
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [showGoToTop, setShowGoToTop] = useState(false);
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const onScroll = () => setShowGoToTop(el.scrollTop > 120);
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);
  const scrollToTop = () => scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

  // "Object Settings" rows — the Setup mental model. Each object bundles its
  // object permissions with the field-level security, tab visibility, and
  // record types scoped to it:
  //   • Fields (keyed "Object.Field") group onto their object.
  //   • Record types (keyed "Object.RecordType") group onto their object; the
  //     part after the dot is the record-type name.
  //   • A tab whose name equals the object name is that object's tab.
  // An object that has any of these but no object-permission row of its own
  // becomes a synthetic row so its nested grants still surface. Preserves the
  // object-permissions source order, with synthetic objects appended after in
  // first-seen order. Tabs / record types that don't key to an object are
  // returned separately so the caller can surface them without dropping them.
  const { objectRows, orphanTabs, orphanRecordTypes } = useMemo(() => {
    if (!data)
      return {
        objectRows: [] as ObjectRow[],
        orphanTabs: [] as PermissionSetTabSetting[],
        orphanRecordTypes: [] as { object: string; name: string; visible: boolean }[],
      };

    const fieldsByObject = new Map<string, { field: string; perm: PermissionSetFieldPerm }[]>();
    for (const perm of data.fieldPermissions) {
      const { object, field } = splitFieldName(perm.field);
      const list = fieldsByObject.get(object);
      if (list) list.push({ field, perm });
      else fieldsByObject.set(object, [{ field, perm }]);
    }

    // Tabs keyed by object name. A custom-object tab's name IS the object API
    // name (e.g. "Space_Station__c"); a standard-object tab is prefixed
    // "standard-" (e.g. "standard-Opportunity"), so strip that to match the
    // object. VF-page / web tabs won't match any object and fall through.
    const tabToObject = (tab: string) =>
      tab.startsWith('standard-') ? tab.slice('standard-'.length) : tab;
    const tabByObject = new Map<string, string>();
    for (const t of data.tabSettings) tabByObject.set(tabToObject(t.tab), t.visibility);

    // Record types keyed by their object prefix ("Object.RecordType").
    const rtsByObject = new Map<string, { name: string; visible: boolean }[]>();
    for (const rt of data.recordTypeVisibilities) {
      const dot = rt.name.indexOf('.');
      const object = dot < 0 ? rt.name : rt.name.slice(0, dot);
      const name = dot < 0 ? rt.name : rt.name.slice(dot + 1);
      const entry = { name, visible: rt.enabled };
      const list = rtsByObject.get(object);
      if (list) list.push(entry);
      else rtsByObject.set(object, [entry]);
    }

    const buildRow = (base: PermissionSetObjectPerm, synthetic = false): ObjectRow => ({
      ...base,
      fields: fieldsByObject.get(base.object) ?? [],
      tabVisibility: tabByObject.get(base.object),
      recordTypes: rtsByObject.get(base.object) ?? [],
      synthetic,
    });

    const rows: ObjectRow[] = data.objectPermissions.map((p) => buildRow(p));
    const covered = new Set(data.objectPermissions.map((p) => p.object));

    // Any object that only appears via fields or record types (both inherently
    // object-scoped) still deserves a row so its nested grants show. Tabs do
    // NOT mint synthetic objects — a tab can be a VF-page / web tab with no
    // backing object, so an unmatched tab stays an orphan (surfaced below)
    // rather than inventing a fake object for it.
    const extra = new Set<string>();
    for (const object of fieldsByObject.keys())
      if (object !== '—' && !covered.has(object)) extra.add(object);
    for (const object of rtsByObject.keys()) if (!covered.has(object)) extra.add(object);
    for (const object of extra) {
      rows.push(
        buildRow(
          {
            object,
            create: false,
            read: false,
            edit: false,
            del: false,
            viewAll: false,
            viewAllFields: false,
            modifyAll: false,
          },
          true
        )
      );
    }

    // Tabs / record types that never matched an object — surfaced separately.
    const objectNames = new Set(rows.map((r) => r.object));
    const orphanTabs = data.tabSettings.filter((t) => !objectNames.has(tabToObject(t.tab)));
    const orphanRecordTypes: { object: string; name: string; visible: boolean }[] = [];
    for (const [object, list] of rtsByObject) {
      if (objectNames.has(object)) continue;
      for (const rt of list) orphanRecordTypes.push({ object, name: rt.name, visible: rt.visible });
    }

    return { objectRows: rows, orphanTabs, orphanRecordTypes };
  }, [data]);

  const enabledToggles = useMemo(() => {
    if (!data) return {} as Record<PermissionSetSectionKey, PermissionSetNamedToggle[]>;
    const only = (items: PermissionSetNamedToggle[]) => items.filter((i) => i.enabled);
    return {
      apexClassAccesses: only(data.apexClassAccesses),
      pageAccesses: only(data.pageAccesses),
      recordTypeVisibilities: only(data.recordTypeVisibilities),
      userPermissions: only(data.userPermissions),
      customPermissions: only(data.customPermissions),
      applicationVisibilities: only(data.applicationVisibilities),
    } as Record<PermissionSetSectionKey, PermissionSetNamedToggle[]>;
  }, [data]);

  if (error) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          padding: 40,
        }}
      >
        <div
          style={{
            padding: '16px 20px',
            // Tint/border derived from the negative status TOKEN so the error
            // band tracks the active theme instead of a dark-only red literal.
            background: `color-mix(in srgb, ${V.statusNegative} 10%, transparent)`,
            border: `1px solid color-mix(in srgb, ${V.statusNegative} 30%, transparent)`,
            borderRadius: V.radiusMd,
            color: V.statusNegative,
          }}
        >
          {error}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          color: V.textSecondary,
        }}
      >
        No permission set data available
      </div>
    );
  }

  // Value-aware search: the granted permission WORDS an object carries, so a
  // query like "modify all", "create", or "view all fields" finds the objects
  // that grant them — not just object/field names. "edit" also matches "update"
  // (Setup's word for it). Only granted permissions contribute a word, so a
  // search never surfaces something the set doesn't actually grant.
  const objectGrantWords = (p: ObjectRow): string => {
    const w: string[] = [];
    if (p.create) w.push('create');
    if (p.read) w.push('read');
    if (p.edit) w.push('edit', 'update');
    if (p.del) w.push('delete');
    if (p.viewAll) w.push('view all');
    if (p.viewAllFields) w.push('view all fields');
    if (p.modifyAll) w.push('modify all');
    return w.join(' ');
  };
  const fieldGrantWords = (perm: PermissionSetFieldPerm): string => {
    const w: string[] = [];
    if (perm.readable) w.push('read');
    if (perm.editable) w.push('edit', 'update');
    return w.join(' ');
  };

  // Whether an Object Settings row matches a query — by object name, any nested
  // content (fields, record types, tab), OR the access it grants (object-level
  // CRUD, field read/edit, record-type / tab visibility). Shared by the
  // "Contains" chip count and the section's own filtering so they always agree.
  const objectRowMatches = (r: ObjectRow, needle: string): boolean => {
    const n = needle.trim().toLowerCase();
    if (!n) return true;
    const hit = (s: string) => s.toLowerCase().includes(n);
    return (
      hit(r.object) ||
      hit(objectGrantWords(r)) ||
      r.fields.some(
        (fd) => hit(fd.field) || hit(`${r.object}.${fd.field}`) || hit(fieldGrantWords(fd.perm))
      ) ||
      r.recordTypes.some((rt) => hit(rt.name) || hit(rt.visible ? 'visible' : 'hidden')) ||
      (!!r.tabVisibility && (hit('tab') || hit(r.tabVisibility)))
    );
  };

  // Count for each section, used by the header "Contains" row and per-section badges.
  const sectionCount = (key: PermissionSetSectionKey): number => {
    switch (key) {
      case 'objectPermissions':
        return objectRows.length;
      case 'fieldPermissions':
        return data.fieldPermissions.length;
      case 'tabSettings':
        return data.tabSettings.length;
      default:
        return enabledToggles[key]?.length ?? 0;
    }
  };

  // How many rows in a section match the active global query. Used to hide
  // sections with zero matches while searching, so the results read as a
  // focused list rather than a wall of "No matches" boxes.
  const globalMatchCount = (key: PermissionSetSectionKey): number => {
    if (!g) return sectionCount(key);
    const hit = (s: string) => s.toLowerCase().includes(g.toLowerCase());
    switch (key) {
      case 'objectPermissions':
        // An object counts as a match if its name matches OR any of its nested
        // content does (fields, record types, or tab), so a search for a field,
        // record type, or tab still surfaces the object it lives in.
        return objectRows.filter((r) => objectRowMatches(r, g)).length;
      case 'fieldPermissions':
        return data.fieldPermissions.filter((p) => hit(p.field)).length;
      case 'tabSettings':
        return data.tabSettings.filter((t) => hit(t.tab)).length;
      case 'userPermissions':
        // Match the shown friendly label OR the raw API name, mirroring the
        // section's own filter so the chip count agrees with the visible rows.
        return (enabledToggles.userPermissions ?? []).filter(
          (i) => hit(friendlyPermissionName(i.name)) || hit(i.name)
        ).length;
      default:
        return (enabledToggles[key] ?? []).filter((i) => hit(i.name)).length;
    }
  };

  const renderSection = (key: PermissionSetSectionKey) => {
    const title = SECTION_TITLES[key];
    const count = sectionCount(key);

    // Props every section variant shares: collapse wiring + the scroll ref.
    // A section is open unless the user has explicitly collapsed it. Starting a
    // search auto-expands everything once (see the effect below) so matches
    // aren't hidden — but after that the user's explicit collapse/expand wins,
    // so "Collapse all" still works while a query is active.
    const shell = {
      title,
      count,
      open: !collapsed[key],
      onToggle: () => toggleCollapsed(key),
      highlighted: highlightedKey === key,
      maxBodyHeight: 420,
      sectionRef: (el: HTMLDivElement | null) => {
        sectionRefs.current[key] = el;
      },
    };

    if (key === 'objectPermissions') {
      // "Object Settings" — each object bundles its object permissions with the
      // field-level security, record types, and tab visibility scoped to it.
      // A row matches if the object name OR any of its nested content matches,
      // so a search for a field / record type surfaces the object it lives in.
      const term = g;
      const filtered = objectRows.filter((r) => objectRowMatches(r, term));
      // Prune + highlight: while searching, an object whose OWN NAME matches is
      // itself the result, so show all its nested content; otherwise the object
      // only surfaced because a nested field/record-type/tab matched, so show
      // just the matching nested rows. Mirrors find-in-tree: a matching ancestor
      // reveals all descendants, else only matching descendants show.
      const t = term.toLowerCase();
      // The object itself is the result (→ show ALL its nested rows) when its
      // name OR its own object-level grant words match. Otherwise it only
      // surfaced via a nested row, so prune to the nested rows that match — by
      // name/qualified-name OR by the access they grant (field read/edit, RT/tab
      // visibility), matching the value-aware objectRowMatches above.
      const objSelfMatched = (p: ObjectRow) =>
        !t || p.object.toLowerCase().includes(t) || objectGrantWords(p).includes(t);
      const keepField = (p: ObjectRow, fd: { field: string; perm: PermissionSetFieldPerm }) =>
        !t ||
        objSelfMatched(p) ||
        fd.field.toLowerCase().includes(t) ||
        `${p.object}.${fd.field}`.toLowerCase().includes(t) ||
        fieldGrantWords(fd.perm).includes(t);
      const keepRt = (p: ObjectRow, rt: { name: string; visible: boolean }) =>
        !t ||
        objSelfMatched(p) ||
        rt.name.toLowerCase().includes(t) ||
        (rt.visible ? 'visible' : 'hidden').includes(t);
      const keepTab = (p: ObjectRow) =>
        !t ||
        objSelfMatched(p) ||
        'tab'.includes(t) ||
        (p.tabVisibility ?? '').toLowerCase().includes(t);
      // Sort after filtering. Object = alpha; boolean columns = granted-first
      // (desc) so the rows that matter for an audit float to the top.
      const boolCols: Record<string, (p: ObjectRow) => boolean> = {
        create: (p) => p.create,
        read: (p) => p.read,
        edit: (p) => p.edit,
        del: (p) => p.del,
        viewAll: (p) => p.viewAll,
        viewAllFields: (p) => p.viewAllFields,
        modifyAll: (p) => p.modifyAll,
      };
      const rows = [...filtered];
      if (sort) {
        const factor = sort.dir === 'asc' ? 1 : -1;
        if (sort.col === 'object') {
          rows.sort((a, b) => factor * a.object.localeCompare(b.object));
        } else {
          const get = boolCols[sort.col];
          if (get) rows.sort((a, b) => factor * (Number(get(a)) - Number(get(b))));
        }
      }
      const OBJ_COLS: { col: string; label: string; title: string }[] = [
        { col: 'create', label: 'Create', title: 'Create' },
        { col: 'read', label: 'Read', title: 'Read' },
        { col: 'edit', label: 'Edit', title: 'Edit' },
        { col: 'del', label: 'Delete', title: 'Delete' },
        { col: 'viewAll', label: 'View All', title: 'View All Records' },
        { col: 'modifyAll', label: 'Modify All', title: 'Modify All Records' },
        { col: 'viewAllFields', label: 'View All Fields', title: 'View All Fields' },
      ];
      // A muted tally of what's bundled under the object (fields / tab / record
      // types), shown inline beside the object name so the collapsed row
      // advertises its nested content at a glance.
      const scopedSummary = (p: ObjectRow): string => {
        const parts: string[] = [];
        if (p.fields.length)
          parts.push(`${p.fields.length} ${p.fields.length === 1 ? 'field' : 'fields'}`);
        if (p.tabVisibility) parts.push('1 tab');
        if (p.recordTypes.length)
          parts.push(
            `${p.recordTypes.length} ${p.recordTypes.length === 1 ? 'record type' : 'record types'}`
          );
        return parts.join(' · ');
      };
      // Sticky object-row positioning: the object row pins just below the sticky
      // header while its nested field/RT/tab rows scroll, so you always know which
      // object you're inside (even when hundreds of fields scroll past). The sticky
      // offset must equal the header's height (both live in the same ScrollBody
      // scroll container); we use the MEASURED header height (objHeaderH) rather
      // than a hardcoded guess, since a wrong offset leaves a sliver of the
      // scrolling row peeking through the gap.
      //
      // The offset MUST be an integer: a fractional sticky `top` makes Chromium
      // (the VS Code webview) re-composite the sticky layer every scroll frame,
      // which — across hundreds of object rows — is visibly janky. `Math.floor`
      // keeps it whole AND ≤ the true header height, so the object row tucks just
      // under the header rather than leaving a gap; the header's higher z-index
      // (2 vs 1) then paints over that hairline overlap, so no gap shows either.
      const objTdSticky: React.CSSProperties = {
        position: 'sticky',
        top: Math.floor(objHeaderH),
        backgroundColor: V.bgSurface,
        zIndex: 1,
      };
      return (
        <Section key={key} {...shell}>
          {/* Horizontal-scroll fallback: the tick columns are sized to their
              headers, so below OBJECT_TABLE_MIN_WIDTH the section body (ScrollBody,
              which is overflow:auto on both axes) scrolls sideways instead of
              wrapping headers or crushing the Object column. Using ScrollBody's own
              scroller — rather than a nested one here — keeps the sticky <thead>
              anchored to the scroll container so it stays pinned on vertical scroll. */}
          <table
            style={{
              width: '100%',
              minWidth: OBJECT_TABLE_MIN_WIDTH,
              borderCollapse: 'collapse',
              tableLayout: 'fixed',
            }}
          >
            <colgroup>
              {/* Object col flexes (with a floor); each tick col has a fixed
                  width so the flex-based nested rows mirror them exactly. */}
              <col style={{ minWidth: OBJECT_COL_MIN }} />
              {OBJ_COLS.map((c) => (
                <col key={c.col} style={{ width: OBJ_COL_WIDTHS[c.col] }} />
              ))}
            </colgroup>
            <thead>
              {/* Header z-index sits ABOVE the sticky object rows (z:1) so the
                  0.5px overlap where an object row tucks under the header border
                  is painted by the header, never by a scrolling field row. */}
              <tr ref={objHeadRefCb}>
                <SortableTh
                  label="Object"
                  active={sort?.col === 'object'}
                  dir={sort?.dir}
                  onClick={() => toggleSort('object')}
                  style={{ ...thStyle, zIndex: 2 }}
                />
                {OBJ_COLS.map((c) => (
                  <SortableTh
                    key={c.col}
                    label={c.label}
                    title={c.title}
                    active={sort?.col === c.col}
                    dir={sort?.dir}
                    onClick={() => toggleSort(c.col)}
                    style={{ ...thCenter, zIndex: 2 }}
                    center
                  />
                ))}
              </tr>
            </thead>
            {rows.length === 0 ? (
              <tbody>
                <EmptyRow colSpan={8} text={g ? 'No matches' : 'None granted'} />
              </tbody>
            ) : (
              rows.map((p, rowIdx) => {
                const hasNested =
                  p.fields.length > 0 || p.recordTypes.length > 0 || !!p.tabVisibility;
                // While searching, matching objects DEFAULT to open so their
                // nested content is visible — but an explicit per-object toggle
                // still wins, so a matched row can be collapsed. Absent a stored
                // choice, fall back to the search default (open) or the plain
                // per-object toggle (closed).
                const searching = !!g;
                const stored = expandedObjects[p.object];
                const expanded = hasNested && (stored ?? searching);
                const isLast = rowIdx === rows.length - 1;
                // Only an EXPANDED object needs to pin — it's the one whose
                // nested rows scroll underneath. A collapsed row has nothing of
                // its own scrolling past, so making it sticky is pure cost: the
                // browser re-evaluates every sticky cell on each scroll frame,
                // and at hundreds of objects × 8 cells that stutters. So we apply
                // the sticky style only while expanded; collapsed rows are static.
                const objCellSticky = expanded ? objTdSticky : undefined;
                // One <tbody> per object: the object row sticks until its own
                // nested rows have scrolled past, then the next object takes over.
                return (
                  <tbody key={p.object}>
                    <tr
                      onClick={hasNested ? () => toggleObject(p.object, expanded) : undefined}
                      style={{
                        // When expanded, the detail group below carries the
                        // divider; keeping this one too would double the line.
                        // The last collapsed row also drops it so it doesn't
                        // double against the section's rounded bottom edge.
                        borderBottom: expanded || isLast ? 'none' : `1px solid ${V.separator}`,
                        cursor: hasNested ? 'pointer' : 'default',
                      }}
                    >
                      <td style={{ ...tdName, ...objCellSticky }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          {/* Chevron only when there's nested content to reveal;
                              otherwise a spacer keeps object names aligned. */}
                          <span
                            style={{ display: 'inline-flex', width: 14, color: V.textSecondary }}
                          >
                            {hasNested && (
                              <ChevronRight
                                size={14}
                                style={{
                                  transition: 'transform 240ms cubic-bezier(0.4, 0, 0.2, 1)',
                                  transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)',
                                }}
                              />
                            )}
                          </span>
                          <span style={{ color: p.synthetic ? V.textSecondary : V.textPrimary }}>
                            <Highlight text={p.object} term={term} />
                          </span>
                          {/* Scoped-content summary rides beside the name (like
                              the field count in Option 2) so the COLLAPSED row
                              advertises what's bundled under it without a
                              dedicated column. Once expanded, it disappears —
                              each subgroup header then carries its own count,
                              so the tally isn't shown twice. */}
                          {!expanded && scopedSummary(p) && (
                            <span
                              style={{
                                fontFamily: FONT,
                                fontSize: V.fontSizeXs,
                                color: V.textMuted,
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {scopedSummary(p)}
                            </span>
                          )}
                        </span>
                      </td>
                      <td style={{ ...tdCenter, ...objCellSticky }}>
                        <Bool value={p.create} />
                      </td>
                      <td style={{ ...tdCenter, ...objCellSticky }}>
                        <Bool value={p.read} />
                      </td>
                      <td style={{ ...tdCenter, ...objCellSticky }}>
                        <Bool value={p.edit} />
                      </td>
                      <td style={{ ...tdCenter, ...objCellSticky }}>
                        <Bool value={p.del} />
                      </td>
                      <td style={{ ...tdCenter, ...objCellSticky }}>
                        <Bool value={p.viewAll} />
                      </td>
                      <td style={{ ...tdCenter, ...objCellSticky }}>
                        <Bool value={p.modifyAll} />
                      </td>
                      <td style={{ ...tdCenter, ...objCellSticky }}>
                        <Bool value={p.viewAllFields} />
                      </td>
                    </tr>
                    {/* Nested detail — field-level security, record types, and
                        tab visibility, each its own accordion subgroup. Lives in
                        ONE spanning cell as flex rows (not a table) so the whole
                        block can height-animate; the flex column widths mirror
                        the object table's fixed columns, so ticks still land
                        under their headings. Stays mounted whenever the object
                        has nested content, so the L1 (object) reveal eases both
                        ways; each subgroup wraps in its own L2 collapse. */}
                    {hasNested && (
                      <tr>
                        <td colSpan={8} style={{ padding: 0, backgroundColor: V.bgElevated }}>
                          <Collapse open={expanded}>
                            <div
                              style={{ borderBottom: isLast ? 'none' : `1px solid ${V.separator}` }}
                            >
                              {(() => {
                                // While searching, keep only the nested rows that
                                // match (unless the object name itself matched);
                                // the counts + highlight then reflect the results.
                                const shownFields = p.fields.filter((fd) => keepField(p, fd));
                                const shownRts = p.recordTypes.filter((rt) => keepRt(p, rt));
                                const shownTab =
                                  p.tabVisibility && keepTab(p) ? p.tabVisibility : undefined;
                                return (
                                  <>
                                    {shownFields.length > 0 &&
                                      (() => {
                                        const gKey = `${p.object}:fls`;
                                        const gOpen = !collapsedSubgroups[gKey];
                                        return (
                                          <>
                                            <SubgroupHeader
                                              label="Field Permissions"
                                              count={shownFields.length}
                                              open={gOpen}
                                              onToggle={() => toggleSubgroup(p.object, 'fls')}
                                            />
                                            <Collapse open={gOpen}>
                                              {shownFields.map(({ field, perm }, i) => (
                                                <NestedFieldRow
                                                  key={field}
                                                  name={field}
                                                  mono
                                                  ticks={flsTicks(perm.readable, perm.editable)}
                                                  divider={i > 0}
                                                  term={term}
                                                />
                                              ))}
                                            </Collapse>
                                          </>
                                        );
                                      })()}
                                    {/* Tab before record types so the expanded
                                        subgroups follow the same order as the
                                        collapsed summary (fields · tab · record
                                        types). */}
                                    {shownTab &&
                                      (() => {
                                        const gKey = `${p.object}:tab`;
                                        const gOpen = !collapsedSubgroups[gKey];
                                        return (
                                          <>
                                            <SubgroupHeader
                                              label="Tab Settings"
                                              count={1}
                                              open={gOpen}
                                              onToggle={() => toggleSubgroup(p.object, 'tab')}
                                            />
                                            <Collapse open={gOpen}>
                                              <NestedVisibilityRow
                                                name={p.object}
                                                mono
                                                label={shownTab}
                                                divider={false}
                                                term={term}
                                              />
                                            </Collapse>
                                          </>
                                        );
                                      })()}
                                    {shownRts.length > 0 &&
                                      (() => {
                                        const gKey = `${p.object}:recordTypes`;
                                        const gOpen = !collapsedSubgroups[gKey];
                                        return (
                                          <>
                                            <SubgroupHeader
                                              label="Record Types"
                                              count={shownRts.length}
                                              open={gOpen}
                                              onToggle={() =>
                                                toggleSubgroup(p.object, 'recordTypes')
                                              }
                                            />
                                            <Collapse open={gOpen}>
                                              {shownRts.map((rt, i) => (
                                                <NestedVisibilityRow
                                                  key={rt.name}
                                                  name={rt.name}
                                                  mono
                                                  label={rt.visible ? 'Visible' : 'Hidden'}
                                                  divider={i > 0}
                                                  term={term}
                                                />
                                              ))}
                                            </Collapse>
                                          </>
                                        );
                                      })()}
                                  </>
                                );
                              })()}
                            </div>
                          </Collapse>
                        </td>
                      </tr>
                    )}
                  </tbody>
                );
              })
            )}
          </table>
        </Section>
      );
    }

    // Note: `tabSettings` and `recordTypeVisibilities` no longer render as
    // their own sections — they fold into each object's "Object Settings" row
    // above (SECTION_DISPLAY_ORDER omits them), matching Salesforce Setup.

    // Remaining sections are simple name lists (apex, pages,
    // system perms, custom perms, apps) — shown enabled-only. System permissions
    // lead with a human-readable label (PM feedback) rather than the raw
    // `Permissions*` API token, with the API name trailing in parens. Every list
    // renders in mono (tdName) so the section reads consistently. User perms still
    // match search on BOTH the friendly label and the API name so a search for
    // either finds the row.
    const isUserPerms = key === 'userPermissions';
    const display = (name: string) => (isUserPerms ? friendlyPermissionName(name) : name);
    const items = (enabledToggles[key] ?? []).filter((i) =>
      isUserPerms ? match(`${friendlyPermissionName(i.name)} ${i.name}`) : match(i.name)
    );
    return (
      <Section key={key} {...shell}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          {/* No column header: a single-column name list sits directly under its
              section title (e.g. "Apex Class" under "Apex Class Access"), so a
              header would only restate the title. Multi-column sections (Object
              Settings, Tabs, Record Types) keep their headers since those name
              distinct columns. */}
          <tbody>
            {items.length === 0 ? (
              <EmptyRow colSpan={1} text={g ? 'No matches' : 'None granted'} />
            ) : (
              items.map((i) => (
                <tr key={i.name} style={{ borderBottom: `1px solid ${V.separator}` }}>
                  <td style={tdName}>
                    <Highlight text={display(i.name)} term={g} />
                    {isUserPerms && friendlyPermissionName(i.name) !== i.name && (
                      <span
                        style={{
                          marginLeft: V.spacingSm,
                          color: V.textSecondary,
                          fontFamily: V.fontFamilyMono,
                          fontSize: V.fontSizeSm,
                        }}
                      >
                        (<Highlight text={i.name} term={g} />)
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Section>
    );
  };

  // Sections that actually have entries, in the canonical display order (not
  // the source XML order — see SECTION_DISPLAY_ORDER).
  const allSections = SECTION_DISPLAY_ORDER.map((key) => ({
    key,
    count: sectionCount(key),
    shown: globalMatchCount(key),
  })).filter((s) => s.count > 0);

  // "Contains" is the overview's table of contents — a stable map of what the
  // file holds, so it lists EVERY non-empty section at its full count and does
  // NOT shrink while searching. (The sections rendered below still narrow to
  // matches; the TOC just stays a fixed reference you can always jump from.)
  const containsChips = allSections;

  // The sections actually rendered below. While a global query is active, drop
  // those with no matching rows so the results read as a focused list rather
  // than a wall of "No matches" boxes.
  const orderedSections = allSections.filter((s) => !g || s.shown > 0);
  // Keys currently rendered, so a "Contains" chip for a section hidden by the
  // active search clears the query first (below) instead of a dead scroll.
  const renderedKeys = new Set(orderedSections.map((s) => s.key));

  // "Collapse all / Expand all" over the visible sections. All-collapsed when
  // every visible section is explicitly collapsed; the button then expands all.
  const allCollapsed = orderedSections.length > 0 && orderedSections.every((s) => collapsed[s.key]);
  const toggleAllSections = () =>
    setCollapsed((c) => {
      const next = { ...c };
      for (const s of orderedSections) next[s.key] = !allCollapsed;
      return next;
    });

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        backgroundColor: V.bgPrimary,
        fontFamily: FONT,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* Floating "Go to top" pill — top-center, appears once scrolled past a
          screenful and fades out at the top. Matches the DrilldownBackButton
          FAB language (panel bg + border + shadow, small icon + label). */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: '50%',
          transform: `translateX(-50%) translateY(${showGoToTop ? 0 : -12}px)`,
          zIndex: 45,
          pointerEvents: showGoToTop ? 'auto' : 'none',
          opacity: showGoToTop ? 1 : 0,
          transition: 'opacity 200ms ease, transform 200ms ease',
        }}
      >
        <button
          type="button"
          onClick={scrollToTop}
          title="Go to top"
          aria-label="Go to top"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            height: 36,
            padding: '0 14px',
            borderRadius: V.radiusFull,
            border: `1px solid ${V.borderDefault}`,
            backgroundColor: V.panelBg,
            boxShadow: V.panelShadow,
            color: V.textPrimary,
            cursor: 'pointer',
            fontSize: 12,
            fontWeight: 600,
            fontFamily: FONT,
          }}
        >
          <ArrowUp size={14} />
          Go to top
        </button>
      </div>
      <div
        ref={scrollContainerRef}
        style={{ flex: '1 1 0', overflow: 'auto', padding: V.spacingLg, minHeight: 0 }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: V.spacingLg,
            maxWidth: 1400,
            margin: '0 auto',
          }}
        >
          {/* Overview card */}
          <div
            style={{
              border: `1px solid ${V.borderDefault}`,
              borderRadius: V.radiusLg,
              backgroundColor: V.bgSurface,
              padding: V.spacingLg,
            }}
          >
            {/* Type eyebrow above the name — the Setup/record-page convention of
                type-above-title. The name (h2) stays the admin's proper noun; the
                type is a constant kicker, not folded into the name (which would
                double up on sets literally named "... Permission Set"). The
                license rides the far right of this same row: it's a single
                standalone fact, so an inline "label: value" pair reads lighter
                than a stacked block, and pinning it opposite the eyebrow keeps
                the card header to one tidy line. */}
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: V.spacingMd,
                marginBottom: 4,
              }}
            >
              <div
                style={{
                  fontSize: V.fontSizeXs,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: 0.6,
                  color: V.textMuted,
                }}
              >
                Permission Set
              </div>
              {data.license && (
                <div style={{ fontSize: V.fontSizeSm, whiteSpace: 'nowrap' }}>
                  <span style={{ color: V.textMuted }}>License:</span>{' '}
                  <span style={{ color: V.textSecondary }}>{data.license}</span>
                </div>
              )}
            </div>
            {/* Name + the session-activation chip on one line. The chip rides
                beside the title because session activation reframes every grant
                below it — keeping it at eye level with the name (rather than in
                its own block) makes that condition read as a property OF this
                set. The visible label is just the condition; the consequence and
                full explanation live in the info bubble to keep the line clean. */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: V.spacingMd,
                flexWrap: 'wrap',
                margin: `0 0 ${V.spacingSm}px`,
              }}
            >
              <h2
                style={{ margin: 0, fontSize: V.fontSize2xl, fontWeight: 700, color: V.textBright }}
              >
                {data.label || fileName}
              </h2>
              {data.hasActivationRequired && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '4px 10px',
                    backgroundColor: V.bgElevated,
                    border: `1px solid ${V.statusWarning}`,
                    borderRadius: V.radiusFull,
                    fontSize: V.fontSizeSm,
                    color: V.textSecondary,
                    whiteSpace: 'nowrap',
                  }}
                >
                  Session activation required
                  <InfoPopover
                    openOnHover
                    label="More about session activation"
                    text="Grants are dormant until activated. This is a session-based permission set: its permissions require an active session and don't take effect on assignment alone. A session must activate the set (programmatically via Apex or Flow), and access ends when the session ends."
                  />
                </span>
              )}
            </div>
            {data.description && (
              <p
                style={{
                  margin: `0 0 ${V.spacingLg}px`,
                  fontSize: V.fontSizeMd,
                  color: V.textSecondary,
                  lineHeight: 1.5,
                  maxWidth: 900,
                }}
              >
                {data.description}
              </p>
            )}

            {/* Contains — clickable chips jump to each section. */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: V.spacingSm,
                marginBottom: V.spacingSm,
              }}
            >
              <span style={{ fontSize: V.fontSizeMd, fontWeight: 700, color: V.textBright }}>
                Contains
              </span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: V.spacingSm }}>
              {containsChips.map(({ key, count }) => (
                <ContainsChip
                  key={key}
                  count={count}
                  label={SECTION_TITLES[key]}
                  onClick={() => {
                    // If the active search has filtered this section out of the
                    // render below, clear the query first so the jump lands on
                    // a real section rather than a nonexistent one.
                    if (g && !renderedKeys.has(key)) setGlobalQuery('');
                    scrollToSection(key);
                  }}
                />
              ))}
            </div>
          </div>

          {/* Toolbar — global search (narrows every section at once) on the
              left, collapse-all on the right. Pulled out of the overview card so
              it sits between the summary and the sections it acts on. */}
          <div
            style={{ display: 'flex', alignItems: 'center', gap: V.spacingMd, flexWrap: 'wrap' }}
          >
            <CollapsibleSearch value={globalQuery} onChange={setGlobalQuery} alwaysExpanded />
            <button
              type="button"
              onClick={toggleAllSections}
              style={{
                marginLeft: 'auto',
                background: 'none',
                border: 'none',
                color: V.interactivePrimary,
                cursor: 'pointer',
                fontSize: V.fontSizeSm,
                fontFamily: FONT,
                padding: 0,
              }}
            >
              {allCollapsed ? 'Expand all' : 'Collapse all'}
            </button>
          </div>

          {/* Sections in a fixed, security-weighted order (SECTION_DISPLAY_ORDER)
              so every permission set reads the same way regardless of how the
              source file happened to order its blocks. */}
          {orderedSections.length === 0 ? (
            <div
              style={{
                padding: V.spacingXl,
                textAlign: 'center',
                color: V.textMuted,
                fontStyle: 'italic',
                fontSize: V.fontSizeSm,
                border: `1px solid ${V.borderDefault}`,
                borderRadius: V.radiusLg,
                backgroundColor: V.bgSurface,
              }}
            >
              No permissions match “{g}”.
            </div>
          ) : (
            orderedSections.map(({ key }) => renderSection(key))
          )}

          {/* Tabs / record types that didn't key to any object (e.g. VF-page or
              web tabs, or record types whose object has no other grants). Kept
              visible in their own section rather than silently dropped so the
              view stays an honest, complete picture of the file. Hidden while a
              global search is active so results stay focused. */}
          {!g && orphanTabs.length > 0 && (
            <Section
              title="Other Tabs"
              count={orphanTabs.length}
              open
              onToggle={() => {}}
              maxBodyHeight={320}
            >
              {/* No header: like the nested tabs/record types under an object,
                  each row carries its visibility as an inline chip next to the
                  name (see InlineVisibilityRow), so a "Tab | Visibility" header
                  would only restate the section title. */}
              {orphanTabs.map((t, i) => (
                <InlineVisibilityRow
                  key={t.tab}
                  name={t.tab}
                  value={t.visibility}
                  divider={i > 0}
                />
              ))}
            </Section>
          )}
          {!g && orphanRecordTypes.length > 0 && (
            <Section
              title="Other Record Types"
              count={orphanRecordTypes.length}
              open
              onToggle={() => {}}
              maxBodyHeight={320}
            >
              {orphanRecordTypes.map((rt, i) => (
                <InlineVisibilityRow
                  key={`${rt.object}.${rt.name}`}
                  name={`${rt.object}.${rt.name}`}
                  value={rt.visible ? 'Visible' : 'Hidden'}
                  divider={i > 0}
                />
              ))}
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
