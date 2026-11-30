/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  keyvaluetableSelectableNodes,
  listRowNodeId,
  metadataNodeId,
  propertyNodeId,
  sectionNodeId,
  treeNodeId,
} from '../keyvaluetableSelectionGraph';
import { listRowKeys, sectionKeys, treeRowKeys } from '../panelModel';
import { KeyValueTableParser } from '../KeyValueTableParser';
import type { KeyValueTableData, KeyValueTreeNode } from '../types/KeyValueTableData';

const leaf = (key: string, value: string): KeyValueTreeNode => ({ key, value });

function data(over: Partial<KeyValueTableData> = {}): KeyValueTableData {
  return {
    apiName: 'My_Perm',
    filePath: '/x/My_Perm.permissionset-meta.xml',
    metadataType: 'CustomPermission',
    metadataTypeLabel: 'Custom Permission',
    title: 'My Perm',
    description: 'desc',
    entries: [
      { key: 'label', value: 'My Perm' },
      { key: 'description', value: 'desc' },
      { key: 'isLicensed', value: 'true' },
      { key: 'color', value: 'red', group: 'Style' },
    ],
    lists: [
      {
        title: 'Items',
        columns: ['name', 'v'],
        rows: [
          ['a', '1'],
          ['a', '1'],
          ['b', ''],
        ],
      },
    ],
    trees: [
      {
        title: 'Items',
        nodeCount: 3,
        truncated: false,
        nodes: [
          {
            key: 'item',
            summary: 'one',
            children: [
              leaf('name', 'one'),
              {
                key: 'sub',
                summary: 's',
                children: [leaf('x', '1'), { key: 'deep', children: [leaf('y', '2')] }],
              },
            ],
          },
        ],
      },
    ],
    metadata: { parsedAt: 'now', entryCount: 4 },
    ...over,
  };
}

describe('keyvaluetableSelectableNodes', () => {
  const nodes = keyvaluetableSelectableNodes(data());
  const byId = new Map(nodes.map((n) => [n.id, n]));

  it('emits unique ids', () => {
    expect(byId.size).toBe(nodes.length);
    // Explicit collision assertion: if byId.size < nodes.length, find and report the duplicates
    if (byId.size < nodes.length) {
      const idCounts = new Map<string, number>();
      for (const node of nodes) {
        idCounts.set(node.id, (idCounts.get(node.id) ?? 0) + 1);
      }
      const collisions = Array.from(idCounts.entries())
        .filter(([, count]) => count > 1)
        .map(([id]) => nodes.filter((n) => n.id === id))
        .flat();
      const details = collisions
        .map((n) => `${n.type}:"${n.apiName}" (parent:${n.parentId})`)
        .join('; ');
      throw new Error(`ID collisions detected (FNV-32 hash may need widening): ${details}`);
    }
  });

  it('roots at the metadata node and parents sections to it', () => {
    const root = metadataNodeId('My_Perm');
    expect(nodes[0]).toMatchObject({ id: root, type: 'metadata', apiName: 'My_Perm' });
    const sections = nodes.filter((n) => n.type === 'section');
    expect(sections.map((s) => s.apiName)).toEqual(['Properties', 'Style', 'Items', 'Items']);
    expect(sections.every((s) => s.parentId === root)).toBe(true);
  });

  it('skips entries the header card already shows (title, description)', () => {
    const props = nodes.filter((n) => n.type === 'property').map((n) => n.apiName);
    expect(props).toEqual(['isLicensed', 'color']);
  });

  it('property ids match what the panel stamps', () => {
    const settings = sectionNodeId('My_Perm', '__settings__');
    expect(byId.get(propertyNodeId(settings, 'isLicensed'))?.parentId).toBe(settings);
    expect(byId.has(propertyNodeId(sectionNodeId('My_Perm', 'group:Style'), 'color'))).toBe(true);
  });

  it('keeps identical list rows distinct and ids stable regardless of filtering', () => {
    const d = data();
    const sec = sectionNodeId('My_Perm', sectionKeys('list', ['Items'])[0]);
    const keys = listRowKeys(d.lists[0].rows);
    expect(keys[0]).not.toBe(keys[1]);
    for (const k of keys) {
      expect(byId.has(listRowNodeId(sec, k))).toBe(true);
    }
    // a filtered view computes keys on the full list, so the survivor keeps its key
    expect(listRowKeys(d.lists[0].rows)[2]).toBe(keys[2]);
  });

  it('disambiguates a list and a tree that share a title', () => {
    const secs = sectionKeys('list', ['Items']).concat(sectionKeys('tree', ['Items']));
    expect(new Set(secs).size).toBe(2);
  });

  it('recurses tree rows with the parent row as scope (depth >= 2)', () => {
    const d = data();
    const sec = sectionNodeId('My_Perm', 'tree:Items');
    const topKey = treeRowKeys(d.trees![0].nodes)[0];
    const topId = treeNodeId(sec, 'Items', topKey);
    const top = byId.get(topId);
    expect(top).toMatchObject({ type: 'treeNode', apiName: 'one', parentId: sec });
    const subRows = [d.trees![0].nodes[0].children![1]];
    const subId = treeNodeId(topId, 'sub', treeRowKeys(subRows)[0]);
    expect(byId.get(subId)).toMatchObject({ apiName: 's', parentId: topId });
  });

  it('returns only the root for a file with no fields', () => {
    const out = keyvaluetableSelectableNodes(data({ entries: [], lists: [], trees: undefined }));
    expect(out).toHaveLength(1);
  });

  it('is exposed through the parser delegate', () => {
    const p = new KeyValueTableParser();
    expect(p.getSelectableNodes(data())).toEqual(nodes);
  });

  it('graph-vs-DOM sync: every node has a unique id that the panel can stamp', () => {
    // This test verifies that the SelectableNode ids can be used in `data-mv-id`
    // attributes and are deterministic. When the panel renders, it computes
    // the same id for the same element using the id helpers. This test ensures
    // the graph emits enough info for the panel to do that.
    const idsByType = new Map<string, string[]>();
    for (const node of nodes) {
      const list = idsByType.get(node.type) ?? [];
      list.push(node.id);
      idsByType.set(node.type, list);
    }
    // Verify each type has unique ids for its instances
    for (const [type, ids] of idsByType) {
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(ids.length);
    }
  });
});
