/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { readFileSync } from 'fs';
import { join } from 'path';
import {
  IPlatformContext,
  ILogger,
  ITelemetry,
  ITelemetrySpan,
  VersionInfo,
} from '@salesforce/metadata-core-sdk';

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
  const span: jest.Mocked<ITelemetrySpan> = {
    setAttribute: jest.fn(),
    setStatus: jest.fn(),
    recordException: jest.fn(),
    end: jest.fn(),
  } as unknown as jest.Mocked<ITelemetrySpan>;

  const child: jest.Mocked<ITelemetry> = {
    sendEvent: jest.fn(),
    startSpan: jest.fn().mockReturnValue(span),
    createChild: jest.fn(),
    withSpan: jest.fn(
      async (_name: string, fn: (span: ITelemetrySpan) => unknown) => await fn(span)
    ),
  } as unknown as jest.Mocked<ITelemetry>;

  return {
    sendEvent: jest.fn(),
    startSpan: jest.fn().mockReturnValue(span),
    createChild: jest.fn().mockReturnValue(child),
    withSpan: jest.fn(
      async (_name: string, fn: (span: ITelemetrySpan) => unknown) => await fn(span)
    ),
  } as unknown as jest.Mocked<ITelemetry>;
}

function createMockContext(readResult: {
  success: boolean;
  data?: string;
  error?: { message: string };
}): IPlatformContext {
  return {
    logger: createMockLogger(),
    telemetry: createMockTelemetry(),
    fileSystem: {
      readFile: jest.fn().mockResolvedValue(readResult),
      basename: (p: string) => p.split('/').pop() ?? p,
    },
  } as unknown as IPlatformContext;
}

/** Load one of the copied `.flow-meta.xml` fixtures as a string. */
function fixture(name: string): string {
  return readFileSync(join(__dirname, 'fixtures', name), 'utf8');
}

const VERSION: VersionInfo = {} as VersionInfo;

const SAMPLE_FLOW = `<?xml version="1.0" encoding="UTF-8"?>
<Flow xmlns="http://soap.sforce.com/2006/04/metadata">
  <label>Order Intake</label>
  <processType>Flow</processType>
  <start>
    <locationX>50</locationX>
    <locationY>0</locationY>
    <connector><targetReference>Welcome</targetReference></connector>
  </start>
  <screens>
    <name>Welcome</name>
    <label>Welcome Screen</label>
    <locationX>50</locationX>
    <locationY>120</locationY>
    <connector><targetReference>CreateCase</targetReference></connector>
  </screens>
  <recordCreates>
    <name>CreateCase</name>
    <label>Create Case</label>
    <locationX>50</locationX>
    <locationY>260</locationY>
  </recordCreates>
</Flow>`;

async function parseFixture(parser: FlowParser, file: string) {
  parser.setPlatformContext(createMockContext({ success: true, data: fixture(file) }));
  return parser.parse(`/tmp/${file}`, VERSION);
}

