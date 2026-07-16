/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  IPlatformContext,
  ILogger,
  ITelemetry,
  ITelemetrySpan,
} from '@salesforce/metadata-core-sdk';

import { FlowVisualizer } from '../FlowVisualizer';
import { FlowParser } from '../FlowParser';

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

function createMockTelemetry(): jest.Mocked<ITelemetry> {
  const span = {
    setAttribute: jest.fn(),
    setStatus: jest.fn(),
    recordException: jest.fn(),
    end: jest.fn(),
  } as unknown as ITelemetrySpan;
  const child: jest.Mocked<ITelemetry> = {
    sendEvent: jest.fn(),
    startSpan: jest.fn().mockReturnValue(span),
    createChild: jest.fn(),
    withSpan: jest.fn(async (_name: string, fn: (s: ITelemetrySpan) => unknown) => await fn(span)),
  } as unknown as jest.Mocked<ITelemetry>;
  return {
    sendEvent: jest.fn(),
    startSpan: jest.fn().mockReturnValue(span),
    createChild: jest.fn().mockReturnValue(child),
    withSpan: jest.fn(async (_name: string, fn: (s: ITelemetrySpan) => unknown) => await fn(span)),
  } as unknown as jest.Mocked<ITelemetry>;
}

function createMockContext(): IPlatformContext {
  return {
    logger: createMockLogger(),
    telemetry: createMockTelemetry(),
    fileSystem: {
      readFile: jest.fn(),
      basename: (p: string) => p.split('/').pop() ?? p,
    },
  } as unknown as IPlatformContext;
}

describe('FlowVisualizer', () => {
  let visualizer: FlowVisualizer;

  beforeEach(() => {
    visualizer = new FlowVisualizer();
  });

  it('returns correct plugin metadata', () => {
    const info = visualizer.getMetadataPluginInfo();
    expect(info.id).toBe('flow');
    expect(info.name).toBe('Salesforce Flow Visualizer');
    expect(info.filePatterns).toEqual(['.flow-meta.xml']);
    expect(info.priority).toBe(10);
  });

  it('instantiates a FlowParser', () => {
    expect(visualizer.parser).toBeInstanceOf(FlowParser);
  });

  it('handles .flow-meta.xml files', () => {
    expect(visualizer.canHandle('Order.flow-meta.xml')).toBe(true);
    expect(visualizer.canHandle('/path/to/MyFlow.flow-meta.xml')).toBe(true);
  });

  it('does not handle non-flow files', () => {
    expect(visualizer.canHandle('Account.object-meta.xml')).toBe(false);
    expect(visualizer.canHandle('MyPage.flexipage-meta.xml')).toBe(false);
    expect(visualizer.canHandle('Support.agent')).toBe(false);
  });

  it('initialize wires up logger and forwards the platform context to the parser', async () => {
    const context = createMockContext();
    const setSpy = jest.spyOn(visualizer.parser, 'setPlatformContext');
    await visualizer.initialize(context);
    expect(context.logger.createChild).toHaveBeenCalledWith('flow');
    expect(setSpy).toHaveBeenCalledWith(context);
  });

  it('dispose is safe before and after initialize', async () => {
    expect(() => visualizer.dispose?.()).not.toThrow();
    await visualizer.initialize(createMockContext());
    expect(() => visualizer.dispose?.()).not.toThrow();
  });
});
