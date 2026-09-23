/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — flowintent render + payload-guard.
 *
 * flowintent is the payload-only plugin: it has no file, so its render source
 * is a static committed payload delivered with `context.kind: 'payload'`.
 * Render: the valid IntentFlow must draw its nodes. Guard: an empty `nodes`
 * payload must surface the invalid-data error block.
 */
import { test, expect } from '@playwright/test';
import {
  loadPayload,
  payloadContext,
  openPlugin,
  expectInvalidDataError,
  FRAME_ERROR,
} from './support';

const PLUGIN = 'flowintent';
// The plugin renders an aria-hidden measurement layer (`.node-card--measurement`)
// to size nodes before layout; target the real, visible canvas nodes only.
const SUCCESS = '.flow-intent-app .node-card:not(.node-card--measurement)';
const ROOT_CLASS = 'flow-intent-app';

test('flowintent renders the intent flow from a payload source', async ({ page }) => {
  const data = await loadPayload('flowintent.valid.json');
  const errors = await openPlugin(page, PLUGIN, {
    data,
    context: payloadContext(PLUGIN),
    fileId: 'flowintent:valid',
  });
  // One visible node card per payload node, labelled from the payload...
  await expect(page.locator(SUCCESS)).toHaveCount(4);
  await expect(page.locator(SUCCESS, { hasText: 'Start here' })).toHaveCount(1);
  await expect(page.locator(SUCCESS, { hasText: 'Done' })).toHaveCount(1);
  expect(errors.join('\n')).not.toContain(FRAME_ERROR);
});

test('flowintent rejects a payload with no nodes', async ({ page }) => {
  const data = await loadPayload('flowintent.invalid.json');
  await openPlugin(page, PLUGIN, {
    data,
    context: payloadContext(PLUGIN),
    fileId: 'flowintent:invalid',
  });
  await expectInvalidDataError(page, ROOT_CLASS);
  await expect(page.locator(SUCCESS)).toHaveCount(0);
});
