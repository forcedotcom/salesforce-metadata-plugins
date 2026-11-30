/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * The SINGLE source of truth for how the key/value panel slices parsed data into
 * sections and rows — shared by BOTH the host-side SelectionGraph projection
 * (`keyvaluetableSelectionGraph.ts`) and the panel UI (`ui/components/*`).
 *
 * Selection works by pure `Map.get(id)`: the id the SelectionGraph emits and the
 * `data-mv-id` the panel stamps must match byte-for-byte. Those ids are scoped by
 * the section keys, the visible-entry filter and the tree-row identity defined
 * here, so keeping ONE copy means the two sides cannot drift apart.
 *
 * This module is PURE (no `ui/`, no `react`), so the SelectionGraph may import it
 * without dragging the Vite-wiped `ui/` tree or `react` into the parser graph —
 * `__tests__/selectionGraphModuleGraph.test.ts` enforces that boundary.
 */

import type {
  KeyValueEntry,
  KeyValueTableData,
  KeyValueTreeNode,
} from './types/KeyValueTableData.js';

/** Section key of the ungrouped Field / Value table. */
export const SETTINGS_KEY = '__settings__';

/** Title of the ungrouped Field / Value table. */
export const SETTINGS_TITLE = 'Properties';

/** Same precedence as the parser's header title. */
const TITLE_KEYS = ['label', 'masterLabel', 'name', 'fullName'];

/** The entry the header card shows as the title, so the Fields table can skip it. */
export function titleKey(entries: KeyValueEntry[], title: string): string | undefined {
  return TITLE_KEYS.find((k) => entries.some((e) => e.key === k && e.value === title));
}

/**
 * The scalar entries the panel lists in its Field / Value tables. The header card
 * already shows the title, description, status and license, so those rows are skipped.
 */
export function visibleEntries(data: KeyValueTableData): KeyValueEntry[] {
  const shownAsTitle = titleKey(data.entries, data.title);
  const inHeader = (e: KeyValueEntry) =>
    (e.key === 'description' && e.value === data.description) ||
    (e.key === 'isActive' && data.status !== undefined) ||
    ((e.key === 'license' || e.key === 'userLicense') && e.value === data.license);
  return data.entries.filter((e) => e.key !== shownAsTitle && !inHeader(e));
}

/** Section key of the Field / Value table an entry belongs to. */
export function entrySectionKey(entry: KeyValueEntry): string {
  return entry.group ? `group:${entry.group}` : SETTINGS_KEY;
}

/** Title of the Field / Value table an entry belongs to. */
export function entrySectionTitle(entry: KeyValueEntry): string {
  return entry.group ?? SETTINGS_TITLE;
}

/**
 * Section keys that stay unique when titles repeat (a list and a tree can share a name):
 * `<prefix>:<title>`, with `#n` appended for the second and later occurrences.
 */
export function sectionKeys(prefix: string, titles: string[]): string[] {
  const seen = new Map<string, number>();
  return titles.map((t) => {
    const n = seen.get(t) ?? 0;
    seen.set(t, n + 1);
    return n === 0 ? `${prefix}:${t}` : `${prefix}:${t}#${n}`;
  });
}

/**
 * Identity of each row that survives a data refresh, a search filter and paging: its
 * cells, with a counter so identical rows stay distinct. Not the row number — a filter
 * or a page boundary changes that, and a row must keep its id.
 * Uses JSON encoding to avoid ambiguity from unescaped separators.
 */
export function listRowKeys(rows: string[][]): string[] {
  const seen = new Map<string, number>();
  return rows.map((row) => {
    // JSON.stringify ensures cells with separators are unambiguous
    const sig = JSON.stringify(row);
    const n = seen.get(sig) ?? 0;
    seen.set(sig, n + 1);
    return `${sig}#${n}`;
  });
}

/** A child that holds more elements (a nested collection), as opposed to a plain field. */
export const isTreeGroup = (n: KeyValueTreeNode): boolean =>
  (n.children?.length ?? 0) > 0 || n.truncated === true;

/** Nested children grouped by element name, in first-seen order. */
export function treeGroupsOf(item: KeyValueTreeNode): Array<[string, KeyValueTreeNode[]]> {
  const groups = new Map<string, KeyValueTreeNode[]>();
  for (const child of item.children ?? []) {
    if (isTreeGroup(child)) {
      const list = groups.get(child.key);
      if (list) {
        list.push(child);
      } else {
        groups.set(child.key, [child]);
      }
    }
  }
  return [...groups.entries()];
}

/** The plain-field children of a tree row: the values shown in its columns. */
export function treeFieldsOf(item: KeyValueTreeNode): KeyValueTreeNode[] {
  return (item.children ?? []).filter((c) => !isTreeGroup(c) && c.value !== undefined);
}

/**
 * Identity of each tree row that survives a data refresh: its summary and field values,
 * with a counter so identical rows stay distinct. Open state keys off this, not the row number.
 * Uses JSON encoding to avoid ambiguity from unescaped separators.
 */
export function treeRowKeys(items: KeyValueTreeNode[]): string[] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const fields = treeFieldsOf(item).map((f) => ({ key: f.key, value: f.value }));
    // JSON.stringify ensures field names/values with separators are unambiguous
    const sig = JSON.stringify({ summary: item.summary ?? '', fields });
    const n = seen.get(sig) ?? 0;
    seen.set(sig, n + 1);
    return `${sig}#${n}`;
  });
}
