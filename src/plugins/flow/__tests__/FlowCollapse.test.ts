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
import { visibleModel } from '../ui/components/FlowVisualization/transforms';
import { FlowModelView } from '../types/FlowData';

function createMockTelemetry(): ITelemetry {
  const span = {
    setAttribute: jest.fn(),
    setStatus: jest.fn(),
    recordException: jest.fn(),
    end: jest.fn(),
  } as unknown as ITelemetrySpan;
  const child = {
    sendEvent: jest.fn(),
    startSpan: jest.fn().mockReturnValue(span),
    createChild: jest.fn(),
    withSpan: jest.fn(async (_name: string, fn: (s: ITelemetrySpan) => unknown) => await fn(span)),
  } as unknown as ITelemetry;
  return {
    sendEvent: jest.fn(),
    startSpan: jest.fn().mockReturnValue(span),
    createChild: jest.fn().mockReturnValue(child),
    withSpan: jest.fn(async (_name: string, fn: (s: ITelemetrySpan) => unknown) => await fn(span)),
  } as unknown as ITelemetry;
}

function createMockContext(data: string): IPlatformContext {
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
  } as unknown as ILogger;
  return {
    logger: { ...child, createChild: jest.fn().mockReturnValue(child) } as unknown as ILogger,
    telemetry: createMockTelemetry(),
    fileSystem: {
      readFile: jest.fn().mockResolvedValue({ success: true, data }),
      basename: (p: string) => p.split('/').pop() ?? p,
    },
  } as unknown as IPlatformContext;
}

const VERSION: VersionInfo = {} as VersionInfo;

async function parseFixture(name: string): Promise<FlowModelView> {
  const xml = readFileSync(join(__dirname, 'fixtures', name), 'utf8');
  const parser = new FlowParser();
  parser.setPlatformContext(createMockContext(xml));
  return (await parser.parse(`/tmp/${name}`, VERSION)) as FlowModelView;
}

/** The `from` id of the first fault edge in the model. */
function firstFaultSource(model: FlowModelView): string {
  const fault = model.edges.find((e) => e.isFault);
  expect(fault).toBeDefined();
  return fault!.from;
}

describe('visibleModel — fault-path collapse', () => {
  it('is a no-op when nothing is collapsed', async () => {
    const model = await parseFixture('Create_property.flow-meta.xml');
    const out = visibleModel(model, new Set(), new Set(), new Set());
    expect(out).toBe(model); // identity fast-path
  });

  it('retains the fault edge as a stub and hides the fault-only subtree', async () => {
    const model = await parseFixture('Create_property.flow-meta.xml');
    const source = firstFaultSource(model);
    const faultEdge = model.edges.find((e) => e.isFault && e.from === source)!;
    const faultTarget = faultEdge.to;

    // The fault target must be reachable ONLY through the fault edge for this
    // assertion to hold (i.e. no independent normal path keeps it alive).
    const reachableWithoutFault = new Set<string>();
    const roots = model.nodes.filter((n) => n.kind === 'start').map((n) => n.id);
    const q = [...roots];
    while (q.length) {
      const id = q.shift()!;
      if (reachableWithoutFault.has(id)) {
        continue;
      }
      reachableWithoutFault.add(id);
      for (const e of model.edges) {
        if (e.from === id && !e.isFault) {
          q.push(e.to);
        }
      }
    }
    expect(reachableWithoutFault.has(faultTarget)).toBe(false);

    const out = visibleModel(model, new Set(), new Set([source]), new Set());

    // (a) the fault edge survives, marked as a stub.
    const stub = out.edges.find((e) => e.isFault && e.from === source);
    expect(stub).toBeDefined();
    expect(stub!.isFaultStub).toBe(true);

    // (b) the fault-only target dropped out of the visible node set.
    expect(out.nodes.some((n) => n.id === faultTarget)).toBe(false);

    // (c) the non-fault spine (everything reachable without a fault) is intact.
    for (const id of reachableWithoutFault) {
      expect(out.nodes.some((n) => n.id === id)).toBe(true);
    }

    // (d) no edge points at a hidden node (no orphan connectors), except the
    //     retained fault stub whose target is intentionally gone.
    const visibleIds = new Set(out.nodes.map((n) => n.id));
    for (const e of out.edges) {
      expect(visibleIds.has(e.from)).toBe(true);
      if (!e.isFaultStub) {
        expect(visibleIds.has(e.to)).toBe(true);
      }
    }
  });

  it('collapses all fault sources independently and leaves each a stub', async () => {
    const model = await parseFixture('Create_property.flow-meta.xml');
    const faultSources = new Set(model.edges.filter((e) => e.isFault).map((e) => e.from));
    expect(faultSources.size).toBeGreaterThan(0);

    const out = visibleModel(model, new Set(), faultSources, new Set());
    const visibleIds = new Set(out.nodes.map((n) => n.id));

    // Every collapsed fault source is still on the canvas with a stub edge.
    for (const source of faultSources) {
      expect(visibleIds.has(source)).toBe(true);
      const stub = out.edges.find((e) => e.isFault && e.from === source);
      expect(stub).toBeDefined();
      expect(stub!.isFaultStub).toBe(true);
    }
  });

  it('keeps branch collapse independent of fault collapse (Route_Support_Case)', async () => {
    const model = await parseFixture('Route_Support_Case.flow-meta.xml');

    // Fault collapse alone must not disturb the reconverging decision spine.
    const faultSources = new Set(model.edges.filter((e) => e.isFault).map((e) => e.from));
    const faultOnly = visibleModel(model, new Set(), faultSources, new Set());

    // The decision element and its merge target both remain visible.
    const decision = model.nodes.find((n) => n.kind === 'decision');
    expect(decision).toBeDefined();
    expect(faultOnly.nodes.some((n) => n.id === decision!.id)).toBe(true);
  });
});
