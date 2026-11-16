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

  it('drops an update whose revision is not newer than the one shown', async () => {
    const renderPlugin = jest.fn(() => null);
    mockGetPluginData.mockResolvedValue({
      data: { version: 2 },
      context: { kind: 'payload', pluginId: 'devopscenter' },
      fileId: 'view-1',
      revision: 2,
      viewKey: 'payload:devopscenter:work-items',
    });
    const { createPluginApp } = await import('../createPluginApp');

    await createPluginApp({
      pluginName: 'DevOps Center',
      rootClass: 'devopscenter',
      expectedSourceKind: 'payload',
      render: renderPlugin,
    });
    mockUpdateHandler?.({
      data: { version: 1 },
      context: { kind: 'payload', pluginId: 'devopscenter' },
      fileId: 'view-1',
      revision: 1,
      viewKey: 'payload:devopscenter:work-items',
    });
    mockUpdateHandler?.({
      data: { version: 2 },
      context: { kind: 'payload', pluginId: 'devopscenter' },
      fileId: 'view-1',
      revision: 2,
      viewKey: 'payload:devopscenter:work-items',
    });
    mockUpdateHandler?.({
      data: { version: 3 },
      context: { kind: 'payload', pluginId: 'devopscenter' },
      fileId: 'view-1',
      revision: 3,
      viewKey: 'payload:devopscenter:work-items',
    });

    expect(mockCreateRoot).toHaveBeenCalledTimes(1);
    expect(renderPlugin.mock.calls.map((call) => call[0])).toEqual([
      { version: 2 },
      { version: 3 },
    ]);
  });

  it('keeps a stale invalid update from tearing down the view', async () => {
    mockGetPluginData.mockResolvedValue({
      data: { valid: true },
      context: { kind: 'file', filePath: '/a.xml', fileName: 'a.xml' },
      fileId: 'file-1',
      revision: 5,
    });
    const { createPluginApp } = await import('../createPluginApp');

    await createPluginApp({
      pluginName: 'File Plugin',
      rootClass: 'file-plugin',
      expectedSourceKind: 'file',
      render: () => null,
      validateData: (data: { valid?: boolean }) => (data.valid ? null : 'Invalid'),
    });
    mockUpdateHandler?.({
      data: { valid: false },
      context: { kind: 'file', filePath: '/a.xml', fileName: 'a.xml' },
      fileId: 'file-1',
      revision: 4,
    });

    expect(mockUnmount).not.toHaveBeenCalled();
    expect(mockSendError).not.toHaveBeenCalled();
    expect(mockRender).toHaveBeenCalledTimes(1);
  });

  it('accepts updates without a revision in arrival order', async () => {
    const renderPlugin = jest.fn(() => null);
    mockGetPluginData.mockResolvedValue({
      data: { version: 1 },
      context: { kind: 'file', filePath: '/a.xml', fileName: 'a.xml' },
      fileId: 'file-1',
      revision: 3,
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
      context: { kind: 'file', filePath: '/a.xml', fileName: 'a.xml' },
      fileId: 'file-2',
    });

    expect(renderPlugin).toHaveBeenCalledTimes(2);
    expect(renderPlugin).toHaveBeenLastCalledWith({ version: 2 }, expect.anything());
  });

  it('replays the highest buffered revision after the initial response', async () => {
    const renderPlugin = jest.fn(() => null);
    let resolveInitial: (value: unknown) => void = () => undefined;
    mockGetPluginData.mockReturnValue(
      new Promise((resolve) => {
        resolveInitial = resolve;
      })
    );
    const { createPluginApp } = await import('../createPluginApp');

    const app = createPluginApp({
      pluginName: 'DevOps Center',
      rootClass: 'devopscenter',
      expectedSourceKind: 'payload',
      render: renderPlugin,
    });
    const update = (version: number) => ({
      data: { version },
      context: { kind: 'payload', pluginId: 'devopscenter' },
      fileId: 'view-1',
      revision: version,
      viewKey: 'payload:devopscenter:work-items',
    });
    mockUpdateHandler?.(update(3));
    mockUpdateHandler?.(update(2));
    resolveInitial(update(1));
    await app;

    expect(mockCreateRoot).toHaveBeenCalledTimes(1);
    expect(renderPlugin.mock.calls.map((call) => call[0])).toEqual([
      { version: 1 },
      { version: 3 },
    ]);
  });

  it('treats a different viewKey as a new view with its own revisions', async () => {
    const renderPlugin = jest.fn(() => null);
    mockGetPluginData.mockResolvedValue({
      data: { scope: 'a' },
      context: { kind: 'payload', pluginId: 'devopscenter' },
      fileId: 'view-a',
      revision: 9,
      viewKey: 'payload:devopscenter:a',
    });
    const { createPluginApp } = await import('../createPluginApp');

    await createPluginApp({
      pluginName: 'DevOps Center',
      rootClass: 'devopscenter',
      expectedSourceKind: 'payload',
      render: renderPlugin,
    });
    mockUpdateHandler?.({
      data: { scope: 'b' },
      context: { kind: 'payload', pluginId: 'devopscenter' },
      fileId: 'view-b',
      revision: 1,
      viewKey: 'payload:devopscenter:b',
    });

    expect(renderPlugin).toHaveBeenLastCalledWith({ scope: 'b' }, expect.anything());
    expect(mockCreateRoot).toHaveBeenCalledTimes(2);
  });

  it('escapes host-provided text in the error message', async () => {
    mockGetPluginData.mockResolvedValue({
      data: { valid: false },
      context: { kind: 'file', filePath: '/<img src=x>.xml', fileName: 'x.xml' },
      fileId: 'file-1',
    });
    const { createPluginApp } = await import('../createPluginApp');

    await createPluginApp({
      pluginName: 'File Plugin',
      rootClass: 'file-plugin',
      expectedSourceKind: 'file',
      render: () => null,
      validateData: () => 'Bad <script>alert(1)</script> value',
    });

    expect(rootElement.innerHTML).not.toContain('<img');
    expect(rootElement.innerHTML).not.toContain('<script>');
    expect(rootElement.innerHTML).toContain('&lt;img src=x&gt;');
    expect(rootElement.innerHTML).toContain('Bad &lt;script&gt;alert(1)&lt;/script&gt; value');
  });
});
