/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { IPlatformContext, ILogger } from '@salesforce/metadata-core-sdk';

import { PermissionSetVisualizer } from '../PermissionSetVisualizer';
import { PermissionSetParser } from '../PermissionSetParser';

function createMockLogger(): jest.Mocked<ILogger> {
  const child = {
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

  return {
    ...child,
    createChild: jest.fn().mockReturnValue(child),
  } as unknown as jest.Mocked<ILogger>;
}

function createMockContext(): IPlatformContext {
  return {
    logger: createMockLogger(),
    fileSystem: {
      readFile: jest.fn(),
      basename: (p: string) => p.split('/').pop() ?? p,
    },
  } as unknown as IPlatformContext;
}

describe('PermissionSetVisualizer', () => {
  let visualizer: PermissionSetVisualizer;

  beforeEach(() => {
    visualizer = new PermissionSetVisualizer();
  });

  it('returns correct plugin metadata', () => {
    const info = visualizer.getMetadataPluginInfo();
    expect(info.id).toBe('permissionset');
    expect(info.name).toBe('Salesforce Permission Set Visualizer');
    expect(info.filePatterns).toEqual([
      '.permissionset-meta.xml',
      '.permissionsetgroup-meta.xml',
      '.permissionset',
      '.permissionsetgroup',
    ]);
    expect(info.priority).toBe(10);
  });

  it('instantiates a PermissionSetParser', () => {
    expect(visualizer.parser).toBeInstanceOf(PermissionSetParser);
  });

  it('handles permission set files', () => {
    expect(visualizer.canHandle('Sales_Manager.permissionset-meta.xml')).toBe(true);
    expect(visualizer.canHandle('/path/to/Admin.permissionset-meta.xml')).toBe(true);
    expect(visualizer.canHandle('/path/to/Bundle.permissionsetgroup-meta.xml')).toBe(true);
    expect(visualizer.canHandle('/mdapi/permissionsets/Data_Extract.permissionset')).toBe(true);
    expect(visualizer.canHandle('/mdapi/permissionsetgroups/Bundle.permissionsetgroup')).toBe(true);
  });

  it('does not handle non-permission-set files', () => {
    expect(visualizer.canHandle('Account.object-meta.xml')).toBe(false);
    expect(visualizer.canHandle('MyPage.flexipage-meta.xml')).toBe(false);
    expect(visualizer.canHandle('Order.flow-meta.xml')).toBe(false);
  });

  it('initialize wires up logger and forwards the platform context to the parser', async () => {
    const context = createMockContext();
    const setSpy = jest.spyOn(visualizer.parser, 'setPlatformContext' as never);
    await visualizer.initialize(context);
    expect(context.logger.createChild).toHaveBeenCalledWith('permissionset');
    expect(setSpy).toHaveBeenCalledWith(context);
  });

  it('dispose is safe before and after initialize', async () => {
    expect(() => visualizer.dispose?.()).not.toThrow();
    await visualizer.initialize(createMockContext());
    expect(() => visualizer.dispose?.()).not.toThrow();
  });
});
