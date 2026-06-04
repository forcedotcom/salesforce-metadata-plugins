/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  MetadataPluginInfo,
  IPlatformContext,
  ILogger,
  ErrorCategory,
} from '@salesforce/metadata-core-sdk';
import { FlexipageParser } from '../FlexipageParser';
import { UEMFragment, TransformMetadata } from '../../../shared/uem/types/UemMetadata';
import { transformerRegistry } from '../../../shared/uem/transformer/TransformerRegistry';
import { ITransformer } from '../../../shared/uem/transformer/ITransformer';

// Mock the transformer registry
jest.mock('../../../shared/uem/transformer/TransformerRegistry', () => ({
  transformerRegistry: {
    getTransformer: jest.fn(),
    register: jest.fn(),
    hasTransformer: jest.fn(),
    getRegisteredPatterns: jest.fn(),
  },
}));

const mockTransformerRegistry = transformerRegistry as jest.Mocked<typeof transformerRegistry>;

// Helper to create a mock logger
function createMockLogger(): jest.Mocked<ILogger> {
  const childLogger: jest.Mocked<ILogger> = {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    success: jest.fn(),
    log: jest.fn(),
    setLevel: jest.fn(),
    getLevel: jest.fn(),
    createChild: jest.fn(),
  } as unknown as jest.Mocked<ILogger>;

  const logger: jest.Mocked<ILogger> = {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    success: jest.fn(),
    log: jest.fn(),
    setLevel: jest.fn(),
    getLevel: jest.fn(),
    createChild: jest.fn().mockReturnValue(childLogger),
  } as unknown as jest.Mocked<ILogger>;

  return logger;
}

// Helper to create mock platform context
function createMockPlatformContext(overrides?: Partial<IPlatformContext>): IPlatformContext {
  const mockLogger = createMockLogger();
  return {
    filePath: '/test/sample.flexipage-meta.xml',
    fileName: 'sample.flexipage-meta.xml',
    logger: mockLogger,
    fileSystem: {
      readFile: jest.fn(),
      writeFile: jest.fn(),
      exists: jest.fn(),
      getMetadata: jest.fn(),
      readDirectory: jest.fn(),
      findFiles: jest.fn(),
      getWorkspaceRoot: jest.fn(),
      normalizePath: jest.fn(),
      separator: '/',
      basename: jest.fn(),
      dirname: jest.fn(),
      join: jest.fn(),
      extname: jest.fn(),
      parse: jest.fn(),
      relative: jest.fn(),
      resolve: jest.fn(),
      isAbsolute: jest.fn(),
    },
    ...overrides,
  } as IPlatformContext;
}

const mockPluginInfo: MetadataPluginInfo = {
  id: 'flexipage',
  name: 'FlexiPage Parser',
  description: 'Parses FlexiPage metadata',
  author: 'test',
  filePatterns: ['*.flexipage-meta.xml'],
  priority: 1,
};

const mockFragment: UEMFragment = {
  definition: 'uem:block:flexipage',
  type: 'block',
  id: 'root',
  children: [],
};

const mockTransformMetadata: TransformMetadata = {
  sourceType: 'FlexiPage',
  transformedAt: '2025-01-01T00:00:00.000Z',
  blockCount: 1,
  warnings: [],
};

