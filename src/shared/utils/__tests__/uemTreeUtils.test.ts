/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  convertToTreeNode,
  flattenToSelectableNodes,
  findNodeById,
  formatFieldLabel,
  formatFieldValue,
  TreeNode,
} from '../uemTreeUtils.js';
import type { UEMFragment } from '../../uem/types/UemMetadata.js';

describe('uemTreeUtils', () => {
  describe('formatFieldLabel', () => {
    it('should format camelCase key to title case', () => {
      expect(formatFieldLabel('masterLabel')).toBe('Master Label');
    });

    it('should format snake_case key to title case', () => {
      expect(formatFieldLabel('master_label')).toBe('Master label');
    });
  });

  describe('formatFieldValue', () => {
    it('should format null and undefined as dash', () => {
      expect(formatFieldValue(null)).toBe('-');
      expect(formatFieldValue(undefined)).toBe('-');
    });

    it('should format boolean as Yes/No', () => {
      expect(formatFieldValue(true)).toBe('Yes');
      expect(formatFieldValue(false)).toBe('No');
    });

    it('should stringify object values', () => {
      expect(formatFieldValue({ a: 1 })).toBe('{"a":1}');
    });

    it('should keep data bindings unchanged', () => {
      expect(formatFieldValue('{!$Record.Name}')).toBe('{!$Record.Name}');
    });

    it('should convert primitive values to string', () => {
      expect(formatFieldValue(42)).toBe('42');
    });
  });

  describe('convertToTreeNode', () => {
    const input = {
      type: 'block' as const,
      definition: 'root/block',
      attributes: { type: 'HomePage' },
      children: [
        {
          type: 'region' as const,
          name: 'main',
          children: [{ type: 'field' as const, definition: 'force/detailPanel' }],
        },
      ],
    };

    it('should convert node and children recursively', () => {
      const result = convertToTreeNode(input);

      expect(result.type).toBe('block');
      expect(result.definition).toBe('root/block');
      expect(result.attributes).toEqual({ type: 'HomePage' });
      // SelectionGraph (C4): ids are now deterministic (type_<hash8>), NOT
      // Math.random()-based. This is what lets host + render agree on ids.
      expect(result.id).toMatch(/^block_[0-9a-f]{8}$/);
      expect(result.children).toHaveLength(1);
      expect(result.children?.[0].type).toBe('region');
      expect(result.children?.[0].children?.[0].type).toBe('field');
    });

    it('produces STABLE ids across repeated conversions (no Math.random)', () => {
      // The old random-id impl could never satisfy this — it is the whole point
      // of C4: the parser (host) and the UI (render) derive identical ids.
      expect(convertToTreeNode(input).id).toBe(convertToTreeNode(input).id);
      expect(convertToTreeNode(input).children?.[0].id).toBe(
        convertToTreeNode(input).children?.[0].id
      );
    });
  });

  describe('flattenToSelectableNodes (SelectionGraph / C1)', () => {
    const fragment: UEMFragment = {
      type: 'block',
      definition: 'root/block',
      attributes: { type: 'HomePage' },
      children: [
        {
          type: 'region',
          name: 'main',
          children: [{ type: 'field', definition: 'force/detailPanel' }],
        },
      ],
    };

    it('emits one SelectableNode per element, all attributed to the file', () => {
      const nodes = flattenToSelectableNodes(fragment, 'MyPage.flexipage-meta.xml');
      expect(nodes.map((n) => n.type)).toEqual(['block', 'region', 'field']);
      expect(nodes.every((n) => n.filePath === 'MyPage.flexipage-meta.xml')).toBe(true);
      // parent linkage is by id
      expect(nodes[1].parentId).toBe(nodes[0].id);
      expect(nodes[2].parentId).toBe(nodes[1].id);
    });

    it('ACCEPTANCE: node ids === the ids convertToTreeNode renders (host==render)', () => {
      // The crux of B3: the parser-emitted node id and the UI-rendered data-mv-id
      // are identical, so the generic engine resolves selection by pure lookup.
      const nodes = flattenToSelectableNodes(fragment, 'f.xml');
      const tree = convertToTreeNode(fragment);
      expect(nodes[0].id).toBe(tree.id);
      expect(nodes[1].id).toBe(tree.children?.[0].id);
      expect(nodes[2].id).toBe(tree.children?.[0].children?.[0].id);
    });
  });

  describe('findNodeById', () => {
    const tree: TreeNode[] = [
      {
        id: 'root',
        type: 'block',
        definition: 'root/block',
        children: [
          {
            id: 'region-main',
            type: 'region',
            name: 'main',
            children: [
              {
                id: 'field-name',
                type: 'field',
                definition: 'force/recordField',
              },
            ],
          },
        ],
      },
    ];

    it('should find root node with null parent', () => {
      const result = findNodeById('root', tree);
      expect(result.node?.id).toBe('root');
      expect(result.parent).toBeNull();
    });

    it('should find nested node and return its parent', () => {
      const result = findNodeById('field-name', tree);
      expect(result.node?.id).toBe('field-name');
      expect(result.parent?.id).toBe('region-main');
    });

    it('should return nulls when node is not found', () => {
      const result = findNodeById('does-not-exist', tree);
      expect(result.node).toBeNull();
      expect(result.parent).toBeNull();
    });
  });
});
