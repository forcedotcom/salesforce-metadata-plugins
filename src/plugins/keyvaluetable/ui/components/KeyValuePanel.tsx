/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useEffect, useRef, useState } from 'react';
import type {
  KeyValueEntry,
  KeyValueTreeNode,
  KeyValueTable,
  KeyValueTableData,
} from '../../types/KeyValueTableData';
import { useVibeEdit } from '@salesforce/metadata-core-sdk/vibe-edit';
import type { SelectableNode } from '@salesforce/metadata-core-sdk';

// Module-level empty array to avoid re-creating on every render
const EMPTY_NODES: SelectableNode[] = [];
import { NestedTable } from './NestedTable';
import {
  SETTINGS_KEY,
  SETTINGS_TITLE,
  entrySectionKey,
  entrySectionTitle,
  listRowKeys,
  sectionKeys,
  visibleEntries,
} from '../../panelModel';
import { listRowNodeId, propertyNodeId, sectionNodeId } from '../../keyvaluetableSelectionGraph';
import { VSCODE_TOKENS as V } from './tokens';
import { MoreRows, usePagedCount } from './MoreRows';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';
import {
  ContainsChip,
  FONT,
  LABEL_COL_WIDTH,
  ObjectChip,
  SearchBox,
  Section,
  StatusChip,
  ValueCellView,
  classifyValue,
  humanize,
  tdStyle,
  thStyle,
} from './panel-kit';

/** The search box appears once the file has at least this many rows. */
export const SEARCH_ROW_THRESHOLD = 13;

const includes = (text: string | undefined, q: string) => !!text && text.toLowerCase().includes(q);

/** Keeps a node when it, or any descendant, matches; a matching node keeps its whole subtree. */
function filterNodes(nodes: KeyValueTreeNode[], q: string): KeyValueTreeNode[] {
  return nodes.flatMap((n) => {
    if (includes(n.key, q) || includes(n.value, q) || includes(n.summary, q)) {
      return [n];
    }
    const children = n.children ? filterNodes(n.children, q) : [];
    return children.length ? [{ ...n, children }] : [];
  });
}

/** Entries split into the main Settings table and one table per named group, in first-seen order. */
function entryTables(
  entries: KeyValueEntry[]
): Array<{ key: string; title: string; rows: KeyValueEntry[] }> {
  const tables: Array<{ key: string; title: string; rows: KeyValueEntry[] }> = [];
  for (const e of entries) {
    const key = entrySectionKey(e);
    let table = tables.find((t) => t.key === key);
    if (!table) {
      table = { key, title: entrySectionTitle(e), rows: [] };
      tables.push(table);
    }
    table.rows.push(e);
  }
  // The ungrouped table leads, named groups follow.
  return tables.sort((a, b) => Number(a.key !== SETTINGS_KEY) - Number(b.key !== SETTINGS_KEY));
}

/** The Property / Value table; rows load a page at a time as the end scrolls into view. */
function PropertiesTable({
  title,
  rows,
  sectionId,
}: {
  title: string;
  rows: KeyValueEntry[];
  sectionId: string;
}) {
  const { shown, more } = usePagedCount(rows.length);
  return (
    <table
      aria-label={title}
      style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}
    >
      <thead>
        <tr>
          <th scope="col" style={{ ...thStyle, width: LABEL_COL_WIDTH }}>
            Field
          </th>
          <th scope="col" style={thStyle}>
            Value
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.slice(0, shown).map((e, i) => (
          <tr
            key={e.key}
            data-mv-id={propertyNodeId(sectionId, e.key)}
            style={{ borderBottom: i === rows.length - 1 ? 'none' : `1px solid ${V.separator}` }}
          >
            <td style={{ ...tdStyle, color: V.textPrimary }} title={e.key}>
              {humanize(e.key)}
            </td>
            <td style={tdStyle}>
              <ValueCellView cell={classifyValue(e.value, e.key)} />
            </td>
          </tr>
        ))}
        <MoreRows shown={shown} total={rows.length} colSpan={2} onMore={more} />
      </tbody>
    </table>
  );
}

