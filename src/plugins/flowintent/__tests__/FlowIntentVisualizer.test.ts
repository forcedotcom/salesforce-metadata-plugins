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

import { FlowIntentVisualizer } from '../FlowIntentVisualizer';
import { FlowIntentParser } from '../FlowIntentParser';
import { FLOW_INTENT_PLUGIN_ID } from '../types';
import { getAllVisualizers } from '../../../index';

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
  return {
    sendEvent: jest.fn(),
    startSpan: jest.fn().mockReturnValue(span),
    createChild: jest.fn(),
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

describe('FlowIntentVisualizer', () => {
  let visualizer: FlowIntentVisualizer;

  beforeEach(() => {
    visualizer = new FlowIntentVisualizer();
  });

  it('returns payload-only plugin metadata (honest empty filePatterns + payloadOnly)', () => {
    const info = visualizer.getMetadataPluginInfo();
    expect(info.id).toBe(FLOW_INTENT_PLUGIN_ID);
    expect(info.id).toBe('flowintent'); // folder name == id (master §6/OQ-1)
    expect(info.displayName).toBe('Flow Intent (Pilot)');
    expect(info.author).toBe('Agentic Flow Authoring Team');
    expect(info.filePatterns).toEqual([]);
    expect(info.defaultEnabled).toBe(false);
    expect(info.payloadOnly).toBe(true);
  });

  it('instantiates a FlowIntentParser', () => {
    expect(visualizer.parser).toBeInstanceOf(FlowIntentParser);
  });

  it('never handles a file — it is reached only by id (canHandle always false)', () => {
    expect(visualizer.canHandle('x.flowjam-intent.json')).toBe(false);
    expect(visualizer.canHandle('/path/to/sample.flowjam-intent.json')).toBe(false);
    expect(visualizer.canHandle('MyFlow.flow-meta.xml')).toBe(false);
    expect(visualizer.canHandle('')).toBe(false);
  });

  it('initialize wires up logger and forwards the platform context to the parser', async () => {
    const context = createMockContext();
    const setSpy = jest.spyOn(visualizer.parser, 'setPlatformContext');
    await visualizer.initialize(context);
    expect(context.logger.createChild).toHaveBeenCalledWith(FLOW_INTENT_PLUGIN_ID);
    expect(setSpy).toHaveBeenCalledWith(context);
  });

  it('dispose is safe before and after initialize', async () => {
    expect(() => visualizer.dispose?.()).not.toThrow();
    await visualizer.initialize(createMockContext());
    expect(() => visualizer.dispose?.()).not.toThrow();
  });

  // No index.test.ts exists in this repo, so nothing else catches a forgotten
  // append to getAllVisualizers(). These assertions are that guard.
  describe('registration in getAllVisualizers()', () => {
    it('is included by default', () => {
      const all = getAllVisualizers();
      expect(all.some((p) => p instanceof FlowIntentVisualizer)).toBe(true);
      expect(all.map((p) => p.getMetadataPluginInfo().id)).toContain(FLOW_INTENT_PLUGIN_ID);
    });

    it('is filtered out when disabled via pluginSettings', () => {
      const all = getAllVisualizers({ pluginSettings: { [FLOW_INTENT_PLUGIN_ID]: false } });
      expect(all.some((p) => p instanceof FlowIntentVisualizer)).toBe(false);
    });
  });
});
