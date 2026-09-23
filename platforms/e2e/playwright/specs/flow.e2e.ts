/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — flow render + payload-guard.
 *
 * Render: the real FlowParser runs over a committed .flow-meta.xml; the custom
 * canvas must draw at least one addressable node. Guard: a payload with an
 * empty `nodes` array must surface the invalid-data error block.
 */
import { test, expect } from '@playwright/test';
import { buildPayload } from '../setup/build-payload';
import {
  loadPayload,
  fileContext,
  openPlugin,
  expectInvalidDataError,
  FRAME_ERROR,
} from './support';

const PLUGIN = 'flow';
const SUCCESS = '.flow-app [data-mv-id]';
const ROOT_CLASS = 'flow-app';

test('flow renders the canvas from a real parse', async ({ page }) => {
  const errors = await openPlugin(page, PLUGIN, await buildPayload(PLUGIN));
  // Every parsed flow element gets an addressable node on the canvas...
  await expect(page.locator(SUCCESS)).toHaveCount(7);
  // ...with the real start and decision elements labelled from the metadata.
  await expect(page.locator(SUCCESS, { hasText: 'Route Support Case' })).toHaveCount(1);
  await expect(page.locator(SUCCESS, { hasText: 'Route by Priority' })).toHaveCount(1);
  expect(errors.join('\n')).not.toContain(FRAME_ERROR);
});

test('flow rejects a payload with no elements', async ({ page }) => {
  const data = await loadPayload('flow.invalid.json');
  await openPlugin(page, PLUGIN, {
    data,
    context: fileContext(PLUGIN, '.flow-meta.xml'),
    fileId: 'flow:invalid',
  });
  await expectInvalidDataError(page, ROOT_CLASS);
  await expect(page.locator(SUCCESS)).toHaveCount(0);
});
