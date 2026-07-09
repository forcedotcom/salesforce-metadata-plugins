/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { VizDependentPathsHelper } from '../vizDependentPathsHelper.js';
import { type IFileSystem, ErrorCategory } from '@salesforce/metadata-core-sdk';

// Helper to create mock file system
function createMockFileSystem(): jest.Mocked<IFileSystem> {
  return {
    readFile: jest.fn(),
    writeFile: jest.fn(),
    exists: jest.fn(),
    getMetadata: jest.fn(),
    readDirectory: jest.fn(),
    findFiles: jest.fn(),
    getWorkspaceRoot: jest.fn(),
    normalizePath: jest.fn(),
    separator: '/',
    basename: jest.fn((p: string) => p.split('/').pop() || ''),
    dirname: jest.fn((p: string) => {
      const lastSlash = p.lastIndexOf('/');
      return lastSlash >= 0 ? p.substring(0, lastSlash) : p;
    }),
    join: jest.fn((...args: string[]) => args.join('/')),
    extname: jest.fn(),
    parse: jest.fn((p: string) => ({
      root: '/',
      dir: p.substring(0, p.lastIndexOf('/')),
      base: p.split('/').pop() || '',
      ext: '',
      name: '',
    })),
    relative: jest.fn(),
    resolve: jest.fn(),
    isAbsolute: jest.fn(),
  } as unknown as jest.Mocked<IFileSystem>;
}

