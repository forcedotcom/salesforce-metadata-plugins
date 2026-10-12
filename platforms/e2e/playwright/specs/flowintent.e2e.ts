/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — flowintent render, payload-guard, bootstrap, live update.
 *
 * flowintent is the payload-only plugin: it has no file, so its render source
 * is a static committed payload delivered with `context.kind: 'payload'`.
 * Render: the valid IntentFlow must draw its nodes. Guard: an empty `nodes`
 * payload must surface the invalid-data error block. It has no selectable
 * nodes, so no vibe-edit suite. The shared suites (./suites) cover the
 * bootstrap and live-update paths.
 */
import { test, expect } from '@playwright/test';
import { PLUGIN_ERROR, type MockResponse } from '../../shared/host-contract';
import {
  BRIDGE_ERROR,
  clone,
  expectErrorBlock,
  expectSent,
  loadPayload,
  openPlugin,
  payloadContext,
} from './support';
import { bootstrapSuite, liveUpdateSuite, type PluginCase } from './suites';

const PLUGIN = 'flowintent';
// The plugin renders an aria-hidden measurement layer (`.node-card--measurement`)
// to size nodes before layout; target the real, visible canvas nodes only.
const SUCCESS = '.flow-intent-app .node-card:not(.node-card--measurement)';
const ROOT_CLASS = 'flow-intent-app';
const INVALID_MESSAGE = 'Flow Intent has no nodes';

async function validPayload(): Promise<MockResponse> {
  return {
    data: await loadPayload('flowintent.valid.json'),
    context: payloadContext(PLUGIN),
    fileId: 'flowintent:valid',
  };
}

const flowintent: PluginCase = {
  id: PLUGIN,
  name: 'FlowIntent',
  rootClass: ROOT_CLASS,
  kind: 'payload',
  success: SUCCESS,
  valid: validPayload,
  // Each node card shows its node's label.
  relabel: (response, text) => {
    const next = clone(response);
    (next.data as { nodes: { label: string }[] }).nodes[0].label = text;
    return next;
  },
  labelAt: SUCCESS,
  invalid: { data: () => loadPayload('flowintent.invalid.json'), message: INVALID_MESSAGE },
  // Passes validation, then throws while rendering (caught by the ErrorBoundary).
  crash: (response) => {
    const next = clone(response);
    (next.data as { edges: unknown }).edges = {};
    return next;
  },
};

test(
  'flowintent renders the intent flow from a payload source',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openPlugin(page, PLUGIN, await validPayload());
    // One visible node card per payload node, labelled from the payload...
    await expect(page.locator(SUCCESS)).toHaveCount(4);
    await expect(page.locator(SUCCESS, { hasText: 'Start here' })).toHaveCount(1);
    await expect(page.locator(SUCCESS, { hasText: 'Done' })).toHaveCount(1);
    expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
  }
);

test('flowintent rejects a payload with no nodes', { tag: '@guard' }, async ({ page }) => {
  await openPlugin(page, PLUGIN, {
    data: await loadPayload('flowintent.invalid.json'),
    context: payloadContext(PLUGIN),
    fileId: 'flowintent:invalid',
  });
  // A payload source has no file, so no file line.
  await expectErrorBlock(page, ROOT_CLASS, 'Error: Invalid Data', {
    message: INVALID_MESSAGE,
    filePath: null,
  });
  await expect(page.locator(SUCCESS)).toHaveCount(0);
  const [report] = await expectSent(page, PLUGIN_ERROR);
  expect(report.payload).toMatchObject({
    category: 'Rendering',
    message: 'FlowIntent data structure is invalid',
  });
});

bootstrapSuite(flowintent);
liveUpdateSuite(flowintent);
