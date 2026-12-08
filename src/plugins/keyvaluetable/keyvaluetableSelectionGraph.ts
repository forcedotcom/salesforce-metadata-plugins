/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * KeyValueTable's SelectionGraph projection (vibe-edit).
 *
 * SELF-CONTAINED: imports only `./types/*`, the pure root-level `./panelModel.js`
 * and `@salesforce/metadata-core-sdk`. It never value-imports `ui/` (Vite wipes it
 * from the published package) or `react`.
 *
 * The id helpers below are used by BOTH the parser (via `keyvaluetableSelectableNodes`)
 * and the panel (`data-mv-id`), so ids agree byte-for-byte by construction.
 *
 * Node kinds: `metadata` (the file) > `section` (a Field/Value, list or tree table)
 * > `property` (a Field/Value row) | `row` (a list row) | `treeNode` (a tree row, which
 * nests further `treeNode`s under its expandable detail).
 */

import { structuralId, type SelectableNode } from '@salesforce/metadata-core-sdk';
import type { KeyValueTableData, KeyValueTreeNode } from './types/KeyValueTableData.js';
import {
  SETTINGS_KEY,
  entrySectionKey,
  entrySectionTitle,
  listRowKeys,
  sectionKeys,
  treeGroupsOf,
  treeRowKeys,
  visibleEntries,
} from './panelModel.js';

// Caps to prevent unbounded payloads in large files
const MAX_NODES = 5000; // Hard cap; most files won't reach this
const MAX_ATTRIBUTE_LENGTH = 1024; // Truncate attribute values beyond this

export function metadataNodeId(apiName: string): string {
  return structuralId('', 'metadata', apiName);
}

export function sectionNodeId(apiName: string, sectionKey: string): string {
  return structuralId(metadataNodeId(apiName), 'section', sectionKey);
}

export function propertyNodeId(sectionId: string, entryKey: string): string {
  return structuralId(sectionId, 'property', entryKey);
}

/** `rowKey` comes from `listRowKeys` — content-addressed, so it survives search and paging. */
export function listRowNodeId(sectionId: string, rowKey: string): string {
  return structuralId(sectionId, 'row', rowKey);
}

/**
 * `scopeId` is the owning section (top-level table) or the parent tree row (nested table);
 * `name` is the table's name; `rowKey` comes from `treeRowKeys`.
 */
export function treeNodeId(scopeId: string, name: string, rowKey: string): string {
  return structuralId(scopeId, 'treeNode', `${name}:${rowKey}`);
}

function treeRows(
  items: KeyValueTreeNode[],
  name: string,
  scopeId: string,
  out: SelectableNode[]
): void {
  const keys = treeRowKeys(items);
  items.forEach((item, i) => {
    const id = treeNodeId(scopeId, name, keys[i]);
    out.push({
      id,
      type: 'treeNode',
      apiName: item.summary ?? `${name} ${i + 1}`,
      parentId: scopeId,
      attributes: { element: name },
    });
    for (const [groupName, children] of treeGroupsOf(item)) {
      treeRows(children, groupName, id, out);
    }
  });
}

function rowAttributes(columns: string[], row: string[]): Record<string, string> {
  const attrs: Record<string, string> = {};
  columns.forEach((c, j) => {
    if (row[j]) {
      // Truncate long attribute values to avoid unbounded payload
      attrs[c] =
        row[j].length > MAX_ATTRIBUTE_LENGTH
          ? row[j].substring(0, MAX_ATTRIBUTE_LENGTH) + '…'
          : row[j];
    }
  });
  return attrs;
}

/**
 * Flat node list matching, 1:1, the elements the panel stamps with `data-mv-id`.
 *
 * NOTE: Nodes are emitted for all list rows and tree nodes, including those not currently
 * in the DOM (paged list rows, collapsed tree nodes). Marquee selection can only reach
 * rendered elements, so unopened/unpaged rows cannot be selected even though their nodes
 * exist. Node count is capped to prevent unbounded payloads in very large files.
 */
export function keyvaluetableSelectableNodes(data: KeyValueTableData): SelectableNode[] {
  const out: SelectableNode[] = [];
  const rootId = metadataNodeId(data.apiName);
  out.push({
    id: rootId,
    type: 'metadata',
    apiName: data.apiName,
    attributes: { metadataType: data.metadataType, title: data.title },
  });

  // Field / Value tables: ungrouped first, then one per named group (as the panel orders them).
  const tables: Array<{ key: string; title: string; entries: ReturnType<typeof visibleEntries> }> =
    [];
  for (const e of visibleEntries(data)) {
    const key = entrySectionKey(e);
    let table = tables.find((t) => t.key === key);
    if (!table) {
      table = { key, title: entrySectionTitle(e), entries: [] };
      tables.push(table);
    }
    table.entries.push(e);
  }
  tables.sort((a, b) => Number(a.key !== SETTINGS_KEY) - Number(b.key !== SETTINGS_KEY));
  for (const table of tables) {
    const sectionId = sectionNodeId(data.apiName, table.key);
    out.push({
      id: sectionId,
      type: 'section',
      apiName: table.title,
      parentId: rootId,
      attributes: { kind: 'properties' },
    });
    for (const e of table.entries) {
      out.push({
        id: propertyNodeId(sectionId, e.key),
        type: 'property',
        apiName: e.key,
        parentId: sectionId,
        attributes: { value: e.value },
      });
    }
  }

  const listKeys = sectionKeys(
    'list',
    data.lists.map((l) => l.title)
  );
  data.lists.forEach((list, i) => {
    if (out.length >= MAX_NODES) {
      return;
    } // Stop emitting if cap reached
    const sectionId = sectionNodeId(data.apiName, listKeys[i]);
    out.push({
      id: sectionId,
      type: 'section',
      apiName: list.title,
      parentId: rootId,
      attributes: { kind: 'list' },
    });
    const rowKeys = listRowKeys(list.rows);
    list.rows.forEach((row, r) => {
      if (out.length >= MAX_NODES) {
        return;
      } // Stop emitting if cap reached
      out.push({
        id: listRowNodeId(sectionId, rowKeys[r]),
        type: 'row',
        apiName: row[0] || `${list.title} ${r + 1}`,
        parentId: sectionId,
        attributes: rowAttributes(list.columns, row),
      });
    });
  });

  const trees = data.trees ?? [];
  const treeKeys = sectionKeys(
    'tree',
    trees.map((t) => t.title)
  );
  trees.forEach((tree, i) => {
    if (out.length >= MAX_NODES) {
      return;
    } // Stop emitting if cap reached
    const sectionId = sectionNodeId(data.apiName, treeKeys[i]);
    out.push({
      id: sectionId,
      type: 'section',
      apiName: tree.title,
      parentId: rootId,
      attributes: { kind: 'tree' },
    });
    treeRows(tree.nodes, tree.title, sectionId, out);
  });

  return out;
}