describe('VizDependentPathsHelper', () => {
  let mockFileSystem: jest.Mocked<IFileSystem>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockFileSystem = createMockFileSystem();
  });

  describe('constructor', () => {
    it('should throw Configuration error when fileSystem is null', () => {
      expect(() => new VizDependentPathsHelper(null as any)).toThrow();
      try {
        new VizDependentPathsHelper(null as any);
      } catch (error: any) {
        expect(error.category).toBe(ErrorCategory.Configuration);
        expect(error.message).toContain('fileSystem is required');
      }
    });

    it('should throw Configuration error when fileSystem is undefined', () => {
      expect(() => new VizDependentPathsHelper(undefined as any)).toThrow();
      try {
        new VizDependentPathsHelper(undefined as any);
      } catch (error: any) {
        expect(error.category).toBe(ErrorCategory.Configuration);
        expect(error.message).toContain('fileSystem is required');
      }
    });

    it('should accept a valid fileSystem without throwing', () => {
      expect(() => new VizDependentPathsHelper(mockFileSystem)).not.toThrow();
    });
  });

  describe('findFilesInSiblingDirectory', () => {
    let helper: VizDependentPathsHelper;

    beforeEach(() => {
      helper = new VizDependentPathsHelper(mockFileSystem);
    });

    it('should return [filePath] when sibling directory does not exist', async () => {
      const filePath = '/test/objects/Account/Account.object-meta.xml';
      mockFileSystem.exists.mockResolvedValue(false);

      const result = await helper.findFilesInSiblingDirectory(
        filePath,
        'fields',
        '*.field-meta.xml'
      );

      expect(result).toEqual([filePath]);
      expect(mockFileSystem.exists).toHaveBeenCalledWith('/test/objects/Account/fields');
    });

    it('should return [filePath] when readDirectory fails', async () => {
      const filePath = '/test/objects/Account/Account.object-meta.xml';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: false,
        error: { message: 'Failed to read directory' },
      });

      const result = await helper.findFilesInSiblingDirectory(
        filePath,
        'fields',
        '*.field-meta.xml'
      );

      expect(result).toEqual([filePath]);
    });

    it('should return matching files plus the main file', async () => {
      const filePath = '/test/objects/Account/Account.object-meta.xml';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: true,
        data: [
          {
            name: 'Name__c.field-meta.xml',
            isFile: true,
            isDirectory: false,
            isSymbolicLink: false,
          },
          {
            name: 'Email__c.field-meta.xml',
            isFile: true,
            isDirectory: false,
            isSymbolicLink: false,
          },
          { name: 'readme.txt', isFile: true, isDirectory: false, isSymbolicLink: false },
        ],
      });

      const result = await helper.findFilesInSiblingDirectory(
        filePath,
        'fields',
        '*.field-meta.xml'
      );

      expect(result).toContain('/test/objects/Account/fields/Name__c.field-meta.xml');
      expect(result).toContain('/test/objects/Account/fields/Email__c.field-meta.xml');
      expect(result).toContain(filePath);
      expect(result).not.toContain('/test/objects/Account/fields/readme.txt');
    });

    it('should filter files by wildcard suffix pattern (*.field-meta.xml)', async () => {
      const filePath = '/test/objects/Account/Account.object-meta.xml';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: true,
        data: [
          {
            name: 'Field1__c.field-meta.xml',
            isFile: true,
            isDirectory: false,
            isSymbolicLink: false,
          },
          {
            name: 'Field2__c.object-meta.xml',
            isFile: true,
            isDirectory: false,
            isSymbolicLink: false,
          },
          { name: 'test.txt', isFile: true, isDirectory: false, isSymbolicLink: false },
        ],
      });

      const result = await helper.findFilesInSiblingDirectory(
        filePath,
        'fields',
        '*.field-meta.xml'
      );

      expect(result).toContain('/test/objects/Account/fields/Field1__c.field-meta.xml');
      expect(result).not.toContain('/test/objects/Account/fields/Field2__c.object-meta.xml');
      expect(result).not.toContain('/test/objects/Account/fields/test.txt');
    });

    it('should not include files that do not match the pattern', async () => {
      const filePath = '/test/objects/Account/Account.object-meta.xml';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: true,
        data: [
          { name: 'Match.field-meta.xml', isFile: true, isDirectory: false, isSymbolicLink: false },
          { name: 'NoMatch.xml', isFile: true, isDirectory: false, isSymbolicLink: false },
        ],
      });

      const result = await helper.findFilesInSiblingDirectory(
        filePath,
        'fields',
        '*.field-meta.xml'
      );

      expect(result).toContain('/test/objects/Account/fields/Match.field-meta.xml');
      expect(result).not.toContain('/test/objects/Account/fields/NoMatch.xml');
    });

    it('should not include directory entries', async () => {
      const filePath = '/test/objects/Account/Account.object-meta.xml';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: true,
        data: [
          {
            name: 'Field__c.field-meta.xml',
            isFile: true,
            isDirectory: false,
            isSymbolicLink: false,
          },
          { name: 'subdir', isFile: false, isDirectory: true, isSymbolicLink: false },
        ],
      });

      const result = await helper.findFilesInSiblingDirectory(
        filePath,
        'fields',
        '*.field-meta.xml'
      );

      expect(result).toContain('/test/objects/Account/fields/Field__c.field-meta.xml');
      expect(result).not.toContain('/test/objects/Account/fields/subdir');
    });

    it('should always include the main filePath in results', async () => {
      const filePath = '/test/objects/Account/Account.object-meta.xml';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: true,
        data: [],
      });

      const result = await helper.findFilesInSiblingDirectory(
        filePath,
        'fields',
        '*.field-meta.xml'
      );

      expect(result).toContain(filePath);
    });
  });

  describe('findParentFile', () => {
    let helper: VizDependentPathsHelper;

    beforeEach(() => {
      helper = new VizDependentPathsHelper(mockFileSystem);
    });

    it('should find parent file matching pattern in parent directory', async () => {
      const filePath = '/test/objects/Account/fields/Name__c.field-meta.xml';
      mockFileSystem.exists.mockResolvedValue(true);
      // First call reads the fields directory (no match)
      // Second call reads the Account directory (has match)
      mockFileSystem.readDirectory
        .mockResolvedValueOnce({
          success: true,
          data: [
            {
              name: 'Name__c.field-meta.xml',
              isFile: true,
              isDirectory: false,
              isSymbolicLink: false,
            },
          ],
        })
        .mockResolvedValueOnce({
          success: true,
          data: [
            {
              name: 'Account.object-meta.xml',
              isFile: true,
              isDirectory: false,
              isSymbolicLink: false,
            },
            { name: 'fields', isFile: false, isDirectory: true, isSymbolicLink: false },
          ],
        });

      const result = await helper.findParentFile(filePath, '*.object-meta.xml');

      expect(result).toBe('/test/objects/Account/Account.object-meta.xml');
    });

    it('should search up multiple levels', async () => {
      const filePath = '/test/objects/Account/fields/custom/Name__c.field-meta.xml';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory
        .mockResolvedValueOnce({
          success: true,
          data: [
            {
              name: 'Name__c.field-meta.xml',
              isFile: true,
              isDirectory: false,
              isSymbolicLink: false,
            },
          ],
        })
        .mockResolvedValueOnce({
          success: true,
          data: [{ name: 'custom', isFile: false, isDirectory: true, isSymbolicLink: false }],
        })
        .mockResolvedValueOnce({
          success: true,
          data: [
            {
              name: 'Account.object-meta.xml',
              isFile: true,
              isDirectory: false,
              isSymbolicLink: false,
            },
            { name: 'fields', isFile: false, isDirectory: true, isSymbolicLink: false },
          ],
        });

      const result = await helper.findParentFile(filePath, '*.object-meta.xml');

      expect(result).toBe('/test/objects/Account/Account.object-meta.xml');
    });

    it('should return null when no match within MAX_PARENT_LEVELS (5)', async () => {
      const filePath = '/a/b/c/d/e/f/g/test.field-meta.xml';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: true,
        data: [
          { name: 'test.field-meta.xml', isFile: true, isDirectory: false, isSymbolicLink: false },
        ],
      });

      const result = await helper.findParentFile(filePath, '*.object-meta.xml');

      expect(result).toBeNull();
      // Should search up to 5 levels
      expect(mockFileSystem.readDirectory).toHaveBeenCalledTimes(5);
    });

    it('should return null when reaching root directory', async () => {
      const filePath = '/test.field-meta.xml';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: true,
        data: [
          { name: 'test.field-meta.xml', isFile: true, isDirectory: false, isSymbolicLink: false },
        ],
      });

      const result = await helper.findParentFile(filePath, '*.object-meta.xml');

      expect(result).toBeNull();
    });

    it('should return null when a directory does not exist', async () => {
      const filePath = '/test/objects/Account/fields/Name__c.field-meta.xml';
      mockFileSystem.exists.mockResolvedValue(false);

      const result = await helper.findParentFile(filePath, '*.object-meta.xml');

      expect(result).toBeNull();
    });

    it('should return null when readDirectory fails', async () => {
      const filePath = '/test/objects/Account/fields/Name__c.field-meta.xml';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: false,
        error: { message: 'Failed to read' },
      });

      const result = await helper.findParentFile(filePath, '*.object-meta.xml');

      expect(result).toBeNull();
    });

    it('should match exact filename pattern', async () => {
      const filePath = '/test/objects/Account/fields/Name__c.field-meta.xml';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory
        .mockResolvedValueOnce({
          success: true,
          data: [
            {
              name: 'Name__c.field-meta.xml',
              isFile: true,
              isDirectory: false,
              isSymbolicLink: false,
            },
          ],
        })
        .mockResolvedValueOnce({
          success: true,
          data: [
            {
              name: 'Account.object-meta.xml',
              isFile: true,
              isDirectory: false,
              isSymbolicLink: false,
            },
            { name: 'fields', isFile: false, isDirectory: true, isSymbolicLink: false },
          ],
        });

      const result = await helper.findParentFile(filePath, 'Account.object-meta.xml');

      expect(result).toBe('/test/objects/Account/Account.object-meta.xml');
    });

    it('should match wildcard suffix pattern (*.object-meta.xml)', async () => {
      const filePath = '/test/objects/CustomObject__c/fields/Field__c.field-meta.xml';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory
        .mockResolvedValueOnce({
          success: true,
          data: [
            {
              name: 'Field__c.field-meta.xml',
              isFile: true,
              isDirectory: false,
              isSymbolicLink: false,
            },
          ],
        })
        .mockResolvedValueOnce({
          success: true,
          data: [
            {
              name: 'CustomObject__c.object-meta.xml',
              isFile: true,
              isDirectory: false,
              isSymbolicLink: false,
            },
            { name: 'fields', isFile: false, isDirectory: true, isSymbolicLink: false },
          ],
        });

      const result = await helper.findParentFile(filePath, '*.object-meta.xml');

      expect(result).toBe('/test/objects/CustomObject__c/CustomObject__c.object-meta.xml');
    });

    it('should match wildcard prefix pattern (prefix.*)', async () => {
      const filePath = '/test/objects/Account/subdir/file.txt';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: true,
        data: [
          {
            name: 'Account.object-meta.xml',
            isFile: true,
            isDirectory: false,
            isSymbolicLink: false,
          },
          { name: 'Account.backup', isFile: true, isDirectory: false, isSymbolicLink: false },
          { name: 'subdir', isFile: false, isDirectory: true, isSymbolicLink: false },
        ],
      });

      const result = await helper.findParentFile(filePath, 'Account.*');

      // Should match first file starting with 'Account.'
      expect(result).toBeTruthy();
      expect(result).toMatch(/Account\.(object-meta\.xml|backup)$/);
    });
  });

  describe('matchesPattern (via public methods)', () => {
    let helper: VizDependentPathsHelper;

    beforeEach(() => {
      helper = new VizDependentPathsHelper(mockFileSystem);
    });

    it('should match *.ext suffix pattern', async () => {
      const filePath = '/test/file.txt';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: true,
        data: [
          { name: 'test.xml', isFile: true, isDirectory: false, isSymbolicLink: false },
          { name: 'other.txt', isFile: true, isDirectory: false, isSymbolicLink: false },
        ],
      });

      const result = await helper.findFilesInSiblingDirectory(filePath, 'sibling', '*.xml');

      expect(result).toContain('/test/sibling/test.xml');
      expect(result).not.toContain('/test/sibling/other.txt');
    });

    it('should match prefix.* prefix pattern', async () => {
      const filePath = '/test/file.txt';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: true,
        data: [
          {
            name: 'Account.object-meta.xml',
            isFile: true,
            isDirectory: false,
            isSymbolicLink: false,
          },
          { name: 'Account.backup', isFile: true, isDirectory: false, isSymbolicLink: false },
          {
            name: 'Contact.object-meta.xml',
            isFile: true,
            isDirectory: false,
            isSymbolicLink: false,
          },
        ],
      });

      const result = await helper.findFilesInSiblingDirectory(filePath, 'sibling', 'Account.*');

      expect(result).toContain('/test/sibling/Account.object-meta.xml');
      expect(result).toContain('/test/sibling/Account.backup');
      expect(result).not.toContain('/test/sibling/Contact.object-meta.xml');
    });

    it('should match exact filename', async () => {
      const filePath = '/test/file.txt';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: true,
        data: [
          { name: 'exact-match.xml', isFile: true, isDirectory: false, isSymbolicLink: false },
          { name: 'other.xml', isFile: true, isDirectory: false, isSymbolicLink: false },
        ],
      });

      const result = await helper.findFilesInSiblingDirectory(
        filePath,
        'sibling',
        'exact-match.xml'
      );

      expect(result).toContain('/test/sibling/exact-match.xml');
      expect(result).not.toContain('/test/sibling/other.xml');
    });

    it('should match filename ending with pattern (no wildcard)', async () => {
      const filePath = '/test/file.txt';
      mockFileSystem.exists.mockResolvedValue(true);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: true,
        data: [
          { name: 'test.field-meta.xml', isFile: true, isDirectory: false, isSymbolicLink: false },
          {
            name: 'another.field-meta.xml',
            isFile: true,
            isDirectory: false,
            isSymbolicLink: false,
          },
          { name: 'nomatch.xml', isFile: true, isDirectory: false, isSymbolicLink: false },
        ],
      });

      const result = await helper.findFilesInSiblingDirectory(
        filePath,
        'sibling',
        '.field-meta.xml'
      );

      expect(result).toContain('/test/sibling/test.field-meta.xml');
      expect(result).toContain('/test/sibling/another.field-meta.xml');
      expect(result).not.toContain('/test/sibling/nomatch.xml');
    });
  });
});
