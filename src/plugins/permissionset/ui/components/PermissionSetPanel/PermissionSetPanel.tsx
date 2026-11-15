/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useVibeEdit } from '@salesforce/metadata-core-sdk/vibe-edit';
import { ArrowUp } from './components/icons';
import { VSCODE_TOKENS as V } from './vscode-tokens';
import type {
  PermissionSetNamedToggle,
  PermissionSetSectionKey,
  PermissionSetPanelProps,
} from './permissionset-types';
import { FONT, SECTION_DISPLAY_ORDER } from './constants';
const sectionTitle = (key: PermissionSetSectionKey): string => t(`section.${key}` as PermissionSetMessageKey);
import { friendlyPermissionName } from './helpers';
import { tdName, srOnly } from './styles';
import { useObjectRows, objectRowMatchesLower } from './objectRows';
import { Section } from './components/Section';
import { EmptyRow } from './components/EmptyRow';
import { Highlight } from './components/Highlight';
import { InfoPopover } from './components/InfoPopover';
import { CollapsibleSearch } from './components/CollapsibleSearch';
import { ContainsChip } from './components/ContainsChip';
import { ObjectSettingsSection } from './components/ObjectSettingsSection';
import { usePrefersReducedMotion } from './components/usePrefersReducedMotion';
import {
  permissionSetNodeId,
  permissionSetTitleNodeId,
  permissionSetDescriptionNodeId,
  namedAccessNodeId,
  type NamedAccessSectionKey,
} from '../../../permissionsetSelectionGraph';
import { vibeEditLabelT } from '@shared/i18n/vibeEditLabels';
import { t, type PermissionSetMessageKey } from '../../i18n';

/**
 * Container for the permission-set panel: composes the overview card, toolbar,
 * and section list from small components in `./components/`. Owns only the
 * top-level state and effects (search, per-section collapse, per-object expand,
 * sort, jump-to-section highlight, go-to-top FAB). Derivations moved to
 * {@link useObjectRows}; each section shell / sub-row is its own component.
 */
