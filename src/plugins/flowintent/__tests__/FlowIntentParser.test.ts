/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import * as fs from 'fs';
import * as path from 'path';
import { FlowIntentParser } from '../FlowIntentParser';
import { makeContext, makeIntentFlow, RecordingTelemetry } from './testUtils';
import { isFlowIntentEmptyStateData, type FlowIntentViewData, type IntentFlow } from '../types';

const SAMPLE_PATH = path.join(__dirname, 'sample', 'sample.flowjam-intent.json');
const SAMPLE_JSON = fs.readFileSync(SAMPLE_PATH, 'utf-8');

function expectIntentFlow(data: FlowIntentViewData): asserts data is IntentFlow {
  expect(isFlowIntentEmptyStateData(data)).toBe(false);
  if (isFlowIntentEmptyStateData(data)) {
    throw new Error('Expected an IntentFlow');
  }
}

describe('FlowIntentParser', () => {
  it('parseContent parses the sample payload into a typed IntentFlow', async () => {
    const parser = new FlowIntentParser();
    const flow = await parser.parseContent(JSON.parse(SAMPLE_JSON));
    expectIntentFlow(flow);
    expect(flow.flowLabel).toBe('Opportunity Closed Won Follow-Up');
    expect(flow.flowType).toBe('RecordTriggered');
    expect(flow.intentSummary).toHaveLength(4);
    expect(flow.nodes).toHaveLength(5);
    expect(flow.edges).toHaveLength(5);
    expect(flow.groups).toHaveLength(1);
  });

  it('returns a detached canonical projection and strips unknown fields', async () => {
    const parser = new FlowIntentParser();
    const raw = makeIntentFlow() as ReturnType<typeof makeIntentFlow> & {
      ignored?: string;
    };
    raw.ignored = 'do not retain';
    Object.assign(raw.nodes[0], { ignoredNodeField: 'do not retain' });
    Object.assign(raw.edges[0], { ignoredEdgeField: 'do not retain' });

    const flow = await parser.parseContent(raw);
    expectIntentFlow(flow);

    expect(flow).not.toBe(raw);
    expect(flow.nodes).not.toBe(raw.nodes);
    expect(flow.nodes[0]).not.toBe(raw.nodes[0]);
    expect(flow.edges[0]).not.toBe(raw.edges[0]);
    expect(flow).not.toHaveProperty('ignored');
    expect(flow.nodes[0]).not.toHaveProperty('ignoredNodeField');
    expect(flow.edges[0]).not.toHaveProperty('ignoredEdgeField');

    const originalLabel = flow.nodes[0].label;
    raw.nodes[0].label = 'mutated after parse';
    expect(flow.nodes[0].label).toBe(originalLabel);
  });

  it('parseContent throws (via assertIntentFlow) when an edge references an unknown node id', async () => {
    const parser = new FlowIntentParser();
    const bad = makeIntentFlow({
      edges: [{ from: 'start', to: 'nope' }],
      groups: [],
    });
    await expect(parser.parseContent(bad)).rejects.toThrow('Invalid IntentFlow payload.');
  });

  it('parseContent throws when a required field is missing (empty nodes)', async () => {
    const parser = new FlowIntentParser();
    const bad = { ...makeIntentFlow(), nodes: [], edges: [] };
    await expect(parser.parseContent(bad)).rejects.toThrow(/Invalid IntentFlow/);
  });

  it('accepts and canonicalizes the exact plugin empty-state sentinel', async () => {
    const parser = new FlowIntentParser();
    const raw = Object.create(null) as { viewState: 'empty' };
    raw.viewState = 'empty';

    const result = await parser.parseContent(raw);

    expect(result).toEqual({ viewState: 'empty' });
    expect(result).not.toBe(raw);
    expect(parser.validate(result)).toEqual({ valid: true, errors: [], warnings: [] });
  });

  it.each([
    [{ viewState: 'empty', extra: true }, 'extra key'],
    [{ viewState: 'other' }, 'other discriminator'],
    [[], 'array'],
    [Object.create({ viewState: 'empty' }), 'inherited discriminator'],
  ])('rejects a malformed empty-state sentinel (%s)', async (raw) => {
    const parser = new FlowIntentParser();
    await expect(parser.parseContent(raw)).rejects.toThrow('Invalid IntentFlow payload.');
  });

  it('does not evaluate an accessor masquerading as the empty-state discriminator', async () => {
    const parser = new FlowIntentParser();
    const getter = jest.fn(() => 'empty');
    const raw = {};
    Object.defineProperty(raw, 'viewState', { enumerable: true, get: getter });

    await expect(parser.parseContent(raw)).rejects.toThrow('Invalid IntentFlow payload.');
    expect(getter).not.toHaveBeenCalled();
  });

  it('parseContent still parses after setPlatformContext (logs, does not throw)', async () => {
    const parser = new FlowIntentParser();
    parser.setPlatformContext(makeContext({}));
    const flow = await parser.parseContent(JSON.parse(SAMPLE_JSON));
    expectIntentFlow(flow);
    expect(flow.nodes).toHaveLength(5);
  });

  it('parse(filePath) throws — the plugin is payload-only', async () => {
    const parser = new FlowIntentParser();
    await expect(parser.parse('/anything.flowjam-intent.json')).rejects.toThrow(/payload-only/i);
  });

  describe('telemetry', () => {
    it('uses the peer-parser span and success-event shape', async () => {
      const telemetry = new RecordingTelemetry();
      const parser = new FlowIntentParser();
      parser.setPlatformContext(makeContext({}, telemetry));

      const flow = await parser.parseContent(JSON.parse(SAMPLE_JSON));
      expectIntentFlow(flow);

      expect(telemetry.spans).toHaveLength(1);
      expect(telemetry.spans[0]).toMatchObject({
        name: 'flowintent.parse',
        properties: { component: 'FlowIntentParser', pluginId: 'flowintent' },
        attributes: { nodeCount: flow.nodes.length, edgeCount: flow.edges.length },
        errors: [],
        ended: true,
      });
      expect(telemetry.events).toContainEqual({
        name: 'flowintent.parse_complete',
        properties: { component: 'FlowIntentParser', pluginId: 'flowintent' },
        measurements: { nodeCount: flow.nodes.length, edgeCount: flow.edges.length },
      });
    });

    it('records sorted deduplicated validator codes and the total error count', async () => {
      const telemetry = new RecordingTelemetry();
      const parser = new FlowIntentParser();
      parser.setPlatformContext(makeContext({}, telemetry));
      const bad = makeIntentFlow({
        flowLabel: '',
        edges: [
          { from: 'start', to: 'customer-secret-one' },
          { from: 'start', to: 'customer-secret-two' },
        ],
        groups: [],
      });

      await expect(parser.parseContent(bad)).rejects.toThrow('Invalid IntentFlow payload.');

      const span = telemetry.spans[0];
      expect(span.attributes).toMatchObject({
        validationCodes: 'FLOW_LABEL,UNKNOWN_EDGE_ENDPOINT',
        validationErrorCount: 3,
      });
      expect(span.errors).toHaveLength(1);
      expect(span.errors[0]).toEqual(new Error('Invalid IntentFlow payload.'));
      expect(telemetry.events).toContainEqual({
        name: 'flowintent.parse_error',
        properties: {
          component: 'FlowIntentParser',
          pluginId: 'flowintent',
          validationCodes: 'FLOW_LABEL,UNKNOWN_EDGE_ENDPOINT',
        },
        measurements: { validationErrorCount: 3 },
      });
      const recorded = JSON.stringify({ span, events: telemetry.events });
      expect(recorded).not.toContain('customer-secret');
      expect(recorded).not.toContain('flowLabel');
    });

    it('normalizes unexpected failures before withSpan records them', async () => {
      const telemetry = new RecordingTelemetry();
      const parser = new FlowIntentParser();
      parser.setPlatformContext(makeContext({}, telemetry));
      const raw = new Proxy(
        {},
        {
          getPrototypeOf: () => {
            throw new Error('customer-secret-proxy-message');
          },
        }
      );

      await expect(parser.parseContent(raw)).rejects.toThrow('Invalid IntentFlow payload.');

      expect(telemetry.spans[0].attributes).toMatchObject({
        validationCodes: 'UNEXPECTED_ERROR',
        validationErrorCount: 1,
      });
      expect(telemetry.spans[0].errors[0]).toEqual(new Error('Invalid IntentFlow payload.'));
      expect(JSON.stringify(telemetry)).not.toContain('customer-secret-proxy-message');
    });
  });

  describe('validate()', () => {
    it('returns valid for a good flow', () => {
      const parser = new FlowIntentParser();
      const result = parser.validate(makeIntentFlow());
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
      expect(result.warnings).toEqual([]);
    });

    it('maps validator errors to string[] for a bad flow', () => {
      const parser = new FlowIntentParser();
      const bad = makeIntentFlow({ edges: [{ from: 'start', to: 'ghost' }], groups: [] });
      const result = parser.validate(bad);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('unknown node id'))).toBe(true);
      expect(result.errors.join(' ')).not.toContain('ghost');
      // Each error is a "path: message" string (flattened from {path, message}).
      expect(result.errors.every((e) => typeof e === 'string')).toBe(true);
      expect(Array.isArray(result.warnings)).toBe(true);
    });

    it('formats empty validation paths as (root)', () => {
      const parser = new FlowIntentParser();
      const result = parser.validate(null as unknown as ReturnType<typeof makeIntentFlow>);
      expect(result.errors).toEqual(['(root): IntentFlow must be a JSON object.']);
    });
  });
});
