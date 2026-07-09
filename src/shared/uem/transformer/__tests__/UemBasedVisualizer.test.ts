/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  ILogger,
  IMetadataParser,
  IPlatformContext,
  MetadataPluginInfo,
} from '@salesforce/metadata-core-sdk';
import { UemMetadata } from '../../types/UemMetadata.js';
import { ITransformer } from '../ITransformer.js';
import { transformerRegistry } from '../TransformerRegistry.js';
import { UemBasedVisualizer } from '../UemBasedVisualizer.js';

jest.mock('../TransformerRegistry.js', () => ({
  transformerRegistry: {
    register: jest.fn(),
    getTransformer: jest.fn(),
    hasTransformer: jest.fn(),
    getRegisteredPatterns: jest.fn(),
  },
}));

const mockTransformerRegistry = transformerRegistry as jest.Mocked<typeof transformerRegistry>;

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

function createMockContext(): IPlatformContext {
  return {
    filePath: '/test/sample.flexipage-meta.xml',
    fileName: 'sample.flexipage-meta.xml',
    logger: createMockLogger(),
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
  } as unknown as IPlatformContext;
}

class TestUemVisualizer extends UemBasedVisualizer {
  protected readonly transformer: ITransformer = {
    transform: jest.fn(),
  };

  public readonly parser: IMetadataParser<UemMetadata> = {
    getMetadataPluginInfo: jest.fn(),
    parse: jest.fn(),
    validate: jest.fn(),
    setPlatformContext: jest.fn(),
  } as unknown as IMetadataParser<UemMetadata>;
}

describe('UemBasedVisualizer', () => {
  const metadata: MetadataPluginInfo = {
    id: 'test-uem',
    name: 'Test UEM Visualizer',
    description: 'Test visualizer for UEM base class',
    author: 'test',
    filePatterns: ['*.flexipage-meta.xml', '.flow-meta.xml'],
  };

  let visualizer: TestUemVisualizer;

  beforeEach(() => {
    jest.clearAllMocks();
    visualizer = new TestUemVisualizer(metadata);
  });

  describe('getMetadataPluginInfo', () => {
    it('should return metadata provided to constructor', () => {
      expect(visualizer.getMetadataPluginInfo()).toBe(metadata);
    });
  });

  describe('canHandle', () => {
    it('should match wildcard suffix pattern', () => {
      expect(visualizer.canHandle('/path/Account.flexipage-meta.xml')).toBe(true);
    });

    it('should match non-wildcard suffix pattern', () => {
      expect(visualizer.canHandle('/path/MyFlow.flow-meta.xml')).toBe(true);
    });

    it('should return false for unrelated files', () => {
      expect(visualizer.canHandle('/path/NotSupported.object-meta.xml')).toBe(false);
    });
  });

  describe('initialize', () => {
    it('should register transformer for each file pattern and initialize parser context', async () => {
      const context = createMockContext();

      await visualizer.initialize(context);

      expect(mockTransformerRegistry.register).toHaveBeenCalledTimes(2);
      expect(mockTransformerRegistry.register).toHaveBeenNthCalledWith(
        1,
        '*.flexipage-meta.xml',
        (visualizer as any).transformer
      );
      expect(mockTransformerRegistry.register).toHaveBeenNthCalledWith(
        2,
        '.flow-meta.xml',
        (visualizer as any).transformer
      );

      expect(context.logger.createChild).toHaveBeenCalledWith('test-uem');
      expect((visualizer.parser as any).setPlatformContext).toHaveBeenCalledWith(context);
    });

    it('should register transformer only once even after multiple initialize calls', async () => {
      const context = createMockContext();

      await visualizer.initialize(context);
      await visualizer.initialize(context);

      expect(mockTransformerRegistry.register).toHaveBeenCalledTimes(2);
    });
  });

  describe('dispose', () => {
    it('should log dispose message after initialization', async () => {
      const context = createMockContext();
      await visualizer.initialize(context);

      const childLogger = (context.logger.createChild as jest.Mock).mock.results[0]
        .value as jest.Mocked<ILogger>;
      visualizer.dispose?.();

      expect(childLogger.info).toHaveBeenCalledWith('Disposing Test UEM Visualizer');
    });

    it('should not throw if dispose is called before initialize', () => {
      expect(() => visualizer.dispose?.()).not.toThrow();
    });
  });
});