describe('FlexipageParser', () => {
  let parser: FlexipageParser;
  let mockContext: IPlatformContext;

  beforeEach(() => {
    jest.clearAllMocks();
    parser = new FlexipageParser(mockPluginInfo);
    mockContext = createMockPlatformContext();
  });

  describe('constructor and getMetadataPluginInfo', () => {
    it('should return the plugin metadata passed to constructor', () => {
      const info = parser.getMetadataPluginInfo();
      expect(info).toBe(mockPluginInfo);
      expect(info.id).toBe('flexipage');
      expect(info.filePatterns).toEqual(['*.flexipage-meta.xml']);
    });
  });

  describe('setPlatformContext', () => {
    it('should store the platform context for later use in parse', async () => {
      parser.setPlatformContext(mockContext);

      const mockTransformer: ITransformer = {
        transform: jest.fn().mockResolvedValue({
          fragment: mockFragment,
          metadata: mockTransformMetadata,
        }),
      };
      mockTransformerRegistry.getTransformer.mockReturnValue(mockTransformer);
      (mockContext.fileSystem.readFile as jest.Mock).mockResolvedValue({
        success: true,
        data: '<xml>content</xml>',
      });
      (mockContext.fileSystem.getMetadata as jest.Mock).mockResolvedValue({
        success: true,
        data: { fileName: 'Test.flexipage-meta.xml' },
      });

      // Should not throw — context is set
      await expect(
        parser.parse('/test/Test.flexipage-meta.xml', { sourceApiVersion: '60.0' })
      ).resolves.toBeDefined();
    });
  });

  describe('isFlexipageFile', () => {
    it('should return true for .flexipage-meta.xml files', () => {
      expect(parser.isFlexipageFile('Test.flexipage-meta.xml')).toBe(true);
      expect(parser.isFlexipageFile('/path/to/MyPage.flexipage-meta.xml')).toBe(true);
    });

    it('should return false for non-flexipage files', () => {
      expect(parser.isFlexipageFile('Test.object-meta.xml')).toBe(false);
      expect(parser.isFlexipageFile('Test.flow-meta.xml')).toBe(false);
      expect(parser.isFlexipageFile('flexipage-meta.xml.bak')).toBe(false);
      expect(parser.isFlexipageFile('')).toBe(false);
    });
  });

  describe('extractMetadataInfo', () => {
    it('should return label from fragment.attributes.masterLabel', () => {
      const result = parser.extractMetadataInfo({
        filePath: '/test/Test.flexipage-meta.xml',
        name: 'Test',
        fragment: {
          ...mockFragment,
          attributes: { masterLabel: 'My Home Page' },
        },
        metadata: mockTransformMetadata,
      });

      expect(result).toEqual({ label: 'My Home Page' });
    });

    it('should trim whitespace from masterLabel', () => {
      const result = parser.extractMetadataInfo({
        filePath: '/test/Test.flexipage-meta.xml',
        name: 'Test',
        fragment: {
          ...mockFragment,
          attributes: { masterLabel: '  Padded Label  ' },
        },
        metadata: mockTransformMetadata,
      });

      expect(result).toEqual({ label: 'Padded Label' });
    });

    it('should return null when masterLabel is missing', () => {
      const result = parser.extractMetadataInfo({
        filePath: '/test/Test.flexipage-meta.xml',
        name: 'Test',
        fragment: { ...mockFragment, attributes: {} },
        metadata: mockTransformMetadata,
      });

      expect(result).toBeNull();
    });

    it('should return null when fragment has no attributes', () => {
      const result = parser.extractMetadataInfo({
        filePath: '/test/Test.flexipage-meta.xml',
        name: 'Test',
        fragment: mockFragment,
        metadata: mockTransformMetadata,
      });

      expect(result).toBeNull();
    });

    it('should return null when masterLabel is empty or whitespace', () => {
      const empty = parser.extractMetadataInfo({
        filePath: '/test/Test.flexipage-meta.xml',
        name: 'Test',
        fragment: { ...mockFragment, attributes: { masterLabel: '' } },
        metadata: mockTransformMetadata,
      });
      const whitespace = parser.extractMetadataInfo({
        filePath: '/test/Test.flexipage-meta.xml',
        name: 'Test',
        fragment: { ...mockFragment, attributes: { masterLabel: '   ' } },
        metadata: mockTransformMetadata,
      });

      expect(empty).toBeNull();
      expect(whitespace).toBeNull();
    });

    it('should return null when masterLabel is not a string', () => {
      const result = parser.extractMetadataInfo({
        filePath: '/test/Test.flexipage-meta.xml',
        name: 'Test',
        fragment: { ...mockFragment, attributes: { masterLabel: 123 } },
        metadata: mockTransformMetadata,
      });

      expect(result).toBeNull();
    });
  });

  describe('validate', () => {
    it('should return valid result with no warnings', () => {
      const result = parser.validate!({
        filePath: '/test/Test.flexipage-meta.xml',
        name: 'Test',
        fragment: mockFragment,
        metadata: { ...mockTransformMetadata, warnings: [] },
      });

      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
      expect(result.warnings).toEqual([]);
    });

    it('should return warnings from metadata', () => {
      const result = parser.validate!({
        filePath: '/test/Test.flexipage-meta.xml',
        name: 'Test',
        fragment: mockFragment,
        metadata: {
          ...mockTransformMetadata,
          warnings: [
            {
              type: 'unsupported-component',
              message: 'Component X not supported',
              severity: 'warning',
            },
            { type: 'missing-property', message: 'Property Y missing', severity: 'info' },
          ],
        },
      });

      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
      expect(result.warnings).toEqual(['Component X not supported', 'Property Y missing']);
    });

    it('should handle undefined warnings gracefully', () => {
      const result = parser.validate!({
        filePath: '/test/Test.flexipage-meta.xml',
        name: 'Test',
        fragment: mockFragment,
        metadata: {
          ...mockTransformMetadata,
          warnings: undefined,
        },
      });

      expect(result.valid).toBe(true);
      expect(result.warnings).toEqual([]);
    });
  });

  describe('parse', () => {
    beforeEach(() => {
      parser.setPlatformContext(mockContext);
    });

    it('should throw Configuration error if platform context is not set', async () => {
      const parserWithoutContext = new FlexipageParser(mockPluginInfo);

      await expect(
        parserWithoutContext.parse('/test/Test.flexipage-meta.xml', { sourceApiVersion: '60.0' })
      ).rejects.toMatchObject({
        category: ErrorCategory.Configuration,
      });
    });

    it('should successfully parse a flexipage file', async () => {
      const xmlContent = '<FlexiPage>...</FlexiPage>';
      const filePath = '/test/MyHomePage.flexipage-meta.xml';

      (mockContext.fileSystem.readFile as jest.Mock).mockResolvedValue({
        success: true,
        data: xmlContent,
      });

      const mockTransformer: ITransformer = {
        transform: jest.fn().mockResolvedValue({
          fragment: mockFragment,
          metadata: mockTransformMetadata,
        }),
      };
      mockTransformerRegistry.getTransformer.mockReturnValue(mockTransformer);

      (mockContext.fileSystem.getMetadata as jest.Mock).mockResolvedValue({
        success: true,
        data: { fileName: 'MyHomePage.flexipage-meta.xml' },
      });

      const result = await parser.parse(filePath, { sourceApiVersion: '60.0' });

      expect(result.filePath).toBe(filePath);
      expect(result.name).toBe('MyHomePage');
      expect(result.fragment).toBe(mockFragment);
      expect(result.metadata).toBe(mockTransformMetadata);
      expect(mockTransformer.transform).toHaveBeenCalledWith(xmlContent, filePath);
    });

    it('should extract name from filePath when getMetadata fails', async () => {
      const filePath = '/some/path/FallbackPage.flexipage-meta.xml';

      (mockContext.fileSystem.readFile as jest.Mock).mockResolvedValue({
        success: true,
        data: '<xml/>',
      });
      mockTransformerRegistry.getTransformer.mockReturnValue({
        transform: jest.fn().mockResolvedValue({
          fragment: mockFragment,
          metadata: mockTransformMetadata,
        }),
      });
      (mockContext.fileSystem.getMetadata as jest.Mock).mockResolvedValue({
        success: false,
      });

      const result = await parser.parse(filePath, { sourceApiVersion: '60.0' });

      expect(result.name).toBe('FallbackPage');
    });

    describe('version info logging', () => {
      beforeEach(() => {
        (mockContext.fileSystem.readFile as jest.Mock).mockResolvedValue({
          success: true,
          data: '<xml/>',
        });
        mockTransformerRegistry.getTransformer.mockReturnValue({
          transform: jest.fn().mockResolvedValue({
            fragment: mockFragment,
            metadata: mockTransformMetadata,
          }),
        });
        (mockContext.fileSystem.getMetadata as jest.Mock).mockResolvedValue({
          success: true,
          data: { fileName: 'Test.flexipage-meta.xml' },
        });
      });

      it('should use sourceApiVersion when available', async () => {
        await parser.parse('/test/Test.flexipage-meta.xml', { sourceApiVersion: '60.0' });

        const childLogger = (mockContext.logger.createChild as jest.Mock).mock.results[0].value;
        expect(childLogger.debug).toHaveBeenCalledWith(expect.stringContaining('60.0'));
        expect(childLogger.debug).toHaveBeenCalledWith(
          expect.stringContaining('sfdx-project.json')
        );
      });

      it('should fall back to packageVersion when sourceApiVersion is not available', async () => {
        await parser.parse('/test/Test.flexipage-meta.xml', { packageVersion: '55.0' });

        const childLogger = (mockContext.logger.createChild as jest.Mock).mock.results[0].value;
        expect(childLogger.debug).toHaveBeenCalledWith(expect.stringContaining('55.0'));
        expect(childLogger.debug).toHaveBeenCalledWith(expect.stringContaining('package.xml'));
      });

      it('should use Unknown when no version info is available', async () => {
        await parser.parse('/test/Test.flexipage-meta.xml', {});

        const childLogger = (mockContext.logger.createChild as jest.Mock).mock.results[0].value;
        expect(childLogger.debug).toHaveBeenCalledWith(expect.stringContaining('Unknown'));
      });
    });

    describe('error handling', () => {
      it('should throw Dependency error when file read fails', async () => {
        (mockContext.fileSystem.readFile as jest.Mock).mockResolvedValue({
          success: false,
          error: { message: 'File not found' },
        });

        await expect(
          parser.parse('/test/Missing.flexipage-meta.xml', { sourceApiVersion: '60.0' })
        ).rejects.toMatchObject({
          category: ErrorCategory.Dependency,
        });
      });

      it('should throw Dependency error when file read returns no data', async () => {
        (mockContext.fileSystem.readFile as jest.Mock).mockResolvedValue({
          success: false,
          data: undefined,
        });

        await expect(
          parser.parse('/test/Empty.flexipage-meta.xml', { sourceApiVersion: '60.0' })
        ).rejects.toMatchObject({
          category: ErrorCategory.Dependency,
        });
      });

      it('should throw when no transformer is registered for the file', async () => {
        (mockContext.fileSystem.readFile as jest.Mock).mockResolvedValue({
          success: true,
          data: '<xml/>',
        });
        mockTransformerRegistry.getTransformer.mockReturnValue(undefined);

        await expect(
          parser.parse('/test/Test.flexipage-meta.xml', { sourceApiVersion: '60.0' })
        ).rejects.toMatchObject({
          category: ErrorCategory.Configuration,
        });
      });

      it('should throw Parsing error when transformer throws an Error', async () => {
        (mockContext.fileSystem.readFile as jest.Mock).mockResolvedValue({
          success: true,
          data: '<xml/>',
        });
        mockTransformerRegistry.getTransformer.mockReturnValue({
          transform: jest.fn().mockRejectedValue(new Error('Invalid FlexiPage XML')),
        });

        await expect(
          parser.parse('/test/Bad.flexipage-meta.xml', { sourceApiVersion: '60.0' })
        ).rejects.toMatchObject({
          category: ErrorCategory.Parsing,
          message: expect.stringContaining('Invalid FlexiPage XML'),
        });
      });

      it('should extract message from non-Error objects with a message property', async () => {
        (mockContext.fileSystem.readFile as jest.Mock).mockResolvedValue({
          success: true,
          data: '<xml/>',
        });
        // Simulate a PluginError (plain object with message property, not instanceof Error)
        const pluginError = { category: 'Configuration', message: 'No transformer registered' };
        mockTransformerRegistry.getTransformer.mockReturnValue({
          transform: jest.fn().mockRejectedValue(pluginError),
        });

        await expect(
          parser.parse('/test/Bad.flexipage-meta.xml', { sourceApiVersion: '60.0' })
        ).rejects.toMatchObject({
          category: ErrorCategory.Configuration,
          message: expect.stringContaining('No transformer registered'),
        });
      });
    });

    it('should create a child logger with the plugin id', async () => {
      (mockContext.fileSystem.readFile as jest.Mock).mockResolvedValue({
        success: true,
        data: '<xml/>',
      });
      mockTransformerRegistry.getTransformer.mockReturnValue({
        transform: jest.fn().mockResolvedValue({
          fragment: mockFragment,
          metadata: mockTransformMetadata,
        }),
      });
      (mockContext.fileSystem.getMetadata as jest.Mock).mockResolvedValue({
        success: true,
        data: { fileName: 'Test.flexipage-meta.xml' },
      });

      await parser.parse('/test/Test.flexipage-meta.xml', { sourceApiVersion: '60.0' });

      expect(mockContext.logger.createChild).toHaveBeenCalledWith('flexipage');
    });
  });
});
