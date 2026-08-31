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

function createMockTelemetry(): jest.Mocked<ITelemetry> {
  const mockSpan: jest.Mocked<ITelemetrySpan> = {
    setAttribute: jest.fn(),
    setAttributes: jest.fn(),
    addEvent: jest.fn(),
    recordException: jest.fn(),
    setStatus: jest.fn(),
    end: jest.fn(),
  };
  const child: jest.Mocked<ITelemetry> = {
    sendEvent: jest.fn(),
    sendException: jest.fn(),
    startSpan: jest.fn().mockReturnValue(mockSpan),
    withSpan: jest.fn(
      async (_name: string, fn: (span: ITelemetrySpan) => unknown) => await fn(mockSpan)
    ),
    createChild: jest.fn(),
  } as unknown as jest.Mocked<ITelemetry>;
  child.createChild.mockReturnValue(child);
  const t: jest.Mocked<ITelemetry> = {
    sendEvent: jest.fn(),
    sendException: jest.fn(),
    startSpan: jest.fn().mockReturnValue(mockSpan),
    withSpan: jest.fn(
      async (_name: string, fn: (span: ITelemetrySpan) => unknown) => await fn(mockSpan)
    ),
    createChild: jest.fn().mockReturnValue(child),
  } as unknown as jest.Mocked<ITelemetry>;
  return t;
}

