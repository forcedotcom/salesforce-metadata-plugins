/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import * as fs from 'fs';
import * as path from 'path';
import { FlowIntentParser } from '../FlowIntentParser';
import { makeContext, makeIntentFlow } from './testUtils';

const SAMPLE_PATH = path.join(__dirname, 'sample', 'sample.flowjam-intent.json');
const SAMPLE_JSON = fs.readFileSync(SAMPLE_PATH, 'utf-8');

describe('FlowIntentParser', () => {
  it('parseContent parses the sample payload into a typed IntentFlow', () => {
    const parser = new FlowIntentParser();
    const flow = parser.parseContent(JSON.parse(SAMPLE_JSON));
    expect(flow.flowLabel).toBe('Opportunity Closed Won Follow-Up');
    expect(flow.flowType).toBe('RecordTriggered');
    expect(flow.intentSummary).toHaveLength(4);
    expect(flow.nodes).toHaveLength(5);
    expect(flow.edges).toHaveLength(5);
    expect(flow.groups).toHaveLength(1);
  });

  it('returns a detached canonical projection and strips unknown fields', () => {
    const parser = new FlowIntentParser();
    const raw = makeIntentFlow() as ReturnType<typeof makeIntentFlow> & {
      ignored?: string;
    };
    raw.ignored = 'do not retain';
    Object.assign(raw.nodes[0], { ignoredNodeField: 'do not retain' });
    Object.assign(raw.edges[0], { ignoredEdgeField: 'do not retain' });

    const flow = parser.parseContent(raw);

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

  it('parseContent throws (via assertIntentFlow) when an edge references an unknown node id', () => {
    const parser = new FlowIntentParser();
    const bad = makeIntentFlow({
      edges: [{ from: 'start', to: 'nope' }],
      groups: [],
    });
    expect(() => parser.parseContent(bad)).toThrow('Invalid IntentFlow payload.');
  });

  it('parseContent throws when a required field is missing (empty nodes)', () => {
    const parser = new FlowIntentParser();
    const bad = { ...makeIntentFlow(), nodes: [], edges: [] };
    expect(() => parser.parseContent(bad)).toThrow(/Invalid IntentFlow/);
  });

  it('parseContent still parses after setPlatformContext (logs, does not throw)', () => {
    const parser = new FlowIntentParser();
    parser.setPlatformContext(makeContext({}));
    const flow = parser.parseContent(JSON.parse(SAMPLE_JSON));
    expect(flow.nodes).toHaveLength(5);
  });

  it('parse(filePath) throws — the plugin is payload-only', async () => {
    const parser = new FlowIntentParser();
    await expect(parser.parse('/anything.flowjam-intent.json')).rejects.toThrow(/payload-only/i);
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
  });
});
