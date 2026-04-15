/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { matchesFilePattern } from '../patternMatcher.js';

describe('matchesFilePattern', () => {
  describe('leading wildcard patterns (*.ext)', () => {
    it('should match files ending with the pattern suffix', () => {
      expect(matchesFilePattern('MyPage.flexipage-meta.xml', '*.flexipage-meta.xml')).toBe(true);
      expect(matchesFilePattern('/path/to/MyPage.flexipage-meta.xml', '*.flexipage-meta.xml')).toBe(
        true
      );
      expect(matchesFilePattern('simple.xml', '*.xml')).toBe(true);
    });

    it('should not match files with different extensions', () => {
      expect(matchesFilePattern('MyPage.xml', '*.flexipage-meta.xml')).toBe(false);
      expect(matchesFilePattern('test.txt', '*.xml')).toBe(false);
    });
  });

  describe('trailing wildcard patterns (prefix.*)', () => {
    it('should match files starting with the pattern prefix', () => {
      expect(matchesFilePattern('config.json', 'config.*')).toBe(true);
      expect(matchesFilePattern('config.xml', 'config.*')).toBe(true);
      expect(matchesFilePattern('config.', 'config.*')).toBe(true);
    });

    it('should not match files with different prefixes', () => {
      expect(matchesFilePattern('myconfig.json', 'config.*')).toBe(false);
      expect(matchesFilePattern('test.json', 'config.*')).toBe(false);
    });
  });

  describe('exact match patterns', () => {
    it('should match files with exact names', () => {
      expect(matchesFilePattern('config.json', 'config.json')).toBe(true);
      expect(matchesFilePattern('/path/to/config.json', 'config.json')).toBe(true);
    });

    it('should not match files with different names', () => {
      expect(matchesFilePattern('other.json', 'config.json')).toBe(false);
    });
  });

  describe('suffix match patterns (.ext)', () => {
    it('should match files ending with the suffix', () => {
      expect(matchesFilePattern('Account.object-meta.xml', '.object-meta.xml')).toBe(true);
      expect(matchesFilePattern('/path/to/Contact.object-meta.xml', '.object-meta.xml')).toBe(true);
      expect(matchesFilePattern('test.field-meta.xml', '.field-meta.xml')).toBe(true);
    });

    it('should not match files with different suffixes', () => {
      expect(matchesFilePattern('Account.xml', '.object-meta.xml')).toBe(false);
      expect(matchesFilePattern('test.txt', '.xml')).toBe(false);
    });
  });

  describe('edge cases', () => {
    it('should handle empty strings', () => {
      expect(matchesFilePattern('', '')).toBe(true);
      expect(matchesFilePattern('file.txt', '')).toBe(true);
      expect(matchesFilePattern('', 'pattern')).toBe(false);
    });

    it('should handle patterns with only wildcards', () => {
      expect(matchesFilePattern('anything', '*')).toBe(true);
      expect(matchesFilePattern('', '*')).toBe(true);
    });

    it('should handle complex paths', () => {
      expect(
        matchesFilePattern('/very/long/path/to/MyPage.flexipage-meta.xml', '*.flexipage-meta.xml')
      ).toBe(true);
      expect(matchesFilePattern('C:\\Windows\\Path\\file.xml', '*.xml')).toBe(true);
    });
  });
});