/** One repeated list as a table; rows load a page at a time as the end scrolls into view. */
function ListTable({
  list,
  rowKeys,
  sectionId,
}: {
  list: KeyValueTable;
  /** Content-addressed key per row of `list.rows` (computed on the unfiltered list). */
  rowKeys: string[];
  sectionId: string;
}) {
  const { shown, more } = usePagedCount(list.rows.length);
  return (
    <table aria-label={list.title} style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead>
        <tr>
          {list.columns.map((c) => (
            <th
              scope="col"
              key={c}
              style={c === list.columns[0] ? { ...thStyle, width: LABEL_COL_WIDTH } : thStyle}
            >
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {list.rows.slice(0, shown).map((row, i) => (
          <tr
            key={i}
            data-mv-id={listRowNodeId(sectionId, rowKeys[i])}
            style={{
              borderBottom: i === list.rows.length - 1 ? 'none' : `1px solid ${V.separator}`,
            }}
          >
            {row.map((value, j) => (
              <td
                key={j}
                style={
                  j === 0
                    ? {
                        ...tdStyle,
                        fontFamily: V.fontFamilyMono,
                        color: V.textPrimary,
                        width: LABEL_COL_WIDTH,
                      }
                    : tdStyle
                }
              >
                {value === '' ? (
                  <span style={{ color: V.textMuted }}>—</span>
                ) : j === 0 && value !== 'true' && value !== 'false' ? (
                  value
                ) : (
                  <ValueCellView cell={classifyValue(value, list.columns[j])} />
                )}
              </td>
            ))}
          </tr>
        ))}
        <MoreRows
          shown={shown}
          total={list.rows.length}
          colSpan={list.columns.length}
          onMore={more}
        />
      </tbody>
    </table>
  );
}

/**
 * Overview card, then one collapsible section per table: the scalar fields
 * (Field / Value) first, then every repeated list. The "Contains" chips jump
 * to and expand their section.
 */
export function KeyValuePanel({
  data,
  selectableNodes,
  fileName,
}: {
  data: KeyValueTableData;
  selectableNodes?: SelectableNode[];
  fileName?: string;
}) {
  const { toggleButton, overlay, panel } = useVibeEdit({
    nodes: selectableNodes ?? EMPTY_NODES,
    fileName,
    options: {
      selectLabel: 'Select to Edit',
      selectingLabel: 'Selecting…',
      placeholder: 'Describe your changes…',
    },
  });
  const reducedMotion = usePrefersReducedMotion();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const refs = useRef<Record<string, HTMLDivElement | null>>({});
  const toggle = (key: string) => setCollapsed((c) => ({ ...c, [key]: !c[key] }));
  // The section a Contains chip jumps to gets a ring that fades after ~1.5s.
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
    },
    []
  );
  const jump = (key: string) => {
    setCollapsed((c) => ({ ...c, [key]: false }));
    setHighlighted(key);
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setHighlighted(null), 1500);
    requestAnimationFrame(() => {
      const el = refs.current[key];
      el?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
      el?.querySelector<HTMLElement>('h2 button')?.focus({ preventScroll: true });
    });
  };

  const [query, setQuery] = useState('');
  const entries = visibleEntries(data);
  const totalRows =
    entries.length +
    data.lists.reduce((n, l) => n + l.rows.length, 0) +
    (data.trees ?? []).reduce((n, t) => n + t.nodeCount, 0);
  const searchable = totalRows >= SEARCH_ROW_THRESHOLD;
  const q = searchable ? query.trim().toLowerCase() : '';

  const allListKeys = sectionKeys(
    'list',
    data.lists.map((l) => l.title)
  );
  const allTreeKeys = sectionKeys(
    'tree',
    (data.trees ?? []).map((t) => t.title)
  );
  const tables = entryTables(
    q
      ? entries.filter(
          (e) => includes(e.key, q) || includes(humanize(e.key), q) || includes(e.value, q)
        )
      : entries
  );
  const lists = data.lists
    .map((list, i) => {
      const fullKeys = listRowKeys(list.rows);
      const kept = list.rows
        .map((r, ri) => ({ r, k: fullKeys[ri] }))
        .filter(({ r }) => !q || r.some((c) => includes(c, q)));
      return {
        key: allListKeys[i],
        rowKeys: kept.map((x) => x.k),
        list: q ? { ...list, rows: kept.map((x) => x.r) } : list,
      };
    })
    .filter((l) => !q || l.list.rows.length > 0);
  const trees = (data.trees ?? [])
    .map((t, i) => ({
      key: allTreeKeys[i],
      tree: q ? { ...t, nodes: filterNodes(t.nodes, q) } : t,
    }))
    .filter((t) => !q || t.tree.nodes.length > 0);
  const chips = [
    ...tables.map((t) => ({ key: t.key, title: t.title, count: t.rows.length })),
    ...lists.map((l) => ({ key: l.key, title: l.list.title, count: l.list.rows.length })),
    ...trees.map((t) => ({ key: t.key, title: t.tree.title, count: t.tree.nodes.length })),
  ];
  // Contains is a cross-section nav aid, so it only earns its space with 2+ sections.
  const showContains = chips.length > 1;

  return (
    <div style={{ position: 'relative', height: '100%', overflow: 'hidden' }}>
      {overlay}
      {/* z-index:25 REQUIRED — the marquee overlay is z-index:15. If toggleButton is lower
          or auto, it sits BENEATH the overlay once select-mode activates, so clicks land on
          the overlay (swallowed as drag gestures) and the toggle never reaches the button.
          This placement keeps the toggle clickable even during selection. */}
      <div style={{ position: 'absolute', top: 12, right: 24, zIndex: 25 }}>{toggleButton}</div>
      <main
        style={{
          position: 'relative',
          boxSizing: 'border-box',
          height: '100%',
          overflow: 'auto',
          padding: V.spacingLg,
          background: V.bgPrimary,
          color: V.textPrimary,
          fontSize: V.fontSizeBase,
          fontFamily: FONT,
        }}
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
          <div
            style={{
              border: `1px solid ${V.borderDefault}`,
              borderRadius: V.radiusLg,
              backgroundColor: V.bgSurface,
              padding: V.spacingLg,
            }}
          >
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
                {data.metadataTypeLabel}
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                gap: V.spacingMd,
                flexWrap: 'wrap',
                margin: `0 0 ${data.description || showContains ? V.spacingSm : 0}px`,
              }}
            >
              <h1
                title={data.apiName}
                style={{ margin: 0, fontSize: V.fontSize2xl, fontWeight: 700, color: V.textBright }}
              >
                {data.title}
              </h1>
              {data.objectName && <ObjectChip name={data.objectName} />}
              {(data.status || data.license) && (
                <span
                  style={{
                    marginLeft: 'auto',
                    alignSelf: 'center',
                    display: 'inline-flex',
                    gap: V.spacingSm,
                  }}
                >
                  {data.license && (
                    <span style={{ fontSize: V.fontSizeSm, color: V.textSecondary }}>
                      <span style={{ color: V.textMuted }}>License:</span> {data.license}
                    </span>
                  )}
                  {data.status && <StatusChip active={data.status.active} />}
                </span>
              )}
            </div>
            {data.description && (
              <p
                style={{
                  margin: `0 0 ${showContains ? V.spacingLg : 0}px`,
                  fontSize: V.fontSizeMd,
                  color: V.textSecondary,
                  lineHeight: 1.5,
                  maxWidth: 900,
                }}
              >
                {data.description}
              </p>
            )}
            {showContains && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: V.spacingSm,
                }}
              >
                <span style={{ fontSize: V.fontSizeBase, fontWeight: 700, color: V.textMuted }}>
                  Contains:
                </span>
                {chips.map((c) => (
                  <ContainsChip
                    key={c.key}
                    count={c.count}
                    label={c.title}
                    onClick={() => jump(c.key)}
                  />
                ))}
              </div>
            )}
          </div>

          {searchable && (
            <SearchBox value={query} onChange={setQuery} placeholder="Search this file…" />
          )}

          {tables.map((table) => (
            <Section
              mvId={sectionNodeId(data.apiName, table.key)}
              key={table.key}
              title={table.title}
              count={table.rows.length}
              open={q ? true : !collapsed[table.key]}
              highlighted={highlighted === table.key}
              onToggle={() => toggle(table.key)}
              sectionRef={(el) => {
                refs.current[table.key] = el;
              }}
            >
              <PropertiesTable
                title={table.title}
                rows={table.rows}
                sectionId={sectionNodeId(data.apiName, table.key)}
              />
            </Section>
          ))}

          {lists.map(({ key, list, rowKeys }) => (
            <Section
              mvId={sectionNodeId(data.apiName, key)}
              key={key}
              title={list.title}
              count={list.rows.length}
              open={q ? true : !collapsed[key]}
              highlighted={highlighted === key}
              onToggle={() => toggle(key)}
              sectionRef={(el) => {
                refs.current[key] = el;
              }}
            >
              <ListTable
                list={list}
                rowKeys={rowKeys}
                sectionId={sectionNodeId(data.apiName, key)}
              />
            </Section>
          ))}

          {trees.map(({ key, tree }) => (
            <Section
              mvId={sectionNodeId(data.apiName, key)}
              key={key}
              title={tree.title}
              count={tree.nodes.length}
              open={q ? true : !collapsed[key]}
              highlighted={highlighted === key}
              onToggle={() => toggle(key)}
              sectionRef={(el) => {
                refs.current[key] = el;
              }}
            >
              <NestedTable
                items={tree.nodes}
                name={tree.title}
                scopeId={sectionNodeId(data.apiName, key)}
              />
              {tree.truncated && (
                <div role="status" style={{ padding: V.spacingMd, color: V.textMuted }}>
                  Showing {tree.nodeCount} elements; some nested or later elements are not displayed
                  (depth or size limit).
                </div>
              )}
            </Section>
          ))}

          {q && chips.length === 0 && (
            <div
              role="status"
              style={{
                padding: V.spacingLg,
                color: V.textMuted,
                border: `1px solid ${V.borderDefault}`,
                borderRadius: V.radiusLg,
                backgroundColor: V.bgSurface,
              }}
            >
              No matches for “{query.trim()}”.
            </div>
          )}

          {entries.length === 0 && data.lists.length === 0 && !data.trees?.length && (
            <div
              role="status"
              style={{
                padding: V.spacingLg,
                color: V.textMuted,
                border: `1px solid ${V.borderDefault}`,
                borderRadius: V.radiusLg,
                backgroundColor: V.bgSurface,
              }}
            >
              This file has no fields.
            </div>
          )}
        </div>
      </main>
      {panel}
    </div>
  );
}
