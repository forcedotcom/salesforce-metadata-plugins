/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { SchemaVisualizer } from '../SchemaVisualizer.js';
import { SchemaParser } from '../SchemaParser.js';
import {
  IPlatformContext,
  ILogger,
  ITelemetry,
  ITelemetrySpan,
  IFileSystem,
  ErrorCategory,
} from '@salesforce/metadata-core-sdk';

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

// Helper to create mock telemetry
function createMockTelemetry(): jest.Mocked<ITelemetry> {
  const mockSpan: jest.Mocked<ITelemetrySpan> = {
    setAttribute: jest.fn(),
    setAttributes: jest.fn(),
    addEvent: jest.fn(),
    recordException: jest.fn(),
    setStatus: jest.fn(),
    end: jest.fn(),
  };

  const childTelemetry: jest.Mocked<ITelemetry> = {
    sendEvent: jest.fn(),
    sendException: jest.fn(),
    startSpan: jest.fn().mockReturnValue(mockSpan),
    withSpan: jest.fn(async (name, fn) => await fn(mockSpan)),
    createChild: jest.fn(),
  } as unknown as jest.Mocked<ITelemetry>;

  childTelemetry.createChild.mockReturnValue(childTelemetry);

  const telemetry: jest.Mocked<ITelemetry> = {
    sendEvent: jest.fn(),
    sendException: jest.fn(),
    startSpan: jest.fn().mockReturnValue(mockSpan),
    withSpan: jest.fn(async (name, fn) => await fn(mockSpan)),
    createChild: jest.fn().mockReturnValue(childTelemetry),
  } as unknown as jest.Mocked<ITelemetry>;

  return telemetry;
}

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
    parse: jest.fn(),
    relative: jest.fn(),
    resolve: jest.fn(),
    isAbsolute: jest.fn(),
  } as unknown as jest.Mocked<IFileSystem>;
}

// Helper to create mock platform context
function createMockPlatformContext(overrides?: Partial<IPlatformContext>): IPlatformContext {
  const mockLogger = createMockLogger();
  const mockTelemetry = createMockTelemetry();
  const mockFileSystem = createMockFileSystem();

  return {
    filePath: '/test/objects/Account/Account.object-meta.xml',
    fileName: 'Account.object-meta.xml',
    logger: mockLogger,
    telemetry: mockTelemetry,
    fileSystem: mockFileSystem,
    ...overrides,
  } as IPlatformContext;
}

describe('SchemaVisualizer', () => {
  it('should have correct plugin metadata', () => {
    const visualizer = new SchemaVisualizer();
    const info = visualizer.getMetadataPluginInfo();
    expect(info.id).toBe('schema');
    expect(info.filePatterns).toContain('.object-meta.xml');
    expect(info.filePatterns).toContain('.field-meta.xml');
  });

  it('should handle .object-meta.xml files', () => {
    const visualizer = new SchemaVisualizer();
    expect(visualizer.canHandle('/path/to/objects/Account/Account.object-meta.xml')).toBe(true);
  });

  it('should handle .field-meta.xml files', () => {
    const visualizer = new SchemaVisualizer();
    expect(visualizer.canHandle('/path/to/objects/Account/fields/Name__c.field-meta.xml')).toBe(
      true
    );
  });

  it('should not handle unrelated files', () => {
    const visualizer = new SchemaVisualizer();
    expect(visualizer.canHandle('/path/to/MyFlow.flow-meta.xml')).toBe(false);
    expect(visualizer.canHandle('/path/to/file.ts')).toBe(false);
  });

  it('should have priority of 10', () => {
    const visualizer = new SchemaVisualizer();
    expect(visualizer.getMetadataPluginInfo().priority).toBe(10);
  });

  describe('initialize', () => {
    it('should create a child logger with the plugin id', async () => {
      const visualizer = new SchemaVisualizer();
      const mockContext = createMockPlatformContext();

      await visualizer.initialize(mockContext);

      expect(mockContext.logger.createChild).toHaveBeenCalledWith('schema');
      const childLogger = (mockContext.logger.createChild as jest.Mock).mock.results[0].value;
      expect(childLogger.info).toHaveBeenCalledWith('Schema visualizer initialized');
    });

    it('should call setPlatformContext on the parser', async () => {
      const visualizer = new SchemaVisualizer();
      const mockContext = createMockPlatformContext();
      const setContextSpy = jest.spyOn(visualizer.parser as any, 'setPlatformContext');

      await visualizer.initialize(mockContext);

      expect(setContextSpy).toHaveBeenCalledWith(mockContext);
    });
  });

  describe('dispose', () => {
    it('should log dispose message after initialization', async () => {
      const visualizer = new SchemaVisualizer();
      const mockContext = createMockPlatformContext();
      await visualizer.initialize(mockContext);

      visualizer.dispose!();

      const childLogger = (mockContext.logger.createChild as jest.Mock).mock.results[0].value;
      expect(childLogger.info).toHaveBeenCalledWith(
        'Disposing Salesforce Schema (Data Model) Visualizer'
      );
    });

    it('should not throw when called before initialize', () => {
      const visualizer = new SchemaVisualizer();

      expect(() => visualizer.dispose!()).not.toThrow();
    });
  });
});

