/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — flow render, payload-guard, bootstrap, live update, vibe-edit.
 *
 * Render: the real FlowParser runs over a committed .flow-meta.xml; the custom
 * canvas must draw at least one addressable node. Guard: a payload with an
 * empty `nodes` array must surface the invalid-data error block. The shared
 * suites (./suites) cover the bootstrap, live-update, and vibe-edit paths.
 */
import { test, expect } from '@playwright/test';
import { buildPayload } from '../setup/build-payload';
import { PLUGIN_ERROR } from '../../shared/host-contract';
import {
  BRIDGE_ERROR,
  clone,
  expectErrorBlock,
  expectSent,
  fileContext,
  loadPayload,
  openPlugin,
} from './support';
import { bootstrapSuite, liveUpdateSuite, vibeEditSuite, type PluginCase } from './suites';

const PLUGIN = 'flow';
const SUCCESS = '.flow-app [data-mv-id]';
const ROOT_CLASS = 'flow-app';
const INVALID_MESSAGE = 'Flow has no elements';

const flow: PluginCase = {
  id: PLUGIN,
  name: 'Flow',
  rootClass: ROOT_CLASS,
  kind: 'file',
  success: SUCCESS,
  valid: () => buildPayload(PLUGIN),
  // The decision element's label is drawn on its canvas node.
  relabel: (response, text) => {
    const next = clone(response);
    const nodes = (next.data as { nodes: { id: string; label: string }[] }).nodes;
    const decision = nodes.find((n) => n.id === 'Route_By_Priority');
    if (!decision) {
      throw new Error('flow fixture has no Route_By_Priority decision');
    }
    decision.label = text;
    return next;
  },
  labelAt: SUCCESS,
  invalid: { data: () => loadPayload('flow.invalid.json'), message: INVALID_MESSAGE },
  // Passes validation, then throws while rendering (caught by the ErrorBoundary).
  crash: (response) => {
    const next = clone(response);
    (next.data as { edges: unknown }).edges = {};
    return next;
  },
};

test('flow renders the canvas from a real parse', { tag: '@render' }, async ({ page }) => {
  const errors = await openPlugin(page, PLUGIN, await buildPayload(PLUGIN));
  // Every parsed flow element gets an addressable node on the canvas...
  await expect(page.locator(SUCCESS)).toHaveCount(7);
  // ...with the real start and decision elements labelled from the metadata.
  await expect(page.locator(SUCCESS, { hasText: 'Route Support Case' })).toHaveCount(1);
  await expect(page.locator(SUCCESS, { hasText: 'Route by Priority' })).toHaveCount(1);
  expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
});

test('flow rejects a payload with no elements', { tag: '@guard' }, async ({ page }) => {
  const context = fileContext(PLUGIN, '.flow-meta.xml');
  await openPlugin(page, PLUGIN, {
    data: await loadPayload('flow.invalid.json'),
    context,
    fileId: 'flow:invalid',
  });
  await expectErrorBlock(page, ROOT_CLASS, 'Error: Invalid Data', {
    message: INVALID_MESSAGE,
    filePath: context.kind === 'file' ? context.filePath : null,
  });
  await expect(page.locator(SUCCESS)).toHaveCount(0);
  const [report] = await expectSent(page, PLUGIN_ERROR);
  expect(report.payload).toMatchObject({
    category: 'Rendering',
    message: 'Flow data structure is invalid',
  });
});

bootstrapSuite(flow);
liveUpdateSuite(flow);
vibeEditSuite(flow, {
  idle: 'Select to Edit',
  active: 'Selecting…',
  placeholder: 'Describe the change you want…',
  // Each update redraws the canvas and drops the selection marks (a bug).
  redrawsOnUpdate: true,
});
