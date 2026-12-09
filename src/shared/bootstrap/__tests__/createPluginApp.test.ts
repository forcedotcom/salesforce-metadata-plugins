/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

const mockGetPluginData = jest.fn();
const mockUnsubscribe = jest.fn();
let mockUpdateHandler: ((data: unknown) => void) | undefined;
const mockRender = jest.fn();
const mockUnmount = jest.fn();
const mockCreateRoot = jest.fn(() => ({ render: mockRender, unmount: mockUnmount }));
const mockSendError = jest.fn();

jest.mock('@salesforce/metadata-core-sdk', () => ({
  ErrorCategory: { Rendering: 'Rendering' },
  getPluginData: mockGetPluginData,
  onDataUpdate: jest.fn((handler: (data: unknown) => void) => {
    mockUpdateHandler = handler;
    return mockUnsubscribe;
  }),
  setupErrorHandlers: jest.fn(),
  ErrorBuilder: {
    create: () => {
      const builder = {
        category: jest.fn(),
        message: jest.fn(),
        context: jest.fn(),
        send: mockSendError,
      };
      builder.category.mockReturnValue(builder);
      builder.message.mockReturnValue(builder);
      builder.context.mockReturnValue(builder);
      return builder;
    },
  },
}));

jest.mock('react-dom/client', () => ({ createRoot: mockCreateRoot }));
jest.mock('@shared/components/ErrorBoundary', () => ({
  ErrorBoundary: ({ children }: { children: unknown }) => children,
}));

describe('createPluginApp source contracts', () => {
  let rootElement: { innerHTML: string };

  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    mockUpdateHandler = undefined;
    rootElement = { innerHTML: '' };
    (globalThis as unknown as { document: unknown }).document = {
      getElementById: jest.fn(() => rootElement),
    };
  });

  afterEach(() => {
    delete (globalThis as unknown as { document?: unknown }).document;
  });

  it('rejects a host source mismatch once and tears down recovery updates', async () => {
    mockGetPluginData.mockResolvedValue({
      data: { nodes: [] },
      context: { kind: 'payload', pluginId: 'flowintent' },
      fileId: 'render-1',
    });
    const { createPluginApp } = await import('../createPluginApp');

    await createPluginApp({
      pluginName: 'File Plugin',
      rootClass: 'file-plugin',
      expectedSourceKind: 'file',
      render: () => null,
    });

    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
    expect(mockSendError).toHaveBeenCalledTimes(1);
    expect(mockCreateRoot).not.toHaveBeenCalled();
    mockUpdateHandler?.({
      data: { valid: true },
      context: { kind: 'file', filePath: '/safe.xml', fileName: 'safe.xml' },
      fileId: 'file-2',
    });
    expect(mockCreateRoot).not.toHaveBeenCalled();
    expect(mockSendError).toHaveBeenCalledTimes(1);
    expect(rootElement.innerHTML).not.toContain('File: Unknown');
  });

  it('escapes a hostile file path in the validation error view', async () => {
    const hostile = '/force-app/<img src=x onerror=alert(1)>.flow-meta.xml';
    mockGetPluginData.mockResolvedValue({
      data: { nodes: [] },
      context: { kind: 'file', filePath: hostile, fileName: 'x.flow-meta.xml' },
      fileId: 'file-1',
    });
    const { createPluginApp } = await import('../createPluginApp');

    await createPluginApp({
      pluginName: 'File Plugin',
      rootClass: 'file-plugin',
      expectedSourceKind: 'file',
      validateData: () => 'Flow <b>has</b> no elements',
      render: () => null,
    });

    expect(rootElement.innerHTML).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(rootElement.innerHTML).toContain('Flow &lt;b&gt;has&lt;/b&gt; no elements');
    expect(rootElement.innerHTML).not.toContain('<img');
    expect(rootElement.innerHTML).not.toContain('<b>');
  });

  it('normalizes legacy file contexts for initial data and live updates', async () => {
    const renderPlugin = jest.fn(() => null);
    mockGetPluginData.mockResolvedValue({
      data: { version: 1 },
      context: { filePath: '/legacy.xml', fileName: 'legacy.xml' },
      fileId: 'file-1',
    });
    const { createPluginApp } = await import('../createPluginApp');

    await createPluginApp({
      pluginName: 'File Plugin',
      rootClass: 'file-plugin',
      expectedSourceKind: 'file',
      render: renderPlugin,
    });
    mockUpdateHandler?.({
      data: { version: 2 },
      context: { filePath: '/legacy.xml', fileName: 'legacy.xml' },
      fileId: 'file-2',
    });

    expect(mockSendError).not.toHaveBeenCalled();
    expect(mockCreateRoot).toHaveBeenCalledTimes(1);
    expect(renderPlugin).toHaveBeenNthCalledWith(
      1,
      { version: 1 },
      expect.objectContaining({
        kind: 'file',
        filePath: '/legacy.xml',
        fileName: 'legacy.xml',
      })
    );
    expect(renderPlugin).toHaveBeenNthCalledWith(
      2,
      { version: 2 },
      expect.objectContaining({
        kind: 'file',
        filePath: '/legacy.xml',
        fileName: 'legacy.xml',
      })
    );
  });

  it('rejects a legacy file context for a payload-only plugin', async () => {
    mockGetPluginData.mockResolvedValue({
      data: { nodes: [] },
      context: { filePath: '/legacy.xml', fileName: 'legacy.xml' },
      fileId: 'file-1',
    });
    const { createPluginApp } = await import('../createPluginApp');

    await createPluginApp({
      pluginName: 'Payload Plugin',
      rootClass: 'payload-plugin',
      expectedSourceKind: 'payload',
      render: () => null,
    });

    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
    expect(mockSendError).toHaveBeenCalledTimes(1);
    expect(mockCreateRoot).not.toHaveBeenCalled();
  });

  it('reports a malformed primitive context without throwing', async () => {
    mockGetPluginData.mockResolvedValue({
      data: { nodes: [] },
      context: 'invalid-context',
      fileId: 'file-1',
    });
    const { createPluginApp } = await import('../createPluginApp');

    await createPluginApp({
      pluginName: 'File Plugin',
      rootClass: 'file-plugin',
      expectedSourceKind: 'file',
      render: () => null,
    });

    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
    expect(mockSendError).toHaveBeenCalledTimes(1);
    expect(mockCreateRoot).not.toHaveBeenCalled();
    expect(rootElement.innerHTML).toContain('Error: Unsupported visualization source');
  });

  it('keeps payload component identity stable across render-envelope updates', async () => {
    mockGetPluginData.mockResolvedValue({
      data: { version: 1 },
      context: { kind: 'payload', pluginId: 'flowintent' },
      fileId: 'render-1',
    });
    const { createPluginApp } = await import('../createPluginApp');

    await createPluginApp({
      pluginName: 'Flow Intent',
      rootClass: 'flowintent',
      expectedSourceKind: 'payload',
      render: () => null,
    });
    mockUpdateHandler?.({
      data: { version: 2 },
      context: { kind: 'payload', pluginId: 'flowintent' },
      fileId: 'render-2',
    });

    expect(mockCreateRoot).toHaveBeenCalledTimes(1);
    expect(mockRender).toHaveBeenCalledTimes(2);
  });
});
