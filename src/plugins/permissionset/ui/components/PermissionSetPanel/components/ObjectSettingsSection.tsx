/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { t } from '../../../i18n';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from './icons';
import { VSCODE_TOKENS as V } from '../vscode-tokens';
import {
  FONT,
  OBJ_COL_WIDTHS,
  OBJECT_COL_MIN,
  OBJECT_TABLE_MIN_WIDTH,
} from '../constants';
import { flsTicks } from '../helpers';
import { thStyle, thCenter, tdName, tdCenter } from '../styles';
import type { ObjectRow } from '../permissionset-types';
import { Section } from './Section';
import { SortableTh } from './SortableTh';
import { EmptyRow } from './EmptyRow';
import { Bool } from './Bool';
import { Highlight } from './Highlight';
import { Collapse } from './Collapse';
import { SubgroupHeader } from './SubgroupHeader';
import { NestedFieldRow } from './NestedFieldRow';
import { NestedVisibilityRow } from './NestedVisibilityRow';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';
import {
  objectPermissionNodeId,
  fieldPermissionNodeId,
  tabSettingNodeId,
  recordTypeVisibilityNodeId,
} from '../../../../permissionsetSelectionGraph';

interface ObjectSettingsSectionProps {
  sectionKey: string;
  /**
   * The permission-set api name — roots every vibe-edit node id. Used to
   * compute the `data-mv-id` for each object row and its nested field / tab /
   * record-type rows so they match the ids the parser emitted.
   */
  psApiName: string;
  /** Already filtered by the parent using the shared `objectRowMatchesLower`. */
  objectRows: ObjectRow[];
  globalQuery: string;
  /** Lowercased trimmed query — precomputed by parent so we don't re-lowercase per row. */
  globalQueryLower: string;
  sort: { col: string; dir: 'asc' | 'desc' } | null;
  toggleSort: (col: string) => void;
  expandedObjects: Record<string, boolean>;
  toggleObject: (object: string, current: boolean) => void;
  collapsedSubgroups: Record<string, boolean>;
  toggleSubgroup: (objectKey: string, group: string) => void;
  open: boolean;
  onToggle: () => void;
  highlighted: boolean;
  sectionRef: (el: HTMLDivElement | null) => void;
  title: string;
  count: number;
  maxBodyHeight: number;
}

const objCols = (): { col: string; label: string; title: string }[] => [
  { col: 'create', label: t('col.create'), title: t('col.create') },
  { col: 'read', label: t('col.read'), title: t('col.read') },
  { col: 'edit', label: t('col.edit'), title: t('col.edit') },
  { col: 'del', label: t('col.delete'), title: t('col.delete') },
  { col: 'viewAll', label: t('col.viewAll'), title: t('col.viewAllRecords') },
  { col: 'modifyAll', label: t('col.modifyAll'), title: t('col.modifyAllRecords') },
  { col: 'viewAllFields', label: t('col.viewAllFields'), title: t('col.viewAllFields') },
];

const BOOL_COLS: Record<string, (p: ObjectRow) => boolean> = {
  create: (p) => p.create,
  read: (p) => p.read,
  edit: (p) => p.edit,
  del: (p) => p.del,
  viewAll: (p) => p.viewAll,
  viewAllFields: (p) => p.viewAllFields,
  modifyAll: (p) => p.modifyAll,
};

/**
 * "Object Settings" — each object bundles its object permissions with the
 * field-level security, record types, and tab visibility scoped to it. A row
 * matches if the object name OR any of its nested content matches, so a search
 * for a field / record type surfaces the object it lives in.
 */