export function PermissionSetPanel({
  fileName,
  data,
  error,
  selectableNodes,
}: PermissionSetPanelProps) {
  const reducedMotion = usePrefersReducedMotion();

  // Vibe-edit (SelectionGraph / C1). Mounted unconditionally at the top so hook
  // order stays stable across the error / no-data early returns below; the hook
  // self-gates on an empty `nodes` array (returns all-null UI), so the panel
  // degrades to a plain, non-selectable view when the host withholds nodes. We
  // pass the host-forwarded array straight through (no client recompute) so a
  // host feature-gate can actually close the toggle, and `fileName` as the
  // per-node filePath fallback. Ids are deterministic (structuralId), so they
  // match the `data-mv-id` the cards/rows render by construction.
  const { toggleButton, overlay, panel } = useVibeEdit({
    nodes: selectableNodes ?? [],
    fileName,
    options: {
      selectLabel: vibeEditLabelT('vibeEdit.selectToEdit'),
      selectingLabel: vibeEditLabelT('vibeEdit.selectingEllipsis'),
      placeholder: 'Describe your changes…',
    },
  });
  // The PS api name roots every node id; the panel stamps children keyed off it.
  const psApiName = data?.apiName ?? '';
  // A single global search that narrows every section at once — the only search
  // in the panel. (Per-section filter boxes were removed: they duplicated this
  // and quietly ANDed with it, which read as confusing.)
  const [globalQuery, setGlobalQuery] = useState('');
  const g = globalQuery.trim();

  // Collapse state, keyed by section key. Absent key = expanded, so the default
  // view is identical to the first render.
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const toggleCollapsed = (key: string) => {
    setCollapsed((c) => ({ ...c, [key]: !c[key] }));
    // Collapsing Object Settings must also fold up any nested object rows
    // (FLS / record types / tab visibility) — otherwise their expanded
    // state survives in `expandedObjects` and re-appears when the section
    // is expanded again. Mirrors the reset in `toggleAllSections`.
    if (key === 'objectPermissions' && !collapsed[key]) setExpandedObjects({});
  };

  // When a search BEGINS (query goes from empty to non-empty), expand every
  // section once so matches aren't hidden behind a collapsed header. We only
  // fire on that transition — not on every keystroke — so once results are
  // showing, an explicit "Collapse all" (or collapsing one section) sticks
  // instead of being re-opened by the next character typed.
  const prevSearching = useRef(false);
  useEffect(() => {
    const searchingNow = !!g;
    if (searchingNow && !prevSearching.current) setCollapsed({});
    prevSearching.current = searchingNow;
  }, [g]);

  const match = (hay: string) => !g || hay.toLowerCase().includes(g.toLowerCase());

  // Which object rows have their nested field-level security expanded. Absent =
  // collapsed (fields are opt-in per object so the objects table stays compact);
  // an active search auto-expands objects with a matching field regardless.
  const [expandedObjects, setExpandedObjects] = useState<Record<string, boolean>>({});
  // Flip relative to what's CURRENTLY shown, not the raw stored value: during a
  // search the row defaults to open with no stored entry, so a plain `!m[object]`
  // would resolve `!undefined → true` and appear to do nothing on the first
  // click. Passing the effective state records an explicit choice that then wins
  // over the search default, so a matched object can be collapsed and
  // re-expanded like any other.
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

  // Refs to each rendered section wrapper so the "Contains" chips can scroll a
  // section into view within the panel's scroll container.
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  // The section a chip just jumped to gets a transient blue outline (same
  // language as a selected data-model card) that fades out after ~1.5s, so the
  // eye lands on the right container. Cleared by a timer we reset on each jump.
  const [highlightedKey, setHighlightedKey] = useState<string | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Transient message routed to a `role="status"` live region so AT users hear
  // programmatic actions that sighted users see visually (a section-scroll,
  // a chip-driven search clear). Cleared automatically so a stale announcement
  // isn't re-read; the sighted UI is the source of truth.
  const [liveMessage, setLiveMessage] = useState('');
  const liveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const announce = (msg: string) => {
    setLiveMessage(msg);
    if (liveTimer.current) clearTimeout(liveTimer.current);
    liveTimer.current = setTimeout(() => setLiveMessage(''), 1200);
  };
  useEffect(
    () => () => {
      if (liveTimer.current) clearTimeout(liveTimer.current);
    },
    []
  );

  const scrollToSection = (key: string, sectionTitle: string) => {
    // Expand first so there's something to scroll to, then bring it into view.
    setCollapsed((c) => ({ ...c, [key]: false }));
    requestAnimationFrame(() => {
      const node = sectionRefs.current[key];
      node?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // Move focus to the section's heading so the next Tab lands INSIDE the
      // destination (not wherever the chip left focus in the overview card).
      // The heading is tabIndex={-1} so it's programmatically focusable but
      // not part of the tab order.
      node?.querySelector<HTMLElement>('h3[tabindex="-1"]')?.focus({ preventScroll: true });
    });
    setHighlightedKey(key);
    announce(`Jumped to ${sectionTitle}`);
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
    // Bail out via functional setState so React can skip the re-render when the
    // threshold hasn't been crossed (a scroll event fires per frame; most of
    // them don't change the visible state).
    const onScroll = () => {
      const next = el.scrollTop > 120;
      setShowGoToTop((prev) => (prev === next ? prev : next));
    };
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);
  const scrollToTop = () => scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

  const { objectRows } = useObjectRows(data);

  // Only the sections rendered from SECTION_DISPLAY_ORDER need an "enabled-only"
  // slice. Record types and tab settings are consumed elsewhere (folded into
  // ObjectSettingsSection or the orphan sections) and aren't iterated here, so
  // computing them into this map was pure dead work per render.
  const enabledToggles = useMemo(() => {
    if (!data) return {} as Record<PermissionSetSectionKey, PermissionSetNamedToggle[]>;
    const only = (items: PermissionSetNamedToggle[]) => items.filter((i) => i.enabled);
    return {
      apexClassAccesses: only(data.apexClassAccesses),
      pageAccesses: only(data.pageAccesses),
      userPermissions: only(data.userPermissions),
      customPermissions: only(data.customPermissions),
      applicationVisibilities: only(data.applicationVisibilities),
      customMetadataTypeAccesses: only(data.customMetadataTypeAccesses),
      customSettingAccesses: only(data.customSettingAccesses),
      externalDataSourceAccesses: only(data.externalDataSourceAccesses),
      externalCredentialPrincipalAccesses: only(data.externalCredentialPrincipalAccesses),
      flowAccesses: only(data.flowAccesses),
      agentAccesses: only(data.agentAccesses),
      servicePresenceStatusAccesses: only(data.servicePresenceStatusAccesses),
      genComputingSummaryDefAccesses: only(data.genComputingSummaryDefAccesses),
      emailRoutingAddressAccesses: only(data.emailRoutingAddressAccesses),
    } as Record<PermissionSetSectionKey, PermissionSetNamedToggle[]>;
  }, [data]);

  // Pre-derive the friendly label per user-permission API name once per data
  // change. `friendlyPermissionName` runs two regex replaces per call and was
  // previously invoked 3× per row per render — this collapses it to O(n) at
  // data-change time and a plain lookup afterwards.
  const userPermFriendly = useMemo(() => {
    const list = enabledToggles.userPermissions ?? [];
    return list.map((i) => {
      const label = friendlyPermissionName(i.name);
      return {
        name: i.name,
        label,
        labelLower: label.toLowerCase(),
        nameLower: i.name.toLowerCase(),
      };
    });
  }, [enabledToggles.userPermissions]);

  const gLower = useMemo(() => g.toLowerCase(), [g]);

  // Stable ids so `<main aria-labelledby>` can point at the heading and the
  // "Contains" chip row can label its `<nav>`.
  const titleId = useId();
  const containsLabelId = useId();

  // Reflect the current permission set in the document title so browser tabs
  // and screen readers can distinguish multiple open plugin webviews. Capture
  // the ORIGINAL title once (mount-time) into a ref, not `prev = document.title`
  // inside the effect: on the second run, `document.title` is already whatever
  // we set on the previous run, so the cleanup would restore our own set title
  // instead of the pre-mount original — meaning unmount never truly reverts.
  const originalTitle = useRef<string | null>(null);
  const docTitle = data?.label || fileName;
  useEffect(() => {
    if (!docTitle) return;
    if (originalTitle.current === null) originalTitle.current = document.title;
    document.title = `Permission Set — ${docTitle}`;
  }, [docTitle]);
  useEffect(
    () => () => {
      if (originalTitle.current !== null) document.title = originalTitle.current;
    },
    []
  );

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
          role="alert"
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
        role="status"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          color: V.textSecondary,
        }}
      >
        {t('empty.noData')}
      </div>
    );
  }

  // Counts for each section — used by the header "Contains" row and per-section
  // badges. Memoized on the underlying data so unrelated state changes (scroll,
  // per-object expand, collapse toggles) don't re-count.
  const sectionCounts = useMemo(() => {
    const counts = {} as Record<PermissionSetSectionKey, number>;
    counts.objectPermissions = objectRows.length;
    counts.fieldPermissions = data.fieldPermissions.length;
    counts.tabSettings = data.tabSettings.length;
    for (const key of SECTION_DISPLAY_ORDER) {
      if (key === 'objectPermissions') continue;
      counts[key] = enabledToggles[key]?.length ?? 0;
    }
    return counts;
  }, [data, objectRows, enabledToggles]);

  // Filter the object rows ONCE per (data, query) so both the "Contains" chip
  // count and the ObjectSettingsSection consume the same result. Previously the
  // filter ran twice per render (chip count + section) and re-lowercased every
  // row on every keystroke.
  const filteredObjectRows = useMemo(
    () => (gLower ? objectRows.filter((r) => objectRowMatchesLower(r, gLower)) : objectRows),
    [objectRows, gLower]
  );

  // Match counts per section for the active query — memoized so scroll / expand
  // toggles don't re-filter every section on every render.
  const sectionMatchCounts = useMemo(() => {
    if (!gLower) return sectionCounts;
    const hit = (s: string) => s.toLowerCase().includes(gLower);
    const counts = {} as Record<PermissionSetSectionKey, number>;
    for (const key of SECTION_DISPLAY_ORDER) {
      switch (key) {
        case 'objectPermissions':
          counts[key] = filteredObjectRows.length;
          break;
        case 'userPermissions':
          counts[key] = userPermFriendly.filter(
            (i) => i.labelLower.includes(gLower) || i.nameLower.includes(gLower)
          ).length;
          break;
        default:
          counts[key] = (enabledToggles[key] ?? []).filter((i) => hit(i.name)).length;
      }
    }
    // Non-render section counts (fieldPermissions/tabSettings aren't in
    // SECTION_DISPLAY_ORDER but the type map wants them) fall through as 0.
    counts.fieldPermissions = data.fieldPermissions.filter((p) => hit(p.field)).length;
    counts.tabSettings = data.tabSettings.filter((t) => hit(t.tab)).length;
    return counts;
  }, [gLower, sectionCounts, filteredObjectRows, userPermFriendly, enabledToggles, data]);

  const renderSection = (key: PermissionSetSectionKey) => {
    const title = sectionTitle(key);
    const count = sectionCounts[key];
    const open = !collapsed[key];
    const highlighted = highlightedKey === key;
    const sectionRef = (el: HTMLDivElement | null) => {
      sectionRefs.current[key] = el;
    };

    if (key === 'objectPermissions') {
      return (
        <ObjectSettingsSection
          key={key}
          sectionKey={key}
          psApiName={psApiName}
          objectRows={filteredObjectRows}
          globalQuery={g}
          globalQueryLower={gLower}
          sort={sort}
          toggleSort={toggleSort}
          expandedObjects={expandedObjects}
          toggleObject={toggleObject}
          collapsedSubgroups={collapsedSubgroups}
          toggleSubgroup={toggleSubgroup}
          open={open}
          onToggle={() => toggleCollapsed(key)}
          highlighted={highlighted}
          sectionRef={sectionRef}
          title={title}
          count={count}
          maxBodyHeight={420}
        />
      );
    }

    // Remaining sections are simple name lists (apex, pages, system perms,
    // custom perms, apps) — shown enabled-only. System permissions lead with a
    // human-readable label (PM feedback) rather than the raw `Permissions*` API
    // token, with the API name trailing in parens. Every list renders in mono
    // (tdName) so the section reads consistently. User perms still match search
    // on BOTH the friendly label and the API name so a search for either finds
    // the row.
    const isUserPerms = key === 'userPermissions';
    const items = isUserPerms
      ? userPermFriendly
          .filter((i) => !gLower || i.labelLower.includes(gLower) || i.nameLower.includes(gLower))
          .map((i) => ({ name: i.name, enabled: true, label: i.label }))
      : (enabledToggles[key] ?? [])
          .filter((i) => match(i.name))
          .map((i) => ({ ...i, label: i.name }));
    return (
      <Section
        key={key}
        title={title}
        count={count}
        open={open}
        onToggle={() => toggleCollapsed(key)}
        highlighted={highlighted}
        sectionRef={sectionRef}
        maxBodyHeight={420}
      >
        {/* Semantic list rather than a table: this is a single-column
            headerless name enumeration (e.g. "Apex Class" under "Apex Class
            Access"), so a `<table>` mis-advertised it as tabular data to AT
            users. Multi-column sections (Object Settings) still use a table
            since those name distinct columns. */}
        {items.length === 0 ? (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <tbody>
              <EmptyRow colSpan={1} text={g ? t('state.noMatches') : t('state.noneGranted')} />
            </tbody>
          </table>
        ) : (
          <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {items.map((i) => (
              <li
                key={i.name}
                // vibe-edit: each named-access grant is its own selectable node.
                // `key` here is always a named-access section (objectPermissions
                // is handled by the branch above), so the id is scoped by the
                // section — same-named grants in two sections stay distinct.
                data-mv-id={namedAccessNodeId(psApiName, key as NamedAccessSectionKey, i.name)}
                style={{ ...tdName, borderBottom: `1px solid ${V.separator}`, display: 'block' }}
              >
                <Highlight text={i.label} term={g} />
                {isUserPerms && i.label !== i.name && (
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
              </li>
            ))}
          </ul>
        )}
      </Section>
    );
  };

  // Sections that actually have entries, in the canonical display order (not
  // the source XML order — see SECTION_DISPLAY_ORDER). Memoized so scroll /
  // per-object expand / collapse toggles don't rebuild the list on every render.
  const allSections = useMemo(
    () =>
      SECTION_DISPLAY_ORDER.map((key) => ({
        key,
        count: sectionCounts[key],
        shown: sectionMatchCounts[key],
      })).filter((s) => s.count > 0),
    [sectionCounts, sectionMatchCounts]
  );

  // "Contains" is the overview's table of contents — a stable map of what the
  // file holds, so it lists EVERY non-empty section at its full count and does
  // NOT shrink while searching. (The sections rendered below still narrow to
  // matches; the TOC just stays a fixed reference you can always jump from.)
  const containsChips = allSections;

  // The sections actually rendered below. While a global query is active, drop
  // those with no matching rows so results read as a focused list rather than a
  // wall of "No matches" boxes.
  const orderedSections = useMemo(
    () => allSections.filter((s) => !g || s.shown > 0),
    [allSections, g]
  );
  // Keys currently rendered, so a "Contains" chip for a section hidden by the
  // active search clears the query first (below) instead of a dead scroll.
  const renderedKeys = useMemo(() => new Set(orderedSections.map((s) => s.key)), [orderedSections]);

  // "Collapse all / Expand all" over the visible sections. All-collapsed when
  // every visible section is explicitly collapsed; the button then expands all.
  const toggleableKeys = useMemo(
    () => orderedSections.map((s) => s.key as string),
    [orderedSections]
  );
  const allCollapsed = toggleableKeys.length > 0 && toggleableKeys.every((k) => collapsed[k]);
  const toggleAllSections = () => {
    setCollapsed((c) => {
      const next = { ...c };
      for (const k of toggleableKeys) next[k] = !allCollapsed;
      return next;
    });
    // Collapsing at the section level also needs to fold up any nested
    // Object Settings rows expanded to reveal FLS / record types / tab
    // visibility — otherwise those rows stay open in state and pop right
    // back into view the moment the user re-expands the section.
    if (!allCollapsed) setExpandedObjects({});
  };

  return (
    <main
      aria-labelledby={titleId}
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
      {/* Route programmatic status ("Jumped to X", "Cleared search") through
          a single polite live region so AT users hear panel state changes
          that sighted users see via visual affordances (scroll, chip flash). */}
      <div role="status" aria-live="polite" style={srOnly}>
        {liveMessage}
      </div>
      {/* vibe-edit marquee overlay — absolute; inset:0, hit-tests against this
          position:relative <main>. Rendered null by the hook when select-mode
          is off or no nodes were forwarded. */}
      {overlay}
      {/* vibe-edit "Select to Edit" toggle — floats at the panel's top-right
          corner (matching agent's `.agent-app__vibe-toggle`, flow, and schema's
          top-right Panel) rather than inline in the toolbar. Positioned against
          this `position:relative` <main> and lifted above the marquee overlay
          (z-index:15) so a second click still lands on the button and resets
          select-mode instead of being swallowed by the overlay as a drag. Null
          when the host forwarded no selectable nodes. */}
      <div style={{ position: 'absolute', top: 12, right: 16, zIndex: 46 }}>{toggleButton}</div>
      {/* Floating "Go to top" pill — top-center, appears once scrolled past a
          screenful and fades out at the top. Matches the DrilldownBackButton
          FAB language (panel bg + border + shadow, small icon + label). */}
      <div
        // aria-hidden mirrors the visual state: when the FAB is off-screen /
        // fully transparent it should not appear in AT navigation either
        // (matches tabIndex=-1 already handled below).
        aria-hidden={!showGoToTop}
        style={{
          position: 'absolute',
          top: 12,
          left: '50%',
          transform: `translateX(-50%) translateY(${showGoToTop ? 0 : -12}px)`,
          zIndex: 45,
          pointerEvents: showGoToTop ? 'auto' : 'none',
          opacity: showGoToTop ? 1 : 0,
          transition: reducedMotion ? 'none' : 'opacity 200ms ease, transform 200ms ease',
        }}
      >
        <button
          type="button"
          onClick={scrollToTop}
          aria-label={t('nav.goToTop')}
          tabIndex={showGoToTop ? 0 : -1}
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
          <ArrowUp size={14} aria-hidden="true" />
          {t('nav.goToTop')}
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
          {/* Overview card — the root permission-set node (vibe-edit). Selecting
              it hands the whole permission set to the coding agent. */}
          <div
            data-mv-id={permissionSetNodeId(psApiName)}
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
                {t('header.kicker')}
              </div>
              {data.license && (
                <div style={{ fontSize: V.fontSizeSm, whiteSpace: 'nowrap' }}>
                  <span style={{ color: V.textMuted }}>{t('header.license')}</span>{' '}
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
              <h1
                id={titleId}
                // vibe-edit: the title (label) is its own selectable heading
                // node so the user can target JUST the label. Clicking elsewhere
                // in the card still selects the whole permission set (ancestor).
                data-mv-id={permissionSetTitleNodeId(psApiName)}
                style={{ margin: 0, fontSize: V.fontSize2xl, fontWeight: 700, color: V.textBright }}
              >
                {data.label || fileName}
              </h1>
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
                  {t('session.activated')}
                  <InfoPopover
                    openOnHover
                    label="More about session activation"
                    text={t('session.info')}
                  />
                </span>
              )}
            </div>
            {data.description && (
              <p
                // vibe-edit: the description is its own selectable node so it can
                // be edited on its own, matching the agent plugin's header card.
                data-mv-id={permissionSetDescriptionNodeId(psApiName)}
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

            {/* Contains — clickable chips jump to each section. Wrapped in a
                `<nav>` so it registers as a navigation landmark (this is the
                panel's table of contents). `aria-labelledby` points at the
                visible "Contains" caption so the landmark carries a meaningful
                name in AT navigation lists. */}
            <nav aria-labelledby={containsLabelId}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: V.spacingSm,
                  marginBottom: V.spacingSm,
                }}
              >
                <span
                  id={containsLabelId}
                  style={{ fontSize: V.fontSizeMd, fontWeight: 700, color: V.textBright }}
                >
                  Contains
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: V.spacingSm }}>
                {containsChips.map(({ key, count }) => (
                  <ContainsChip
                    key={key}
                    count={count}
                    label={sectionTitle(key)}
                    onClick={() => {
                      // If the active search has filtered this section out of
                      // the render below, clear the query first so the jump
                      // lands on a real section rather than a nonexistent one.
                      // Announce the clear so AT users know why the render
                      // list just expanded.
                      if (g && !renderedKeys.has(key)) {
                        setGlobalQuery('');
                        announce(`Cleared search`);
                      }
                      scrollToSection(key, sectionTitle(key));
                    }}
                  />
                ))}
              </div>
            </nav>
          </div>

          {/* Toolbar — global search (narrows every section at once) on the
              left, collapse-all on the right. Pulled out of the overview card so
              it sits between the summary and the sections it acts on. */}
          <div
            style={{ display: 'flex', alignItems: 'center', gap: V.spacingMd, flexWrap: 'wrap' }}
          >
            <CollapsibleSearch value={globalQuery} onChange={setGlobalQuery} />
            {/* Announces the narrowed result count to screen-reader users on
                every search keystroke; sighted users already see the section
                list itself shrink. Idle state carries a stable "showing all"
                message so the region is registered as live from first paint
                (an initially-empty live region can be skipped by some SR). */}
            <span aria-live="polite" style={srOnly}>
              {g
                ? `${orderedSections.reduce((sum, s) => sum + s.shown, 0)} matching results`
                : `Showing all ${allSections.length} sections`}
            </span>
            <button
              type="button"
              onClick={toggleAllSections}
              // aria-pressed advertises the two-state toggle to AT users: when
              // all sections are collapsed the button is "pressed" and its
              // label flips to "Expand all". The visible text already conveys
              // the next action; aria-pressed conveys the current state.
              aria-pressed={allCollapsed}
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
              source file happened to order its blocks. Two distinct empty
              states: an active-search miss ("no matches") vs. a permission set
              that legitimately grants nothing ("This permission set has no
              grants."). Merging them into "No permissions match ''" printed a
              nonsensical empty-quotes prompt for the second case. */}
          {orderedSections.length === 0 ? (
            <div
              role="status"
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
              {g ? `No permissions match “${g}”.` : 'This permission set has no grants.'}
            </div>
          ) : (
            orderedSections.map(({ key }) => renderSection(key))
          )}
        </div>
      </div>
      {/* vibe-edit prompt / chip / submit panel — mounted once as a sibling of
          the scroll container. Null until select-mode has a selection. */}
      {panel}
    </main>
  );
}
