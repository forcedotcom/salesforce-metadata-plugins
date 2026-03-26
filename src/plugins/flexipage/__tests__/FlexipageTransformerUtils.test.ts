/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  denormalizeFqn,
  extractApiName,
  ensureArray,
  buildFacetIndex,
  resolvePropertyValue,
  transformVisibilityRule,
} from '../transformer/FlexipageTransformerUtils';

describe('FlexipageTransformerUtils', () => {
  describe('denormalizeFqn', () => {
    it('should replace colons with slashes', () => {
      expect(denormalizeFqn('flexipage:recentItems')).toBe('flexipage/recentItems');
    });

    it('should handle multiple colons', () => {
      expect(denormalizeFqn('a:b:c:d')).toBe('a/b/c/d');
    });

    it('should return falsy value as-is for empty string', () => {
      expect(denormalizeFqn('')).toBe('');
    });

    it('should return string without colons unchanged', () => {
      expect(denormalizeFqn('noColons')).toBe('noColons');
    });
  });

  describe('extractApiName', () => {
    it('should extract name from .flexipage-meta.xml path', () => {
      expect(extractApiName('/path/to/MyPage.flexipage-meta.xml')).toBe('MyPage');
    });

    it('should return undefined for empty filePath', () => {
      expect(extractApiName('')).toBeUndefined();
    });

    it('should handle paths with only a filename', () => {
      expect(extractApiName('MyPage.flexipage-meta.xml')).toBe('MyPage');
    });

    it('should handle filename without flexipage extension', () => {
      expect(extractApiName('/path/to/SomeName.xml')).toBe('SomeName.xml');
    });
  });

  describe('ensureArray', () => {
    it('should wrap a single value in an array', () => {
      expect(ensureArray('value')).toEqual(['value']);
    });

    it('should return an existing array as-is', () => {
      expect(ensureArray(['a', 'b'])).toEqual(['a', 'b']);
    });
  });

  describe('buildFacetIndex', () => {
    it('should index only Facet-type regions', () => {
      const regions = [
        { name: 'main', type: 'Region', itemInstances: [] },
        { name: 'bodyFacet', type: 'Facet', itemInstances: [] },
        { name: 'sidebar', type: 'Region', itemInstances: [] },
      ];
      const index = buildFacetIndex(regions as any);
      expect(index.size).toBe(1);
      expect(index.has('bodyFacet')).toBe(true);
    });

    it('should return empty map when no Facet regions exist', () => {
      const regions = [{ name: 'main', type: 'Region', itemInstances: [] }];
      const index = buildFacetIndex(regions as any);
      expect(index.size).toBe(0);
    });
  });

  describe('resolvePropertyValue', () => {
    it('should return string value for simple property', () => {
      expect(resolvePropertyValue({ name: 'key', value: 'hello' } as any)).toBe('hello');
    });

    it('should return undefined when value is undefined', () => {
      expect(resolvePropertyValue({ name: 'key' } as any)).toBeUndefined();
    });

    it('should flatten valueList items', () => {
      const prop = {
        name: 'entities',
        valueList: {
          valueListItems: [{ value: 'Account' }, { value: 'Contact' }],
        },
      };
      expect(resolvePropertyValue(prop as any)).toEqual(['Account', 'Contact']);
    });
  });

  describe('transformVisibilityRule', () => {
    it('should transform a visibility rule with criteria', () => {
      const rule = {
        booleanFilter: '1 AND 2',
        criteria: [
          { leftValue: '{!Record.Name}', operator: 'EQUAL', rightValue: 'Test' },
          { leftValue: '{!Record.Type}', operator: 'NE', rightValue: 'Other' },
        ],
      };
      const result = transformVisibilityRule(rule as any);
      expect(result.booleanFilter).toBe('1 AND 2');
      expect(result.criteria).toHaveLength(2);
      expect(result.criteria[0]).toEqual({
        leftValue: '{!Record.Name}',
        operator: 'EQUAL',
        rightValue: 'Test',
      });
      expect(result.criteria[1]).toEqual({
        leftValue: '{!Record.Type}',
        operator: 'NE',
        rightValue: 'Other',
      });
    });
  });
});