export function ObjectSettingsSection({
  sectionKey,
  psApiName,
  objectRows,
  globalQuery: g,
  globalQueryLower: gq,
  sort,
  toggleSort,
  expandedObjects,
  toggleObject,
  collapsedSubgroups,
  toggleSubgroup,
  open,
  onToggle,
  highlighted,
  sectionRef,
  title,
  count,
  maxBodyHeight,
}: ObjectSettingsSectionProps) {
  const reducedMotion = usePrefersReducedMotion();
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [objHeaderH]);

  // Sort after filtering (rows arrive already filtered by the parent). Object =
  // alpha; boolean columns = granted-first (desc) so the rows that matter for an
  // audit float to the top. Memoized so unrelated re-renders (scroll, expand
  // toggles) don't recopy + resort the array.
  const rows = useMemo(() => {
    if (!sort) return objectRows;
    const next = objectRows.slice();
    const factor = sort.dir === 'asc' ? 1 : -1;
    if (sort.col === 'object') {
      // localeCompare replaced with a plain `<` comparator — object API names
      // are ASCII and don't need locale-aware collation (localeCompare is ~5×
      // slower on 5k rows).
      next.sort((a, b) => {
        if (a.object === b.object) return 0;
        return factor * (a.object < b.object ? -1 : 1);
      });
    } else {
      const get = BOOL_COLS[sort.col];
      if (get) next.sort((a, b) => factor * (Number(get(a)) - Number(get(b))));
    }
    return next;
  }, [objectRows, sort]);

  // Prune + highlight: while searching, an object whose OWN NAME matches is
  // itself the result, so show all its nested content; otherwise the object
  // only surfaced because a nested field/record-type/tab matched, so show
  // just the matching nested rows. Mirrors find-in-tree: a matching ancestor
  // reveals all descendants, else only matching descendants show.
  //
  // All fields use precomputed lowercased strings so a keystroke does one
  // `indexOf` per nested row instead of a fresh `toLowerCase` allocation.
  const objSelfMatched = (p: ObjectRow): boolean =>
    !gq || p.objectLower.includes(gq) || p.grantWordsLower.includes(gq);
  const keepField = (p: ObjectRow, fd: ObjectRow['fields'][number]): boolean =>
    !gq ||
    objSelfMatched(p) ||
    fd.fieldLower.includes(gq) ||
    fd.qualifiedLower.includes(gq) ||
    fd.grantWordsLower.includes(gq);
  const keepRt = (p: ObjectRow, rt: ObjectRow['recordTypes'][number]): boolean =>
    !gq || objSelfMatched(p) || rt.nameLower.includes(gq) || rt.visibilityLower.includes(gq);
  const keepTab = (p: ObjectRow): boolean =>
    !gq ||
    objSelfMatched(p) ||
    'tab'.includes(gq) ||
    (p.tabVisibility ?? '').toLowerCase().includes(gq);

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
  // header while its nested field/RT/tab rows scroll. When the header's real
  // height is fractional (e.g. 36.5px on scaled displays), `Math.floor` leaves
  // a subpixel seam through which a scrolling nested row's translucent grey
  // overlay bleeds; force a 1px overlap in that case only. On integer heights
  // we align flush so we don't shift the row up by a pixel on every render.
  const flooredHeaderH = Math.floor(objHeaderH);
  const hasFractionalHeader = objHeaderH - flooredHeaderH > 0;
  const objTdSticky: React.CSSProperties = {
    position: 'sticky',
    top: Math.max(0, hasFractionalHeader ? flooredHeaderH - 1 : flooredHeaderH),
    backgroundColor: V.bgSurface,
    zIndex: 1,
  };

  return (
    <Section
      key={sectionKey}
      title={title}
      count={count}
      open={open}
      onToggle={onToggle}
      sectionRef={sectionRef}
      highlighted={highlighted}
      maxBodyHeight={maxBodyHeight}
    >
      {/* Horizontal-scroll fallback: below OBJECT_TABLE_MIN_WIDTH the section
          body (ScrollBody) scrolls sideways instead of wrapping headers. */}
      <table
        style={{
          width: '100%',
          minWidth: OBJECT_TABLE_MIN_WIDTH,
          borderCollapse: 'collapse',
          tableLayout: 'fixed',
        }}
      >
        <colgroup>
          {/* No width on the Object col: with `table-layout: fixed` + `width:
              100%`, extra container space gets distributed across ALL columns
              proportionally, which drifted the tick columns wider than their
              declared `TICK_COL_WIDTHS` and misaligned the nested flex rows'
              ticks under later headers. Leaving Object as `auto` makes it
              absorb all leftover space, pinning every tick column at its
              exact declared width. `<table minWidth={OBJECT_TABLE_MIN_WIDTH}>`
              still enforces the horizontal-scroll floor on narrow panels. */}
          <col />
          {objCols().map((c) => (
            <col key={c.col} style={{ width: OBJ_COL_WIDTHS[c.col] }} />
          ))}
        </colgroup>
        <thead>
          <tr ref={objHeadRefCb}>
            <SortableTh
              label={t('col.object')}
              active={sort?.col === 'object'}
              dir={sort?.dir}
              onClick={() => toggleSort('object')}
              style={{ ...thStyle, zIndex: 2 }}
            />
            {objCols().map((c) => (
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
            <EmptyRow colSpan={8} text={g ? t('state.noMatches') : t('state.noneGranted')} />
          </tbody>
        ) : (
          rows.map((p, rowIdx) => {
            const hasNested =
              p.fields.length > 0 || p.recordTypes.length > 0 || !!p.tabVisibility;
            // While searching, matching objects DEFAULT to open so their
            // nested content is visible — but an explicit per-object toggle
            // still wins, so a matched row can be collapsed.
            const searching = !!g;
            const stored = expandedObjects[p.object];
            const expanded = hasNested && (stored ?? searching);
            const isLast = rowIdx === rows.length - 1;
            // Only an EXPANDED object needs to pin — a collapsed row has
            // nothing scrolling past, so sticky is pure cost.
            const objCellSticky = expanded ? objTdSticky : undefined;
            // Keyed by object API name (always ASCII identifier chars) rather
            // than row index — sorting reorders rows without invalidating the
            // aria-controls target, and the id stays a stable per-object handle.
            const nestedBodyId = `object-nested-${sectionKey}-${p.object}`;
            const toggleThisObject = () => toggleObject(p.object, expanded);
            const nameContent = (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span
                  aria-hidden="true"
                  style={{ display: 'inline-flex', width: 14, color: V.textSecondary }}
                >
                  {hasNested && (
                    <ChevronRight
                      size={14}
                      style={{
                        transition: reducedMotion
                          ? 'none'
                          : 'transform 240ms cubic-bezier(0.4, 0, 0.2, 1)',
                        transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)',
                      }}
                    />
                  )}
                </span>
                <span
                  style={{
                    color: p.synthetic ? V.textSecondary : V.textPrimary,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Highlight text={p.object} term={g} />
                </span>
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
            );
            return (
              <tbody key={p.object}>
                <tr
                  // vibe-edit: the object row is a selectable objectPermission
                  // node (real or synthetic). The id matches what the parser
                  // emitted for this object under this permission set.
                  data-mv-id={objectPermissionNodeId(psApiName, p.object)}
                  style={{
                    borderBottom: expanded || isLast ? 'none' : `1px solid ${V.separator}`,
                  }}
                >
                  <td style={{ ...tdName, ...objCellSticky }}>
                    {hasNested ? (
                      // A native `<button>` in the name cell gives us the
                      // disclosure semantics AT users need (aria-expanded /
                      // aria-controls announced reliably; default focus ring
                      // from the platform) while the surrounding `<tr>` keeps
                      // its `row` semantics — so JAWS/NVDA still announce
                      // column headers ("Read", "Edit", …) when navigating
                      // the CRUD cells with table shortcuts.
                      <button
                        type="button"
                        onClick={toggleThisObject}
                        aria-expanded={expanded}
                        aria-controls={nestedBodyId}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: 0,
                          margin: 0,
                          background: 'none',
                          border: 'none',
                          font: 'inherit',
                          color: 'inherit',
                          textAlign: 'left',
                          cursor: 'pointer',
                        }}
                      >
                        {nameContent}
                      </button>
                    ) : (
                      nameContent
                    )}
                  </td>
                  {/* No columnLabel: the `<tr>` is a normal table row and each
                      `<th scope="col">` already provides the column context AT
                      users need. The Bool announces just "Granted" / "Not
                      granted" — Salesforce Setup convention. */}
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
                {hasNested && (
                  <ObjectNestedRow
                    open={expanded}
                    p={p}
                    psApiName={psApiName}
                    isLast={isLast}
                    nestedBodyId={nestedBodyId}
                    term={g}
                    keepField={keepField}
                    keepRt={keepRt}
                    keepTab={keepTab}
                    collapsedSubgroups={collapsedSubgroups}
                    toggleSubgroup={toggleSubgroup}
                  />
                )}
              </tbody>
            );
          })
        )}
      </table>
    </Section>
  );
}

