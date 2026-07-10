/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { IPlatformContext, ILogger } from '@salesforce/metadata-core-sdk';

import { AgentVisualizer } from '../AgentVisualizer';
import { AgentParser } from '../AgentParser';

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

function createMockTelemetry(): unknown {
  const child = {
    sendEvent: jest.fn(),
    sendException: jest.fn(),
    withSpan: jest.fn((_name: string, _attrs: unknown, fn: () => unknown) => fn()),
    createChild: jest.fn(),
  };
  child.createChild.mockReturnValue(child);
  return child;
}

function createMockContext(): IPlatformContext {
  return {
    logger: createMockLogger(),
    telemetry: createMockTelemetry(),
    fileSystem: {
      readFile: jest.fn(),
    },
  } as unknown as IPlatformContext;
}

describe('AgentVisualizer', () => {
  let visualizer: AgentVisualizer;

  beforeEach(() => {
    visualizer = new AgentVisualizer();
  });

  it('returns correct plugin metadata', () => {
    const info = visualizer.getMetadataPluginInfo();
    expect(info.id).toBe('agent');
    expect(info.name).toBe('Salesforce Agent Script Visualizer');
    expect(info.displayName).toBe('Agent Script');
    expect(info.description).toBe('Interactive topic graph for AgentScript (.agent) files');
    expect(info.author).toBe('Metadata Visualizer Team');
    expect(info.filePatterns).toEqual(['.agent']);
    expect(info.priority).toBe(10);
  });

  it('instantiates an AgentParser', () => {
    expect(visualizer.parser).toBeInstanceOf(AgentParser);
  });

  it('handles .agent files', () => {
    expect(visualizer.canHandle('Support.agent')).toBe(true);
    expect(visualizer.canHandle('/path/to/MyAgent.agent')).toBe(true);
  });

  it('does not handle non-agent files', () => {
    expect(visualizer.canHandle('MyPage.flexipage-meta.xml')).toBe(false);
    expect(visualizer.canHandle('Account.object-meta.xml')).toBe(false);
    expect(visualizer.canHandle('notes.agent.txt')).toBe(false);
  });

  it('initialize wires up logger and forwards the platform context to the parser', async () => {
    const context = createMockContext();
    const setSpy = jest.spyOn(visualizer.parser as AgentParser, 'setPlatformContext');

    await visualizer.initialize(context);

    expect(context.logger.createChild).toHaveBeenCalledWith('agent');
    expect(setSpy).toHaveBeenCalledWith(context);
  });

  it('dispose does not throw and logs when initialized', async () => {
    const context = createMockContext();
    await visualizer.initialize(context);
    expect(() => visualizer.dispose?.()).not.toThrow();
  });

  it('dispose is safe before initialize (no logger yet)', () => {
    expect(() => visualizer.dispose?.()).not.toThrow();
  });
});
