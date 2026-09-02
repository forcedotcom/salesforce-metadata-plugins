/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * End-to-end proof of the by-id in-memory render path, plugin side.
 *
 * The framework's `VisualizationEngine.visualizeData(raw, 'flowintent')` (Plan 3
 * V2) selects this plugin by id and drives exactly this chain: it holds the
 * `FlowIntentVisualizer` returned by `getVisualizerPluginById`, calls the
 * parser's `parseContent(raw)` (never `parse` — no file is read), then the
 * optional `validate` hook, and finally the Vite UI computes the diagram layout
 * client-side from the typed result. This test walks that same sequence against
 * the frozen sample payload, using only the plugin's public surface (the
 * framework itself is off-limits here — see architecture.test.ts), and asserts
 * the payload lands as the `LayoutedFlow` shape `IntentFlowCanvas` renders.
 */

import * as fs from 'fs';
import * as path from 'path';
import { FlowIntentVisualizer } from '../FlowIntentVisualizer';
import { computeIntentFlowLayout } from '../ui/layout/computeIntentFlowLayout';
import { makeContext } from './testUtils';
import { isFlowIntentEmptyStateData, type FlowIntentViewData, type IntentFlow } from '../types';

const SAMPLE_PATH = path.join(__dirname, 'sample', 'sample.flowjam-intent.json');

function expectIntentFlow(data: FlowIntentViewData): asserts data is IntentFlow {
  expect(isFlowIntentEmptyStateData(data)).toBe(false);
  if (isFlowIntentEmptyStateData(data)) {
    throw new Error('Expected an IntentFlow');
  }
}

describe('FlowIntent by-id in-memory render path (integration)', () => {
  it('routes a raw payload parseContent → validate → the shape IntentFlowCanvas renders', async () => {
    // The host holds a raw, untyped payload (as pushed over showVisualizerData).
    const raw: unknown = JSON.parse(fs.readFileSync(SAMPLE_PATH, 'utf-8'));

    // The framework instantiates the plugin and initialize()s it once at
    // registration; this wires the parser's platform context (logger).
    const visualizer = new FlowIntentVisualizer();
    await visualizer.initialize(makeContext({}));

    // By-id selection, not by-file: the plugin never claims a path, and the
    // framework's visualizeData requires parseContent to exist (else it throws).
    expect(visualizer.getMetadataPluginInfo().payloadOnly).toBe(true);
    expect(visualizer.canHandle(SAMPLE_PATH)).toBe(false);
    expect(typeof visualizer.parser.parseContent).toBe('function');

    // Step 1 — parseContent(raw): what visualizeData calls after by-id lookup.
    const data = await visualizer.parser.parseContent!(raw);
    expectIntentFlow(data);
    expect(data.flowLabel).toBe('Opportunity Closed Won Follow-Up');
    expect(data.nodes).toHaveLength(5);
    expect(data.edges).toHaveLength(5);
    expect(data.groups).toHaveLength(1);

    // Step 2 — validate(data): the framework's post-parse gate (throws if invalid).
    const validation = visualizer.parser.validate!(data);
    expect(validation.valid).toBe(true);
    expect(validation.errors).toEqual([]);

    // Step 3 — the UI computes the layout client-side from the typed data. This
    // is exactly what IntentFlowCanvas feeds into its node/edge/group layers.
    const layout = computeIntentFlowLayout(data);

    // Every node/edge/group is carried through to a positioned render primitive.
    expect(layout.nodes).toHaveLength(data.nodes.length);
    expect(layout.edges).toHaveLength(data.edges.length);
    expect(layout.trunks.length).toBeGreaterThan(0);
    expect(layout.ports.length).toBeGreaterThan(0);
    expect(layout.groups).toHaveLength(data.groups!.length);
    expect(layout.canvasWidth).toBeGreaterThan(0);
    expect(layout.canvasHeight).toBeGreaterThan(0);

    // Node ids/types survive parse→layout (NodeCard keys off id + type).
    expect(new Set(layout.nodes.map((n) => n.id))).toEqual(new Set(data.nodes.map((n) => n.id)));
    for (const n of layout.nodes) {
      expect(n.width).toBeGreaterThan(0);
      expect(n.height).toBeGreaterThan(0);
      expect(Number.isFinite(n.x) && Number.isFinite(n.y)).toBe(true);
    }
    // Every edge has a drawable SVG path; shared endpoint dots come from ports.
    for (const e of layout.edges) {
      expect(typeof e.d).toBe('string');
      expect(e.d.length).toBeGreaterThan(0);
      expect(Number.isFinite(e.startX) && Number.isFinite(e.endX)).toBe(true);
    }
    expect(new Set(layout.ports.map((port) => `${port.nodeId}:${port.face}`)).size).toBe(
      layout.ports.length
    );
  });

  it('is deterministic — the same payload yields a byte-identical layout', async () => {
    const raw = JSON.parse(fs.readFileSync(SAMPLE_PATH, 'utf-8'));
    const parser = new FlowIntentVisualizer().parser;
    const onceData = await parser.parseContent!(raw);
    const twiceData = await parser.parseContent!(JSON.parse(JSON.stringify(raw)));
    expectIntentFlow(onceData);
    expectIntentFlow(twiceData);
    const once = computeIntentFlowLayout(onceData);
    const twice = computeIntentFlowLayout(twiceData);
    expect(JSON.stringify(once)).toBe(JSON.stringify(twice));
  });

  it('surfaces a bad payload as a throw at parseContent (no partial render)', async () => {
    const parser = new FlowIntentVisualizer().parser;
    const bad = {
      flowLabel: 'x',
      nodes: [{ id: 'a', label: 'A', type: 'start' }],
      edges: [{ from: 'a', to: 'ghost' }],
    };
    await expect(parser.parseContent!(bad)).rejects.toThrow('Invalid IntentFlow payload.');
  });
});