/**
 * Nested-content row for a single expanded object. Lazily mounted on first
 * expand — a permission set with 500 collapsed objects never carries 500 hidden
 * nested trees. Once mounted, stays in the tree so the CSS-grid collapse tween
 * eases BOTH open and close (unmounting on collapse would make closing snap
 * instantly, breaking symmetry with the section-level accordion above).
 */
function ObjectNestedRow({
  open,
  p,
  psApiName,
  isLast,
  nestedBodyId,
  term,
  keepField,
  keepRt,
  keepTab,
  collapsedSubgroups,
  toggleSubgroup,
}: {
  open: boolean;
  p: ObjectRow;
  psApiName: string;
  isLast: boolean;
  nestedBodyId: string;
  term: string;
  keepField: (p: ObjectRow, fd: ObjectRow['fields'][number]) => boolean;
  keepRt: (p: ObjectRow, rt: ObjectRow['recordTypes'][number]) => boolean;
  keepTab: (p: ObjectRow) => boolean;
  collapsedSubgroups: Record<string, boolean>;
  toggleSubgroup: (objectKey: string, group: string) => void;
}) {
  // Lazy-mount: don't render nested content until the object opens once.
  // After that, keep mounted so the close-direction tween plays out. Rendering
  // an empty row while never-opened preserves the perf story for large PSs.
  const [everOpen, setEverOpen] = useState(open);
  // On the FIRST mount after opening, render `<Collapse open={false}>` for one
  // frame so the CSS grid starts at `0fr`, then flip to the prop's `open` so
  // it tweens to `1fr`. Without this, the first-ever expand snaps open — the
  // Collapse would mount directly at `1fr` with no prior state to animate from.
  // Subsequent open/close cycles stay smooth because the Collapse persists.
  const [firstFrame, setFirstFrame] = useState(true);
  useEffect(() => {
    if (open && !everOpen) setEverOpen(true);
  }, [open, everOpen]);
  useEffect(() => {
    if (!everOpen || !firstFrame) return;
    // rAF ensures the initial `0fr` render commits before we flip to `open`.
    const raf = requestAnimationFrame(() => setFirstFrame(false));
    return () => cancelAnimationFrame(raf);
  }, [everOpen, firstFrame]);
  if (!everOpen) return null;
  const collapseOpen = firstFrame ? false : open;
  // Empty-string term short-circuits per-row filtering — reuse the source
  // arrays directly to skip an allocation per object.
  const shownFields = term ? p.fields.filter((fd) => keepField(p, fd)) : p.fields;
  const shownRts = term ? p.recordTypes.filter((rt) => keepRt(p, rt)) : p.recordTypes;
  const shownTab = p.tabVisibility && (term ? keepTab(p) : true) ? p.tabVisibility : undefined;

  const flsBodyId = `${nestedBodyId}-fls`;
  const flsHeaderId = `${flsBodyId}-header`;
  const flsOpen = !collapsedSubgroups[`${p.object}:fls`];

  const tabBodyId = `${nestedBodyId}-tab`;
  const tabHeaderId = `${tabBodyId}-header`;
  const tabOpen = !collapsedSubgroups[`${p.object}:tab`];

  const rtBodyId = `${nestedBodyId}-recordTypes`;
  const rtHeaderId = `${rtBodyId}-header`;
  const rtOpen = !collapsedSubgroups[`${p.object}:recordTypes`];

  return (
    <tr>
      <td
        colSpan={8}
        style={{
          padding: 0,
          // Mid-tone grey overlay reads as a grey wash on BOTH dark and light
          // themes — a white alpha would vanish on light, a black alpha would
          // vanish on dark. 128/0.12 is subtle but visible either way.
          backgroundColor: 'rgba(128, 128, 128, 0.12)',
          boxShadow: `inset 0 1px 0 rgba(128, 128, 128, 0.35), inset 0 -1px 0 rgba(128, 128, 128, 0.35)`,
        }}
      >
        <Collapse open={collapseOpen} id={nestedBodyId}>
          <div style={{ borderBottom: isLast ? 'none' : `1px solid rgba(128, 128, 128, 0.35)` }}>
            {shownFields.length > 0 && (
              <>
                <SubgroupHeader
                  id={flsHeaderId}
                  label={t('section.fieldPermissions')}
                  count={shownFields.length}
                  open={flsOpen}
                  onToggle={() => toggleSubgroup(p.object, 'fls')}
                  controlsId={flsBodyId}
                />
                <Collapse open={flsOpen} id={flsBodyId} labelledBy={flsHeaderId}>
                  {shownFields.map(({ field, perm }, i) => (
                    <NestedFieldRow
                      key={field}
                      mvId={fieldPermissionNodeId(psApiName, p.object, field)}
                      name={field}
                      mono
                      ticks={flsTicks(perm.readable, perm.editable)}
                      divider={i > 0}
                      term={term}
                    />
                  ))}
                </Collapse>
              </>
            )}
            {shownTab && (
              <>
                <SubgroupHeader
                  id={tabHeaderId}
                  label={t('section.tabSettings')}
                  count={1}
                  open={tabOpen}
                  onToggle={() => toggleSubgroup(p.object, 'tab')}
                  controlsId={tabBodyId}
                />
                <Collapse open={tabOpen} id={tabBodyId} labelledBy={tabHeaderId}>
                  <NestedVisibilityRow
                    mvId={
                      p.tabName
                        ? tabSettingNodeId(psApiName, p.object, p.tabName)
                        : undefined
                    }
                    name={p.object}
                    mono
                    label={shownTab}
                    divider={false}
                    term={term}
                  />
                </Collapse>
              </>
            )}
            {shownRts.length > 0 && (
              <>
                <SubgroupHeader
                  id={rtHeaderId}
                  label={t('section.recordTypeVisibilities')}
                  count={shownRts.length}
                  open={rtOpen}
                  onToggle={() => toggleSubgroup(p.object, 'recordTypes')}
                  controlsId={rtBodyId}
                />
                <Collapse open={rtOpen} id={rtBodyId} labelledBy={rtHeaderId}>
                  {shownRts.map((rt, i) => (
                    <NestedVisibilityRow
                      key={rt.name}
                      mvId={recordTypeVisibilityNodeId(psApiName, p.object, rt.name)}
                      name={rt.name}
                      mono
                      label={rt.visible ? t('state.visible') : t('state.hidden')}
                      divider={i > 0}
                      term={term}
                    />
                  ))}
                </Collapse>
              </>
            )}
          </div>
        </Collapse>
      </td>
    </tr>
  );
}
