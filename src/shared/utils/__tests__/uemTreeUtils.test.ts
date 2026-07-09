/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  convertToTreeNode,
  findNodeById,
  formatFieldLabel,
  formatFieldValue,
  TreeNode,
} from '../uemTreeUtils.js';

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
    it('should convert node and children recursively', () => {
      const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0.123456);
      const input = {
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

      const result = convertToTreeNode(input, 'root');

      expect(result.type).toBe('block');
      expect(result.definition).toBe('root/block');
      expect(result.attributes).toEqual({ type: 'HomePage' });
      expect(result.id).toContain('root-root/block-');
      expect(result.children).toHaveLength(1);
      expect(result.children?.[0].type).toBe('region');
      expect(result.children?.[0].children?.[0].type).toBe('field');

      randomSpy.mockRestore();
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
