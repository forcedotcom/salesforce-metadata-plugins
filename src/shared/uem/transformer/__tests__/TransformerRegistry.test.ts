/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { ITransformer } from '../ITransformer.js';
import { TransformerRegistry } from '../TransformerRegistry.js';

function createMockTransformer(name: string): ITransformer {
  return {
    transform: jest.fn(async () => ({
      fragment: {
        definition: `mock/${name}`,
        type: 'block' as const,
      },
      metadata: {
        sourceType: 'Mock',
        transformedAt: new Date().toISOString(),
        blockCount: 1,
      },
    })),
  };
}

describe('TransformerRegistry', () => {
  let registry: TransformerRegistry;

  beforeEach(() => {
    registry = new TransformerRegistry();
  });

  describe('register', () => {
    it('should register and return transformer for wildcard suffix pattern', () => {
      const transformer = createMockTransformer('flexipage');
      registry.register('*.flexipage-meta.xml', transformer);

      expect(registry.getTransformer('/path/Account.flexipage-meta.xml')).toBe(transformer);
    });

    it('should register and return transformer for suffix pattern without wildcard', () => {
      const transformer = createMockTransformer('flow');
      registry.register('.flow-meta.xml', transformer);

      expect(registry.getTransformer('/path/MyFlow.flow-meta.xml')).toBe(transformer);
    });

    it('should register and return transformer for exact pattern', () => {
      const transformer = createMockTransformer('exact');
      registry.register('/exact/path/file.xml', transformer);

      expect(registry.getTransformer('/exact/path/file.xml')).toBe(transformer);
    });
  });

  describe('getTransformer', () => {
    it('should return undefined when no matching transformer exists', () => {
      registry.register('*.flexipage-meta.xml', createMockTransformer('flexipage'));

      expect(registry.getTransformer('/path/MyFlow.flow-meta.xml')).toBeUndefined();
    });

    it('should return first matching transformer when multiple patterns match', () => {
      const first = createMockTransformer('first');
      const second = createMockTransformer('second');

      registry.register('.xml', first);
      registry.register('*.flexipage-meta.xml', second);

      expect(registry.getTransformer('/path/Test.flexipage-meta.xml')).toBe(first);
    });
  });

  describe('hasTransformer', () => {
    it('should return true when a transformer is registered for file path', () => {
      registry.register('*.flexipage-meta.xml', createMockTransformer('flexipage'));

      expect(registry.hasTransformer('/path/Account.flexipage-meta.xml')).toBe(true);
    });

    it('should return false when no transformer is registered for file path', () => {
      registry.register('*.flexipage-meta.xml', createMockTransformer('flexipage'));

      expect(registry.hasTransformer('/path/MyFlow.flow-meta.xml')).toBe(false);
    });
  });

  describe('getRegisteredPatterns', () => {
    it('should return registered patterns in insertion order', () => {
      registry.register('*.flexipage-meta.xml', createMockTransformer('flexipage'));
      registry.register('.flow-meta.xml', createMockTransformer('flow'));
      registry.register('/exact/path/file.xml', createMockTransformer('exact'));

      expect(registry.getRegisteredPatterns()).toEqual([
        '*.flexipage-meta.xml',
        '.flow-meta.xml',
        '/exact/path/file.xml',
      ]);
    });

    it('should return empty array when no patterns are registered', () => {
      expect(registry.getRegisteredPatterns()).toEqual([]);
    });
  });
});
