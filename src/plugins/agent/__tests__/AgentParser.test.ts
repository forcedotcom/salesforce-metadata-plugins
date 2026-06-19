/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { IPlatformContext, ILogger } from '@salesforce/metadata-core-sdk';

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

function createMockContext(readResult: {
  success: boolean;
  data?: string;
  error?: { message: string };
}): IPlatformContext {
  const logger = createMockLogger();
  return {
    logger,
    fileSystem: {
      readFile: jest.fn().mockResolvedValue(readResult),
    },
  } as unknown as IPlatformContext;
}

const SAMPLE_AGENT = `config:
  agent_label: "Support Bot"
  developer_name: "support_bot"

start_agent Router:
  label: "Main Router"
  description: "Routes requests"

subagent Greet:
  label: "Greeter"
  description: "Greets the user"
`;

describe('AgentParser', () => {
  it('parses .agent source into AgentScriptData', async () => {
    const parser = new AgentParser();
    const ctx = createMockContext({ success: true, data: SAMPLE_AGENT });
    parser.setPlatformContext(ctx);

    const data = await parser.parse('/tmp/sample.agent', { sourceApiVersion: '63.0' } as never);

    expect(data.filePath).toBe('/tmp/sample.agent');
    expect(data.graph).toEqual({ nodes: expect.any(Array), edges: expect.any(Array) });
  });

  it('throws a Parsing error with diagnostic details when the script has parse errors', async () => {
    const parser = new AgentParser();
    // `start_agent` declaration missing its name + body — the parser surfaces
    // this via diagnostics rather than an exception, so the parser must
    // synthesize a thrown error from the diagnostics.
    const broken = `config:\n  agent_label: "x"\n\nstart_agent\n`;
    parser.setPlatformContext(createMockContext({ success: true, data: broken }));

    await expect(parser.parse('/tmp/broken.agent', {} as never)).rejects.toMatchObject({
      category: 'Parsing',
      message: expect.stringMatching(/parse errors/i),
    });
  });

  it('produces a JSON-serializable payload (no AST shipped over postMessage)', async () => {
    const parser = new AgentParser();
    parser.setPlatformContext(createMockContext({ success: true, data: SAMPLE_AGENT }));

    const data = await parser.parse('/tmp/sample.agent', { sourceApiVersion: '63.0' } as never);

    expect(() => JSON.stringify(data)).not.toThrow();
    expect((data as unknown as Record<string, unknown>).ast).toBeUndefined();
    expect((data as unknown as Record<string, unknown>).source).toBeUndefined();
  });

  it('throws when platform context is missing', async () => {
    const parser = new AgentParser();
    await expect(parser.parse('/tmp/x.agent', {} as never)).rejects.toMatchObject({
      category: 'Configuration',
      message: expect.stringMatching(/platform context/i),
    });
  });

  it('throws when file read fails', async () => {
    const parser = new AgentParser();
    parser.setPlatformContext(createMockContext({ success: false, error: { message: 'ENOENT' } }));
    await expect(parser.parse('/tmp/missing.agent', {} as never)).rejects.toMatchObject({
      message: expect.stringMatching(/Failed to read/),
    });
  });

  it('reports a generic read failure when no error message is provided', async () => {
    const parser = new AgentParser();
    parser.setPlatformContext(createMockContext({ success: false }));
    await expect(parser.parse('/tmp/missing.agent', {} as never)).rejects.toMatchObject({
      message: expect.stringMatching(/unknown error/),
    });
  });

  it('wraps a non-categorized parse failure as a Parsing error', async () => {
    const parser = new AgentParser();
    // Read succeeds but hands back a non-string payload; the parser rejects it
    // with a Parsing-categorized error before reaching the AgentScript parse.
    parser.setPlatformContext(createMockContext({ success: true, data: 123 as unknown as string }));
    await expect(parser.parse('/tmp/odd.agent', {} as never)).rejects.toMatchObject({
      category: 'Parsing',
    });
  });

  it('falls back to a freshly created logger when setPlatformContext was bypassed', async () => {
    const parser = new AgentParser();
    // Inject context onto the private field without going through
    // setPlatformContext, so the logger is built lazily inside parse().
    (parser as unknown as { platformContext: IPlatformContext }).platformContext =
      createMockContext({ success: true, data: SAMPLE_AGENT });

    const data = await parser.parse('/tmp/sample.agent', {} as never);
    expect(data.filePath).toBe('/tmp/sample.agent');
  });

  it('extractMetadataInfo returns the meta node label', () => {
    const parser = new AgentParser();
    const info = parser.extractMetadataInfo({
      filePath: '/path/to/SupportAgent.agent',
      graph: {
        nodes: [
          {
            id: 'meta',
            type: 'meta',
            position: { x: 0, y: 0 },
            data: { nodeType: 'meta', label: 'Support Agent (v66)' },
          },
        ],
        edges: [],
      },
    });
    expect(info?.label).toBe('Support Agent (v66)');
  });

  it('extractMetadataInfo returns null when the graph has no meta node', () => {
    const parser = new AgentParser();
    const info = parser.extractMetadataInfo({
      filePath: '/path/to/x.agent',
      graph: { nodes: [], edges: [] },
    });
    expect(info).toBeNull();
  });
});