function createMockContext(readResult: {
  success: boolean;
  data?: string;
  error?: { message: string };
}): IPlatformContext {
  const logger = createMockLogger();
  const telemetry = createMockTelemetry();
  return {
    logger,
    telemetry,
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
    // Raw syntax garbage the AgentScript grammar can't recognise. Produces
    // severity=Error diagnostics from the parser itself (source=`parser`),
    // which the plugin must surface as a thrown Parsing error since there is
    // no AST to visualize.
    const broken = `!!!not valid at all!!!`;
    parser.setPlatformContext(createMockContext({ success: true, data: broken }));

    await expect(parser.parse('/tmp/broken.agent', {} as never)).rejects.toMatchObject({
      category: 'Parsing',
      message: expect.stringMatching(/parse errors/i),
    });
  });

  it('still throws on blocking lint errors outside the non-fatal allowlist (e.g. missing agent_name)', async () => {
    const parser = new AgentParser();
    // `config-missing-agent-name` is emitted by `agentscript-lint` at
    // severity=Error, but it indicates a genuinely broken config — the parser
    // produces an empty graph. It must NOT be swept into the non-fatal bucket
    // just because it shares a source with `config-missing-default-agent-user`.
    const missingName = `config:\n  agent_label: "x"\n\nstart_agent\n`;
    parser.setPlatformContext(createMockContext({ success: true, data: missingName }));

    await expect(parser.parse('/tmp/missing-name.agent', {} as never)).rejects.toMatchObject({
      category: 'Parsing',
      message: expect.stringMatching(/parse errors/i),
    });
  });

  it('continues visualization when the script has only lint/schema errors (non-fatal)', async () => {
    const parser = new AgentParser();
    // Lint rules like `config-missing-default-agent-user` emit severity=Error
    // on a successfully parsed AST. The graph is still renderable, so the
    // plugin must NOT throw — otherwise a valid-shape script becomes
    // unviewable the moment a new lint rule ships in the parser.
    const lintOnly = `config:\n  agent_label: "x"\n  agent_name: "x"\n  agent_type: "AgentforceServiceAgent"\n`;
    parser.setPlatformContext(createMockContext({ success: true, data: lintOnly }));

    const data = await parser.parse('/tmp/lint.agent', {} as never);
    expect(data.filePath).toBe('/tmp/lint.agent');
    expect(data.graph).toEqual({ nodes: expect.any(Array), edges: expect.any(Array) });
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

  describe('telemetry', () => {
    it('creates a child telemetry client on setPlatformContext', () => {
      const parser = new AgentParser();
      const ctx = createMockContext({ success: true, data: SAMPLE_AGENT });
      parser.setPlatformContext(ctx);
      expect(ctx.telemetry.createChild).toHaveBeenCalledWith({ component: 'AgentParser' });
    });

    it('wraps the parse in a `agent.parse` span with graph-shape attributes', async () => {
      const parser = new AgentParser();
      const ctx = createMockContext({ success: true, data: SAMPLE_AGENT });
      parser.setPlatformContext(ctx);
      await parser.parse('/tmp/sample.agent', {} as never);

      const child = (ctx.telemetry.createChild as jest.Mock).mock.results[0]
        .value as jest.Mocked<ITelemetry>;
      expect(child.withSpan).toHaveBeenCalledWith('agent.parse', expect.any(Function), {
        pluginId: 'agent',
      });
      // The `startSpan` mock returns the same span instance the `withSpan`
      // callback receives, so calling it once here yields the span used
      // inside `parse()` with all attribute records preserved.
      //
      // `fileName` is intentionally NOT recorded as a span attribute —
      // `.agent` filenames are customer-authored and can leak product /
      // feature names.
      const span = (child.startSpan as jest.Mock)('agent.parse') as jest.Mocked<ITelemetrySpan>;
      expect(span.setAttribute).not.toHaveBeenCalledWith('fileName', expect.anything());
      expect(span.setAttribute).toHaveBeenCalledWith('subagentCount', expect.any(String));
    });

    it('emits `agent.parse_complete` with only subagentCount on success', async () => {
      const parser = new AgentParser();
      const ctx = createMockContext({ success: true, data: SAMPLE_AGENT });
      parser.setPlatformContext(ctx);
      await parser.parse('/tmp/sample.agent', {} as never);

      const child = (ctx.telemetry.createChild as jest.Mock).mock.results[0]
        .value as jest.Mocked<ITelemetry>;
      expect(child.sendEvent).toHaveBeenCalledWith(
        'agent.parse_complete',
        { pluginId: 'agent' },
        { subagentCount: expect.any(Number) }
      );
      const parseCompleteCall = (child.sendEvent as jest.Mock).mock.calls.find(
        (c) => c[0] === 'agent.parse_complete'
      );
      expect(parseCompleteCall?.[1]).not.toHaveProperty('fileName');
      expect(parseCompleteCall?.[2]).toEqual({ subagentCount: expect.any(Number) });
    });

    it('emits `agent.parse_incomplete` with reason=empty when only meta node is produced', async () => {
      const parser = new AgentParser();
      // Parses cleanly but declares no `start_agent` and no subagents, so the
      // graph builder emits only the meta node — a silent-failure shape
      // (Requirement 4.3).
      const configOnly = `config:\n  agent_label: "Test"\n  developer_name: "test"\n  description: "desc"\n`;
      const ctx = createMockContext({ success: true, data: configOnly });
      parser.setPlatformContext(ctx);
      await parser.parse('/tmp/config-only.agent', {} as never);

      const child = (ctx.telemetry.createChild as jest.Mock).mock.results[0]
        .value as jest.Mocked<ITelemetry>;
      expect(child.sendEvent).toHaveBeenCalledWith(
        'agent.parse_incomplete',
        { pluginId: 'agent', reason: 'empty' },
        expect.objectContaining({ nodeCount: 1, edgeCount: 0 })
      );
      const incompleteCall = (child.sendEvent as jest.Mock).mock.calls.find(
        (c) => c[0] === 'agent.parse_incomplete'
      );
      expect(incompleteCall?.[1]).not.toHaveProperty('fileName');
    });

    it('does not emit `agent.parse_incomplete` when the graph has edges', async () => {
      const parser = new AgentParser();
      const ctx = createMockContext({ success: true, data: SAMPLE_AGENT });
      parser.setPlatformContext(ctx);
      await parser.parse('/tmp/sample.agent', {} as never);

      const child = (ctx.telemetry.createChild as jest.Mock).mock.results[0]
        .value as jest.Mocked<ITelemetry>;
      const incompleteCall = (child.sendEvent as jest.Mock).mock.calls.find(
        (c) => c[0] === 'agent.parse_incomplete'
      );
      expect(incompleteCall).toBeUndefined();
    });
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