describe('FlowParser', () => {
  it('parses .flow-meta.xml into a FlowModel graph', async () => {
    const parser = new FlowParser();
    parser.setPlatformContext(createMockContext({ success: true, data: SAMPLE_FLOW }));

    const data = await parser.parse('/tmp/OrderIntake.flow-meta.xml', VERSION);

    expect(data.sourcePath).toBe('/tmp/OrderIntake.flow-meta.xml');
    expect(data.label).toBe('Order Intake');
    expect(data.processType).toBe('Flow');

    const ids = data.nodes.map((n) => n.id);
    expect(ids).toContain('FLOW_START');
    expect(ids).toContain('Welcome');
    expect(ids).toContain('CreateCase');
    // CreateCase has no outgoing connector → a per-branch End is minted after it.
    expect(ids.some((id) => id.startsWith('FLOW_END'))).toBe(true);

    // Start → Welcome → CreateCase → End: at least three connectors.
    expect(data.edges.length).toBeGreaterThanOrEqual(3);
  });

  it('produces a JSON-serializable payload', async () => {
    const parser = new FlowParser();
    parser.setPlatformContext(createMockContext({ success: true, data: SAMPLE_FLOW }));
    const data = await parser.parse('/tmp/OrderIntake.flow-meta.xml', VERSION);
    expect(() => JSON.stringify(data)).not.toThrow();
  });

  it('falls back to the file basename when <label> is missing', async () => {
    const parser = new FlowParser();
    const noLabel = `<Flow><start><connector><targetReference>A</targetReference></connector></start><assignments><name>A</name><label>A</label></assignments></Flow>`;
    parser.setPlatformContext(createMockContext({ success: true, data: noLabel }));
    const data = await parser.parse('/x/MyCoolFlow.flow-meta.xml', VERSION);
    expect(data.label).toBe('MyCoolFlow');
  });

  it('extracts fault edges and routes them separately', async () => {
    const parser = new FlowParser();
    const data = await parseFixture(parser, 'Create_property.flow-meta.xml');
    const faults = data.edges.filter((e) => e.isFault);
    expect(faults.length).toBeGreaterThan(0);
  });

  it('categorizes resources from the Toolbox', async () => {
    const parser = new FlowParser();
    const data = await parseFixture(parser, 'Auth_Provider_User_Registration.flow-meta.xml');
    const categories = new Set(data.resources.map((r) => r.category));
    expect(categories.has('apexVariable')).toBe(true);
    expect(categories.has('variable')).toBe(true);
    expect(data.resources.length).toBeGreaterThan(0);
  });

  it('captures decision outcomes as labeled branch edges', async () => {
    const parser = new FlowParser();
    const data = await parseFixture(parser, 'Route_Support_Case.flow-meta.xml');
    const decision = data.nodes.find((n) => n.kind === 'decision');
    expect(decision).toBeDefined();
    const branchLabels = data.edges
      .filter((e) => e.from === decision?.id)
      .map((e) => e.label)
      .filter(Boolean);
    // A 3-outcome decision (+ default) yields multiple labeled branches.
    expect(branchLabels.length).toBeGreaterThanOrEqual(2);
  });

  it('collects 264 group membership', async () => {
    const parser = new FlowParser();
    const data = await parseFixture(parser, 'Onboard_New_Hire.flow-meta.xml');
    expect(data.groups.length).toBe(1);
    const group = data.groups[0];
    expect(group.label).toBe('Provision Access');
    expect(group.memberIds).toEqual(
      expect.arrayContaining([
        'Assign_Permission_Set',
        'Add_To_Chatter_Groups',
        'Send_Welcome_Email',
      ])
    );
  });

  it('reads Start configuration', async () => {
    const parser = new FlowParser();
    const data = await parseFixture(parser, 'Onboard_New_Hire.flow-meta.xml');
    expect(data.start).toBeDefined();
    const startNode = data.nodes.find((n) => n.kind === 'start');
    expect(startNode).toBeDefined();
  });

  it('throws a Configuration error when platform context is missing', async () => {
    const parser = new FlowParser();
    await expect(parser.parse('/tmp/x.flow-meta.xml', VERSION)).rejects.toMatchObject({
      category: 'Configuration',
      message: expect.stringMatching(/platform context/i),
    });
  });

  it('throws a Dependency error when file read fails', async () => {
    const parser = new FlowParser();
    parser.setPlatformContext(createMockContext({ success: false, error: { message: 'ENOENT' } }));
    await expect(parser.parse('/tmp/missing.flow-meta.xml', VERSION)).rejects.toMatchObject({
      category: 'Dependency',
      message: expect.stringMatching(/Failed to read/),
    });
  });

  it('throws a Parsing error when the <Flow> root is missing', async () => {
    const parser = new FlowParser();
    parser.setPlatformContext(createMockContext({ success: true, data: '<NotAFlow></NotAFlow>' }));
    await expect(parser.parse('/tmp/bad.flow-meta.xml', VERSION)).rejects.toMatchObject({
      category: 'Parsing',
      message: expect.stringMatching(/missing <Flow> root/i),
    });
  });
});