describe('SchemaParser', () => {
  let parser: SchemaParser;
  let mockContext: IPlatformContext;
  let mockFileSystem: jest.Mocked<IFileSystem>;

  beforeEach(() => {
    jest.clearAllMocks();
    parser = new SchemaParser();
    mockContext = createMockPlatformContext();
    mockFileSystem = mockContext.fileSystem as jest.Mocked<IFileSystem>;
  });

  describe('setPlatformContext', () => {
    it('should store the platform context and create telemetry child', () => {
      parser.setPlatformContext(mockContext);

      expect(mockContext.telemetry.createChild).toHaveBeenCalledWith({
        component: 'SchemaParser',
      });
    });
  });

  describe('parse - error cases', () => {
    it('should throw Configuration error if platform context is not set', async () => {
      await expect(
        parser.parse('/test/Account.object-meta.xml', { sourceApiVersion: '60.0' })
      ).rejects.toMatchObject({
        category: ErrorCategory.Configuration,
        message: expect.stringContaining('not initialized'),
      });
    });

    it('should throw Dependency error when objects root cannot be found', async () => {
      parser.setPlatformContext(mockContext);
      // Path without "objects" directory in it
      const filePath = '/a/b/c/d/e/f/g/h/Test.object-meta.xml';

      await expect(parser.parse(filePath, { sourceApiVersion: '60.0' })).rejects.toMatchObject({
        category: ErrorCategory.Dependency,
        message: expect.stringContaining('Cannot determine objects root'),
      });
    });

    it('should throw error when trigger object file read fails', async () => {
      parser.setPlatformContext(mockContext);
      const filePath = '/test/objects/Account/Account.object-meta.xml';
      mockFileSystem.findFiles
        .mockResolvedValueOnce({
          success: true,
          data: [filePath],
        })
        .mockResolvedValueOnce({
          success: true,
          data: [],
        });
      mockFileSystem.readFile.mockResolvedValue({
        success: false,
        error: { message: 'Failed to read file' },
      });

      await expect(parser.parse(filePath, { sourceApiVersion: '60.0' })).rejects.toMatchObject({
        category: 'Dependency',
      });
    });

    it('should throw error when trigger object .object-meta.xml is empty', async () => {
      parser.setPlatformContext(mockContext);
      const filePath = '/test/objects/MyObj__c/MyObj__c.object-meta.xml';
      const fieldPath = '/test/objects/MyObj__c/fields/Status__c.field-meta.xml';

      mockFileSystem.findFiles
        .mockResolvedValueOnce({ success: true, data: [filePath] })
        .mockResolvedValueOnce({ success: true, data: [fieldPath] });
      mockFileSystem.readFile.mockResolvedValueOnce({ success: true, data: '' });

      await expect(parser.parse(filePath, { sourceApiVersion: '60.0' })).rejects.toMatchObject({
        category: 'Dependency',
        message: expect.stringContaining('empty or unreadable'),
      });
    });

    it('should throw error when trigger object .object-meta.xml has invalid XML', async () => {
      parser.setPlatformContext(mockContext);
      const filePath = '/test/objects/MyObj__c/MyObj__c.object-meta.xml';
      const fieldPath = '/test/objects/MyObj__c/fields/Status__c.field-meta.xml';

      mockFileSystem.findFiles
        .mockResolvedValueOnce({ success: true, data: [filePath] })
        .mockResolvedValueOnce({ success: true, data: [fieldPath] });
      mockFileSystem.readFile.mockResolvedValueOnce({ success: true, data: '/' });

      await expect(parser.parse(filePath, { sourceApiVersion: '60.0' })).rejects.toMatchObject({
        category: 'Parsing',
      });
    });

    it('should throw consistently for both empty and invalid trigger object XML', async () => {
      parser.setPlatformContext(mockContext);
      const filePath = '/test/objects/MyObj__c/MyObj__c.object-meta.xml';
      const fieldPath = '/test/objects/MyObj__c/fields/Status__c.field-meta.xml';

      const setupMocks = (objectFileData: string) => {
        mockFileSystem.findFiles
          .mockResolvedValueOnce({ success: true, data: [filePath] })
          .mockResolvedValueOnce({ success: true, data: [fieldPath] });
        mockFileSystem.readFile.mockResolvedValueOnce({ success: true, data: objectFileData });
      };

      setupMocks('');
      await expect(parser.parse(filePath, { sourceApiVersion: '60.0' })).rejects.toBeDefined();

      jest.clearAllMocks();
      parser.setPlatformContext(mockContext);

      setupMocks('/');
      await expect(parser.parse(filePath, { sourceApiVersion: '60.0' })).rejects.toBeDefined();
    });

    it('should skip non-trigger object that fails and continue parsing', async () => {
      parser.setPlatformContext(mockContext);
      const triggerPath = '/test/objects/Account/Account.object-meta.xml';
      const otherPath = '/test/objects/BadObj__c/BadObj__c.object-meta.xml';

      mockFileSystem.findFiles
        .mockResolvedValueOnce({ success: true, data: [triggerPath, otherPath] })
        .mockResolvedValueOnce({ success: true, data: [] });
      mockFileSystem.readFile
        .mockResolvedValueOnce({
          success: true,
          data: '<CustomObject><label>Account</label><nameField><type>Text</type></nameField></CustomObject>',
        })
        .mockResolvedValueOnce({ success: true, data: '' });

      const result = await parser.parse(triggerPath, { sourceApiVersion: '60.0' });

      expect(result.objects).toHaveLength(1);
      expect(result.objects[0].apiName).toBe('Account');
    });

    it('should throw error when trigger object read fails with ENOENT', async () => {
      parser.setPlatformContext(mockContext);
      const filePath = '/test/objects/Account/Account.object-meta.xml';
      mockFileSystem.findFiles
        .mockResolvedValueOnce({
          success: true,
          data: [filePath],
        })
        .mockResolvedValueOnce({
          success: true,
          data: [],
        });
      const enoentError = new Error('File not found ENOENT');
      mockFileSystem.readFile.mockRejectedValue(enoentError);

      await expect(parser.parse(filePath, { sourceApiVersion: '60.0' })).rejects.toBeDefined();
    });

    it('should throw when trigger object has permission errors', async () => {
      parser.setPlatformContext(mockContext);
      const filePath = '/test/objects/Account/Account.object-meta.xml';
      mockFileSystem.findFiles
        .mockResolvedValueOnce({
          success: true,
          data: [filePath],
        })
        .mockResolvedValueOnce({
          success: true,
          data: [],
        });
      const permissionError = new Error('Permission denied EACCES');
      mockFileSystem.readFile.mockRejectedValue(permissionError);

      await expect(parser.parse(filePath, { sourceApiVersion: '60.0' })).rejects.toBeDefined();
    });

    it('should throw when trigger object has unknown errors', async () => {
      parser.setPlatformContext(mockContext);
      const filePath = '/test/objects/Account/Account.object-meta.xml';
      mockFileSystem.findFiles
        .mockResolvedValueOnce({
          success: true,
          data: [filePath],
        })
        .mockResolvedValueOnce({
          success: true,
          data: [],
        });
      const unknownError = new Error('Something unexpected happened');
      mockFileSystem.readFile.mockRejectedValue(unknownError);

      await expect(parser.parse(filePath, { sourceApiVersion: '60.0' })).rejects.toBeDefined();
    });
  });

  describe('parse - object discovery', () => {
    it('should discover objects from .object-meta.xml files under objects root', async () => {
      parser.setPlatformContext(mockContext);
      const filePath = '/test/force-app/main/default/objects/Account/Account.object-meta.xml';

      mockFileSystem.findFiles
        .mockResolvedValueOnce({
          success: true,
          data: [filePath],
        })
        .mockResolvedValueOnce({
          success: true,
          data: [],
        });

      mockFileSystem.readFile.mockResolvedValue({
        success: true,
        data: '<?xml version="1.0"?><CustomObject><label>Account</label></CustomObject>',
      });

      const result = await parser.parse(filePath, { sourceApiVersion: '60.0' });

      expect(result.objects).toHaveLength(1);
      expect(result.objects[0].apiName).toBe('Account');
    });

    it('should discover field-only objects (standard objects with no .object-meta.xml)', async () => {
      parser.setPlatformContext(mockContext);
      const triggerPath = '/test/objects/Account/fields/CustomField__c.field-meta.xml';

      mockFileSystem.findFiles
        .mockResolvedValueOnce({
          success: true,
          data: [],
        })
        .mockResolvedValueOnce({
          success: true,
          data: [triggerPath],
        });

      mockFileSystem.readFile.mockResolvedValue({
        success: true,
        data: '<?xml version="1.0"?><CustomField><fullName>CustomField__c</fullName><type>Text</type><length>255</length></CustomField>',
      });

      const result = await parser.parse(triggerPath, { sourceApiVersion: '60.0' });

      expect(result.objects).toHaveLength(1);
      expect(result.objects[0].apiName).toBe('Account');
      expect(result.objects[0].fields).toHaveLength(1);
    });

    it('should return empty objects when findFiles fails', async () => {
      parser.setPlatformContext(mockContext);
      const filePath = '/test/objects/Account/Account.object-meta.xml';

      mockFileSystem.findFiles.mockResolvedValue({
        success: false,
        error: { message: 'Failed to find files' },
      });

      const result = await parser.parse(filePath, { sourceApiVersion: '60.0' });

      expect(result.objects).toHaveLength(0);
    });
  });

  describe('parseFieldXml - field type formatting', () => {
    beforeEach(() => {
      parser.setPlatformContext(mockContext);
    });

    it('should format Text fields with length as Text(N)', () => {
      const fieldXml = {
        fullName: 'Name__c',
        type: 'Text',
        length: '255',
        label: 'Name',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.dataType).toBe('Text(255)');
    });

    it('should format Html fields with length as Html(N)', () => {
      const fieldXml = {
        fullName: 'Description__c',
        type: 'Html',
        length: '32768',
        label: 'Description',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.dataType).toBe('Html(32768)');
    });

    it('should format Number fields with precision and scale as Number(P, S)', () => {
      const fieldXml = {
        fullName: 'Amount__c',
        type: 'Number',
        precision: '18',
        scale: '2',
        label: 'Amount',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.dataType).toBe('Number(18, 2)');
    });

    it('should display scale as 0 when scale is zero (not trailing comma)', () => {
      const fieldXml = {
        fullName: 'Count__c',
        type: 'Number',
        precision: '2',
        scale: 0,
        label: 'Count',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.dataType).toBe('Number(2, 0)');
    });

    it('should default scale to 0 when scale is undefined', () => {
      const fieldXml = {
        fullName: 'Count__c',
        type: 'Number',
        precision: '5',
        label: 'Count',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.dataType).toBe('Number(5, 0)');
    });

    it('should format Currency fields with precision and scale', () => {
      const fieldXml = {
        fullName: 'Price__c',
        type: 'Currency',
        precision: '18',
        scale: '2',
        label: 'Price',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.dataType).toBe('Currency(18, 2)');
    });

    it('should format Percent fields with precision and scale', () => {
      const fieldXml = {
        fullName: 'Rate__c',
        type: 'Percent',
        precision: '5',
        scale: '2',
        label: 'Rate',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.dataType).toBe('Percent(5, 2)');
    });

    it('should format TextArea fields with length', () => {
      const fieldXml = {
        fullName: 'Notes__c',
        type: 'TextArea',
        length: '255',
        label: 'Notes',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.dataType).toBe('TextArea(255)');
    });

    it('should format LongTextArea fields with length', () => {
      const fieldXml = {
        fullName: 'Description__c',
        type: 'LongTextArea',
        length: '32768',
        label: 'Description',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.dataType).toBe('LongTextArea(32768)');
    });

    it('should format EncryptedText fields with length', () => {
      const fieldXml = {
        fullName: 'SSN__c',
        type: 'EncryptedText',
        length: '175',
        label: 'SSN',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.dataType).toBe('EncryptedText(175)');
    });

    it('should format Currency fields with precision and scale', () => {
      const fieldXml = {
        fullName: 'Price__c',
        type: 'Currency',
        precision: '16',
        scale: '2',
        label: 'Price',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.dataType).toBe('Currency(16, 2)');
    });

    it('should format Percent fields with precision and scale', () => {
      const fieldXml = {
        fullName: 'Rate__c',
        type: 'Percent',
        precision: '5',
        scale: '2',
        label: 'Rate',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.dataType).toBe('Percent(5, 2)');
    });

    it('should default scale to 0 for numeric types when scale is missing', () => {
      const fieldXml = {
        fullName: 'Count__c',
        type: 'Number',
        precision: '18',
        label: 'Count',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.dataType).toBe('Number(18, 0)');
    });

    it('should wrap formula fields with Formula()', () => {
      const fieldXml = {
        fullName: 'Avg_Price__c',
        type: 'Currency',
        precision: '16',
        scale: '2',
        label: 'Average Price',
        formula: 'Total__c / Count__c',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'PurchaseOrder__c');

      expect(result.field.dataType).toBe('Formula(Currency(16, 2))');
    });

    it('should wrap formula fields without precision as Formula(Type)', () => {
      const fieldXml = {
        fullName: 'Is_Overdue__c',
        type: 'Checkbox',
        label: 'Is Overdue',
        formula: 'Due_Date__c < TODAY()',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Task__c');

      expect(result.field.dataType).toBe('Formula(Checkbox)');
    });

    it('should leave plain type name when no length/precision', () => {
      const fieldXml = {
        fullName: 'IsActive__c',
        type: 'Checkbox',
        label: 'Is Active',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.dataType).toBe('Checkbox');
    });

    it('should mark Lookup fields as relationships', () => {
      const fieldXml = {
        fullName: 'Contact__c',
        type: 'Lookup',
        referenceTo: 'Contact',
        label: 'Contact',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.isRelationship).toBe(true);
      expect(result.field.relationshipType).toBe('Lookup');
    });

    it('should mark MasterDetail fields as relationships', () => {
      const fieldXml = {
        fullName: 'Parent__c',
        type: 'MasterDetail',
        referenceTo: 'Account',
        label: 'Parent Account',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Video__c');

      expect(result.field.isRelationship).toBe(true);
      expect(result.field.relationshipType).toBe('MasterDetail');
      expect(result.field.required).toBe(true);
    });

    it('should create RelationshipEdge for Lookup with referenceTo', () => {
      const fieldXml = {
        fullName: 'Contact__c',
        type: 'Lookup',
        referenceTo: 'Contact',
        label: 'Contact',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.rel).not.toBeNull();
      expect(result.rel.sourceObject).toBe('Account');
      expect(result.rel.targetObject).toBe('Contact');
      expect(result.rel.type).toBe('Lookup');
    });

    it('should create RelationshipEdge for MasterDetail with referenceTo', () => {
      const fieldXml = {
        fullName: 'Parent__c',
        type: 'MasterDetail',
        referenceTo: 'Account',
        label: 'Parent',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Child__c');

      expect(result.rel).not.toBeNull();
      expect(result.rel.sourceObject).toBe('Child__c');
      expect(result.rel.targetObject).toBe('Account');
      expect(result.rel.type).toBe('MasterDetail');
    });

    it('should not create RelationshipEdge when referenceTo is missing', () => {
      const fieldXml = {
        fullName: 'Orphan__c',
        type: 'Lookup',
        label: 'Orphan',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.rel).toBeNull();
    });

    it('should set required=true when required="true" in XML', () => {
      const fieldXml = {
        fullName: 'Required__c',
        type: 'Text',
        length: '255',
        required: 'true',
        label: 'Required',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.required).toBe(true);
    });

    it('should set isExternalId=true when externalId="true"', () => {
      const fieldXml = {
        fullName: 'ExtCode__c',
        type: 'Text',
        length: '40',
        externalId: 'true',
        label: 'External Code',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.isExternalId).toBe(true);
    });

    it('should set isExternalId=true when externalId is boolean true', () => {
      const fieldXml = {
        fullName: 'ExtCode__c',
        type: 'Text',
        length: '40',
        externalId: true,
        label: 'External Code',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.isExternalId).toBe(true);
    });

    it('should not set isExternalId when externalId="false"', () => {
      const fieldXml = {
        fullName: 'Code__c',
        type: 'Text',
        length: '40',
        externalId: 'false',
        label: 'Code',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.isExternalId).toBeUndefined();
    });

    it('should not set isExternalId when externalId is absent', () => {
      const fieldXml = {
        fullName: 'Name__c',
        type: 'Text',
        length: '255',
        label: 'Name',
      };

      const result = (parser as any).parseFieldXml(fieldXml, 'Account');

      expect(result.field.isExternalId).toBeUndefined();
    });
  });

  describe('findObjectsRoot', () => {
    beforeEach(() => {
      parser.setPlatformContext(mockContext);
    });

    it('should find "objects" directory by walking up from file path', () => {
      const filePath = '/test/force-app/main/default/objects/Account/Account.object-meta.xml';

      const result = (parser as any).findObjectsRoot(filePath);

      expect(result).toBe('/test/force-app/main/default/objects');
    });

    it('should find "objects" when file is directly inside objects dir', () => {
      const filePath = '/test/objects/Account.object-meta.xml';

      const result = (parser as any).findObjectsRoot(filePath);

      expect(result).toBe('/test/objects');
    });

    it('should find "objects" when file is nested deep (up to 6 levels)', () => {
      const filePath = '/test/objects/Account/fields/subdir/deep/Very__c.field-meta.xml';

      const result = (parser as any).findObjectsRoot(filePath);

      expect(result).toBe('/test/objects');
    });

    it('should return null when no "objects" directory found within 6 levels', () => {
      const filePath = '/a/b/c/d/e/f/g/h/i/Account.object-meta.xml';

      const result = (parser as any).findObjectsRoot(filePath);

      expect(result).toBeNull();
    });

    it('should strip filename before searching directories', () => {
      const filePath = '/test/objects/Account/Account.object-meta.xml';

      const result = (parser as any).findObjectsRoot(filePath);

      expect(result).toBe('/test/objects');
    });
  });

  describe('getTriggerObjectName', () => {
    beforeEach(() => {
      parser.setPlatformContext(mockContext);
    });

    it('should extract object name from .object-meta.xml path', () => {
      const filePath = '/test/objects/Video__c/Video__c.object-meta.xml';

      const result = (parser as any).getTriggerObjectName(filePath);

      expect(result).toBe('Video__c');
    });

    it('should extract object name from field-meta.xml path inside fields/', () => {
      const filePath = '/test/objects/Account/fields/CustomField__c.field-meta.xml';

      const result = (parser as any).getTriggerObjectName(filePath);

      expect(result).toBe('Account');
    });

    it('should fall back to parent directory name when "objects" not in path', () => {
      const filePath = '/some/random/path/MyObject/test.xml';

      const result = (parser as any).getTriggerObjectName(filePath);

      expect(result).toBe('MyObject');
    });
  });

  describe('findRelatedObjects (BFS traversal)', () => {
    beforeEach(() => {
      parser.setPlatformContext(mockContext);
    });

    it('should return only the trigger object when it has no relationships', () => {
      const mockLogger = createMockLogger();
      const objects = [
        {
          apiName: 'Account',
          fields: [],
          label: 'Account',
          type: 'standard' as const,
          nameFieldType: 'Text' as const,
        },
      ];
      const relationships: any[] = [];

      const result = (parser as any).findRelatedObjects(
        'Account',
        objects,
        relationships,
        mockLogger
      );

      expect(result).toEqual(new Set(['Account']));
    });

    it('should include direct relationships (A->B)', () => {
      const mockLogger = createMockLogger();
      const objects = [
        {
          apiName: 'Account',
          fields: [],
          label: 'Account',
          type: 'standard' as const,
          nameFieldType: 'Text' as const,
        },
        {
          apiName: 'Contact',
          fields: [],
          label: 'Contact',
          type: 'standard' as const,
          nameFieldType: 'Text' as const,
        },
      ];
      const relationships = [
        {
          sourceObject: 'Contact',
          targetObject: 'Account',
          fieldApiName: 'AccountId',
          type: 'Lookup' as const,
        },
      ];

      const result = (parser as any).findRelatedObjects(
        'Account',
        objects,
        relationships,
        mockLogger
      );

      expect(result).toEqual(new Set(['Account', 'Contact']));
    });

    it('should include transitive relationships via BFS (A->B->C)', () => {
      const mockLogger = createMockLogger();
      const objects = [
        {
          apiName: 'A',
          fields: [],
          label: 'A',
          type: 'custom' as const,
          nameFieldType: 'Text' as const,
        },
        {
          apiName: 'B',
          fields: [],
          label: 'B',
          type: 'custom' as const,
          nameFieldType: 'Text' as const,
        },
        {
          apiName: 'C',
          fields: [],
          label: 'C',
          type: 'custom' as const,
          nameFieldType: 'Text' as const,
        },
      ];
      const relationships = [
        { sourceObject: 'A', targetObject: 'B', fieldApiName: 'B__c', type: 'Lookup' as const },
        { sourceObject: 'B', targetObject: 'C', fieldApiName: 'C__c', type: 'Lookup' as const },
      ];

      const result = (parser as any).findRelatedObjects('A', objects, relationships, mockLogger);

      expect(result).toEqual(new Set(['A', 'B', 'C']));
    });

    it('should handle bidirectional traversal (if B->A, triggering A finds B)', () => {
      const mockLogger = createMockLogger();
      const objects = [
        {
          apiName: 'A',
          fields: [],
          label: 'A',
          type: 'custom' as const,
          nameFieldType: 'Text' as const,
        },
        {
          apiName: 'B',
          fields: [],
          label: 'B',
          type: 'custom' as const,
          nameFieldType: 'Text' as const,
        },
      ];
      const relationships = [
        {
          sourceObject: 'B',
          targetObject: 'A',
          fieldApiName: 'A__c',
          type: 'MasterDetail' as const,
        },
      ];

      const result = (parser as any).findRelatedObjects('A', objects, relationships, mockLogger);

      expect(result).toEqual(new Set(['A', 'B']));
    });

    it('should not include objects with no path to trigger object', () => {
      const mockLogger = createMockLogger();
      const objects = [
        {
          apiName: 'A',
          fields: [],
          label: 'A',
          type: 'custom' as const,
          nameFieldType: 'Text' as const,
        },
        {
          apiName: 'B',
          fields: [],
          label: 'B',
          type: 'custom' as const,
          nameFieldType: 'Text' as const,
        },
        {
          apiName: 'C',
          fields: [],
          label: 'C',
          type: 'custom' as const,
          nameFieldType: 'Text' as const,
        },
      ];
      const relationships = [
        { sourceObject: 'B', targetObject: 'C', fieldApiName: 'C__c', type: 'Lookup' as const },
      ];

      const result = (parser as any).findRelatedObjects('A', objects, relationships, mockLogger);

      expect(result).toEqual(new Set(['A']));
    });

    it('should handle circular relationships without infinite loop', () => {
      const mockLogger = createMockLogger();
      const objects = [
        {
          apiName: 'A',
          fields: [],
          label: 'A',
          type: 'custom' as const,
          nameFieldType: 'Text' as const,
        },
        {
          apiName: 'B',
          fields: [],
          label: 'B',
          type: 'custom' as const,
          nameFieldType: 'Text' as const,
        },
      ];
      const relationships = [
        { sourceObject: 'A', targetObject: 'B', fieldApiName: 'B__c', type: 'Lookup' as const },
        { sourceObject: 'B', targetObject: 'A', fieldApiName: 'A__c', type: 'Lookup' as const },
      ];

      const result = (parser as any).findRelatedObjects('A', objects, relationships, mockLogger);

      expect(result).toEqual(new Set(['A', 'B']));
    });
  });

  describe('extractMetadataInfo', () => {
    const baseData = {
      objects: [],
      relationships: [],
    };

    it('should return label and pluralLabel from metadata', () => {
      const result = parser.extractMetadataInfo({
        ...baseData,
        metadata: {
          objectCount: 0,
          relationshipCount: 0,
          objectsRoot: '/test',
          parsedAt: '',
          objectLabel: 'Account',
          objectPluralLabel: 'Accounts',
        },
      });

      expect(result).toEqual({ label: 'Account', pluralLabel: 'Accounts' });
    });

    it('should return only label when pluralLabel is missing', () => {
      const result = parser.extractMetadataInfo({
        ...baseData,
        metadata: {
          objectCount: 0,
          relationshipCount: 0,
          objectsRoot: '/test',
          parsedAt: '',
          objectLabel: 'Account',
        },
      });

      expect(result).toEqual({ label: 'Account', pluralLabel: undefined });
    });

    it('should return only pluralLabel when label is missing', () => {
      const result = parser.extractMetadataInfo({
        ...baseData,
        metadata: {
          objectCount: 0,
          relationshipCount: 0,
          objectsRoot: '/test',
          parsedAt: '',
          objectPluralLabel: 'Accounts',
        },
      });

      expect(result).toEqual({ label: undefined, pluralLabel: 'Accounts' });
    });

    it('should trim whitespace from labels', () => {
      const result = parser.extractMetadataInfo({
        ...baseData,
        metadata: {
          objectCount: 0,
          relationshipCount: 0,
          objectsRoot: '/test',
          parsedAt: '',
          objectLabel: '  Account  ',
          objectPluralLabel: '  Accounts  ',
        },
      });

      expect(result).toEqual({ label: 'Account', pluralLabel: 'Accounts' });
    });

    it('should return null when both label and pluralLabel are missing', () => {
      const result = parser.extractMetadataInfo({
        ...baseData,
        metadata: {
          objectCount: 0,
          relationshipCount: 0,
          objectsRoot: '/test',
          parsedAt: '',
        },
      });

      expect(result).toBeNull();
    });

    it('should return null when both label and pluralLabel are empty/whitespace', () => {
      const result = parser.extractMetadataInfo({
        ...baseData,
        metadata: {
          objectCount: 0,
          relationshipCount: 0,
          objectsRoot: '/test',
          parsedAt: '',
          objectLabel: '   ',
          objectPluralLabel: '',
        },
      });

      expect(result).toBeNull();
    });
  });

  describe('parse - trigger object metadata', () => {
    it('should populate objectName, objectLabel, and objectPluralLabel from trigger object XML', async () => {
      parser.setPlatformContext(mockContext);
      const filePath = '/test/objects/Account/Account.object-meta.xml';

      mockFileSystem.findFiles
        .mockResolvedValueOnce({ success: true, data: [filePath] })
        .mockResolvedValueOnce({ success: true, data: [] });
      mockFileSystem.readFile.mockResolvedValue({
        success: true,
        data: '<?xml version="1.0"?><CustomObject><label>Account</label><pluralLabel>Accounts</pluralLabel></CustomObject>',
      });

      const result = await parser.parse(filePath, { sourceApiVersion: '60.0' });

      expect(result.metadata.objectName).toBe('Account');
      expect(result.metadata.objectLabel).toBe('Account');
      expect(result.metadata.objectPluralLabel).toBe('Accounts');
    });

    it('should leave objectLabel/objectPluralLabel undefined when XML omits them', async () => {
      parser.setPlatformContext(mockContext);
      const filePath = '/test/objects/Foo__c/Foo__c.object-meta.xml';

      mockFileSystem.findFiles
        .mockResolvedValueOnce({ success: true, data: [filePath] })
        .mockResolvedValueOnce({ success: true, data: [] });
      mockFileSystem.readFile.mockResolvedValue({
        success: true,
        data: '<?xml version="1.0"?><CustomObject><nameField><type>Text</type></nameField></CustomObject>',
      });

      const result = await parser.parse(filePath, { sourceApiVersion: '60.0' });

      expect(result.metadata.objectName).toBe('Foo__c');
      expect(result.metadata.objectLabel).toBeUndefined();
      expect(result.metadata.objectPluralLabel).toBeUndefined();
    });

    it('should pull labels only from the trigger object, not other discovered objects', async () => {
      parser.setPlatformContext(mockContext);
      const triggerPath = '/test/objects/Account/Account.object-meta.xml';
      const otherPath = '/test/objects/Contact/Contact.object-meta.xml';

      mockFileSystem.findFiles
        .mockResolvedValueOnce({ success: true, data: [triggerPath, otherPath] })
        .mockResolvedValueOnce({ success: true, data: [] });
      mockFileSystem.readFile
        .mockResolvedValueOnce({
          success: true,
          data: '<?xml version="1.0"?><CustomObject><label>Account</label><pluralLabel>Accounts</pluralLabel></CustomObject>',
        })
        .mockResolvedValueOnce({
          success: true,
          data: '<?xml version="1.0"?><CustomObject><label>Contact</label><pluralLabel>Contacts</pluralLabel></CustomObject>',
        });

      const result = await parser.parse(triggerPath, { sourceApiVersion: '60.0' });

      expect(result.metadata.objectLabel).toBe('Account');
      expect(result.metadata.objectPluralLabel).toBe('Accounts');
    });

    it('should leave labels undefined when trigger has no .object-meta.xml (field-only object)', async () => {
      parser.setPlatformContext(mockContext);
      const triggerPath = '/test/objects/Account/fields/Custom__c.field-meta.xml';

      mockFileSystem.findFiles
        .mockResolvedValueOnce({ success: true, data: [] })
        .mockResolvedValueOnce({ success: true, data: [triggerPath] });
      mockFileSystem.readFile.mockResolvedValue({
        success: true,
        data: '<?xml version="1.0"?><CustomField><fullName>Custom__c</fullName><type>Text</type><length>255</length></CustomField>',
      });

      const result = await parser.parse(triggerPath, { sourceApiVersion: '60.0' });

      expect(result.metadata.objectName).toBe('Account');
      expect(result.metadata.objectLabel).toBeUndefined();
      expect(result.metadata.objectPluralLabel).toBeUndefined();
    });
  });

  describe('validate', () => {
    it('should return valid=true when no platform limit violations', () => {
      const data = {
        objects: [
          {
            apiName: 'Account',
            label: 'Account',
            type: 'standard' as const,
            nameFieldType: 'Text' as const,
            fields: [
              { apiName: 'Name', label: 'Name', dataType: 'Text(255)', isRelationship: false },
            ],
          },
        ],
        relationships: [],
        metadata: { objectCount: 1, relationshipCount: 0, objectsRoot: '/test', parsedAt: '' },
      };

      const result = parser.validate!(data);

      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    it('should return error when object exceeds 2 Master-Detail relationships', () => {
      const data = {
        objects: [
          {
            apiName: 'Child__c',
            label: 'Child',
            type: 'custom' as const,
            nameFieldType: 'Text' as const,
            fields: [],
          },
        ],
        relationships: [
          {
            sourceObject: 'Child__c',
            targetObject: 'Parent1__c',
            fieldApiName: 'P1__c',
            type: 'MasterDetail' as const,
          },
          {
            sourceObject: 'Child__c',
            targetObject: 'Parent2__c',
            fieldApiName: 'P2__c',
            type: 'MasterDetail' as const,
          },
          {
            sourceObject: 'Child__c',
            targetObject: 'Parent3__c',
            fieldApiName: 'P3__c',
            type: 'MasterDetail' as const,
          },
        ],
        metadata: { objectCount: 1, relationshipCount: 3, objectsRoot: '/test', parsedAt: '' },
      };

      const result = parser.validate!(data);

      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain('Child__c');
      expect(result.errors[0]).toContain('Master-Detail');
      expect(result.errors[0]).toContain('3');
    });

    it('should return warning for custom objects with zero fields', () => {
      const data = {
        objects: [
          {
            apiName: 'Empty__c',
            label: 'Empty',
            type: 'custom' as const,
            nameFieldType: 'Text' as const,
            fields: [],
          },
        ],
        relationships: [],
        metadata: { objectCount: 1, relationshipCount: 0, objectsRoot: '/test', parsedAt: '' },
      };

      const result = parser.validate!(data);

      expect(result.valid).toBe(true);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0]).toContain('Empty__c');
      expect(result.warnings[0]).toContain('no custom fields');
    });

    it('should not warn for standard objects with zero fields', () => {
      const data = {
        objects: [
          {
            apiName: 'Account',
            label: 'Account',
            type: 'standard' as const,
            nameFieldType: 'Text' as const,
            fields: [],
          },
        ],
        relationships: [],
        metadata: { objectCount: 1, relationshipCount: 0, objectsRoot: '/test', parsedAt: '' },
      };

      const result = parser.validate!(data);

      expect(result.valid).toBe(true);
      expect(result.warnings).toEqual([]);
    });

    it('should accumulate multiple errors and warnings', () => {
      const data = {
        objects: [
          {
            apiName: 'Child1__c',
            label: 'Child1',
            type: 'custom' as const,
            nameFieldType: 'Text' as const,
            fields: [],
          },
          {
            apiName: 'Child2__c',
            label: 'Child2',
            type: 'custom' as const,
            nameFieldType: 'Text' as const,
            fields: [],
          },
        ],
        relationships: [
          {
            sourceObject: 'Child1__c',
            targetObject: 'P1__c',
            fieldApiName: 'F1',
            type: 'MasterDetail' as const,
          },
          {
            sourceObject: 'Child1__c',
            targetObject: 'P2__c',
            fieldApiName: 'F2',
            type: 'MasterDetail' as const,
          },
          {
            sourceObject: 'Child1__c',
            targetObject: 'P3__c',
            fieldApiName: 'F3',
            type: 'MasterDetail' as const,
          },
        ],
        metadata: { objectCount: 2, relationshipCount: 3, objectsRoot: '/test', parsedAt: '' },
      };

      const result = parser.validate!(data);

      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.warnings).toHaveLength(2);
    });
  });

  describe('getVizDependentFilePaths', () => {
    beforeEach(() => {
      mockFileSystem = mockContext.fileSystem as jest.Mocked<IFileSystem>;
    });

    it('should return [filePath] when platform context is not set', async () => {
      const result = await parser.getVizDependentFilePaths('/test/Account.object-meta.xml');

      expect(result).toEqual(['/test/Account.object-meta.xml']);
    });

    it('should return [filePath] when objects root cannot be found', async () => {
      parser.setPlatformContext(mockContext);

      const result = await parser.getVizDependentFilePaths('/invalid/Account.object-meta.xml');

      expect(result).toEqual(['/invalid/Account.object-meta.xml']);
    });

    it('should return [filePath] when readDirectory fails', async () => {
      parser.setPlatformContext(mockContext);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: false,
        error: { message: 'Read failed' },
      });

      const result = await parser.getVizDependentFilePaths(
        '/test/objects/Account/Account.object-meta.xml'
      );

      expect(result).toEqual(['/test/objects/Account/Account.object-meta.xml']);
    });

    it('should collect .object-meta.xml and .field-meta.xml paths from all object dirs', async () => {
      parser.setPlatformContext(mockContext);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: true,
        data: [
          { name: 'Account', isFile: false, isDirectory: true, isSymbolicLink: false },
          { name: 'Contact', isFile: false, isDirectory: true, isSymbolicLink: false },
        ],
      });
      mockFileSystem.exists
        .mockResolvedValueOnce(true) // Account.object-meta.xml
        .mockResolvedValueOnce(true) // Account fields dir
        .mockResolvedValueOnce(true) // Contact.object-meta.xml
        .mockResolvedValueOnce(true); // Contact fields dir
      mockFileSystem.readDirectory
        .mockResolvedValueOnce({
          success: true,
          data: [
            { name: 'Account', isFile: false, isDirectory: true, isSymbolicLink: false },
            { name: 'Contact', isFile: false, isDirectory: true, isSymbolicLink: false },
          ],
        })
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
              name: 'Email__c.field-meta.xml',
              isFile: true,
              isDirectory: false,
              isSymbolicLink: false,
            },
          ],
        });

      const result = await parser.getVizDependentFilePaths(
        '/test/objects/Account/Account.object-meta.xml'
      );

      expect(result).toContain('/test/objects/Account/Account.object-meta.xml');
      expect(result).toContain('/test/objects/Contact/Contact.object-meta.xml');
      expect(result).toContain('/test/objects/Account/fields/Name__c.field-meta.xml');
      expect(result).toContain('/test/objects/Contact/fields/Email__c.field-meta.xml');
    });

    it('should skip file entries (non-directories) in the objects root', async () => {
      parser.setPlatformContext(mockContext);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: true,
        data: [
          { name: 'readme.txt', isFile: true, isDirectory: false, isSymbolicLink: false },
          { name: 'Account', isFile: false, isDirectory: true, isSymbolicLink: false },
        ],
      });
      mockFileSystem.exists
        .mockResolvedValueOnce(true) // Account.object-meta.xml
        .mockResolvedValueOnce(false); // Account fields dir

      const result = await parser.getVizDependentFilePaths(
        '/test/objects/Account/Account.object-meta.xml'
      );

      expect(result).toContain('/test/objects/Account/Account.object-meta.xml');
      expect(result).not.toContain('/test/objects/readme.txt');
    });

    it('should handle objects dir that has no fields/ subdirectory', async () => {
      parser.setPlatformContext(mockContext);
      mockFileSystem.readDirectory.mockResolvedValue({
        success: true,
        data: [{ name: 'Account', isFile: false, isDirectory: true, isSymbolicLink: false }],
      });
      mockFileSystem.exists
        .mockResolvedValueOnce(true) // Account.object-meta.xml
        .mockResolvedValueOnce(false); // No fields dir

      const result = await parser.getVizDependentFilePaths(
        '/test/objects/Account/Account.object-meta.xml'
      );

      expect(result).toEqual(['/test/objects/Account/Account.object-meta.xml']);
    });
  });
});
