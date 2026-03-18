/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { IPlatformContext, ILogger } from '@salesforce/metadata-core-sdk';
import { FlexipageVisualizer } from '../FlexipageVisualizer';

// Mock the transformer registry
jest.mock('../../../shared/uem/transformer/TransformerRegistry', () => ({
  transformerRegistry: {
    getTransformer: jest.fn(),
    register: jest.fn(),
    hasTransformer: jest.fn(),
    getRegisteredPatterns: jest.fn(),
  },
}));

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

describe('FlexipageVisualizer', () => {
  let visualizer: FlexipageVisualizer;

  beforeEach(() => {
    jest.clearAllMocks();
    visualizer = new FlexipageVisualizer();
  });

  describe('getMetadataPluginInfo', () => {
    it('should return correct plugin metadata', () => {
      const info = visualizer.getMetadataPluginInfo();
      expect(info.id).toBe('flexipage');
      expect(info.name).toBe('Salesforce FlexiPage Visualizer');
      expect(info.filePatterns).toEqual(['.flexipage-meta.xml']);
    });
  });

  describe('canHandle', () => {
    it('should return true for .flexipage-meta.xml files', () => {
      expect(visualizer.canHandle('/path/to/Test.flexipage-meta.xml')).toBe(true);
    });

    it('should return false for non-flexipage files', () => {
      expect(visualizer.canHandle('/path/to/Test.flow-meta.xml')).toBe(false);
      expect(visualizer.canHandle('/path/to/Test.object-meta.xml')).toBe(false);
    });
  });

  describe('initialize - feature flag', () => {
    it('should read flexipage.debug flag when set to true', async () => {
      const mockContext = createMockPlatformContext();
      (mockContext as any).pluginSettings = { 'flexipage.debug': true };

      await visualizer.initialize(mockContext);

      const childLogger = (mockContext.logger.createChild as jest.Mock).mock.results[0].value;
      expect(childLogger.info).toHaveBeenCalledWith(
        'FlexiPage visualizer initialized with debug mode enabled'
      );
    });

    it('should not log debug message when flexipage.debug is false', async () => {
      const mockContext = createMockPlatformContext();
      (mockContext as any).pluginSettings = { 'flexipage.debug': false };

      await visualizer.initialize(mockContext);

      const childLogger = (mockContext.logger.createChild as jest.Mock).mock.results[0].value;
      expect(childLogger.info).not.toHaveBeenCalledWith(
        'FlexiPage visualizer initialized with debug mode enabled'
      );
    });

    it('should not log debug message when flexipage.debug is not set', async () => {
      const mockContext = createMockPlatformContext();
      (mockContext as any).pluginSettings = {};

      await visualizer.initialize(mockContext);

      const childLogger = (mockContext.logger.createChild as jest.Mock).mock.results[0].value;
      expect(childLogger.info).not.toHaveBeenCalledWith(
        'FlexiPage visualizer initialized with debug mode enabled'
      );
    });

    it('should not log debug message when pluginSettings is undefined', async () => {
      const mockContext = createMockPlatformContext();
      (mockContext as any).pluginSettings = undefined;

      await visualizer.initialize(mockContext);

      const childLogger = (mockContext.logger.createChild as jest.Mock).mock.results[0].value;
      expect(childLogger.info).not.toHaveBeenCalledWith(
        'FlexiPage visualizer initialized with debug mode enabled'
      );
    });

    it('should pass platform context to parser via super.initialize', async () => {
      const mockContext = createMockPlatformContext();
      (mockContext as any).pluginSettings = {};

      const setPlatformContextSpy = jest.spyOn(visualizer.parser, 'setPlatformContext');

      await visualizer.initialize(mockContext);

      expect(setPlatformContextSpy).toHaveBeenCalledWith(mockContext);
    });
  });

  describe('dispose - feature flag', () => {
    it('should log disposal when debug mode is enabled', async () => {
      const mockContext = createMockPlatformContext();
      (mockContext as any).pluginSettings = { 'flexipage.debug': true };

      await visualizer.initialize(mockContext);

      const childLogger = (mockContext.logger.createChild as jest.Mock).mock.results[0].value;
      childLogger.info.mockClear();

      visualizer.dispose!();

      expect(childLogger.info).toHaveBeenCalledWith('Disposing Salesforce FlexiPage Visualizer');
    });

    it('should not log disposal when debug mode is disabled', async () => {
      const mockContext = createMockPlatformContext();
      (mockContext as any).pluginSettings = { 'flexipage.debug': false };

      await visualizer.initialize(mockContext);

      const childLogger = (mockContext.logger.createChild as jest.Mock).mock.results[0].value;
      childLogger.info.mockClear();

      visualizer.dispose!();

      expect(childLogger.info).not.toHaveBeenCalled();
    });
  });
});
