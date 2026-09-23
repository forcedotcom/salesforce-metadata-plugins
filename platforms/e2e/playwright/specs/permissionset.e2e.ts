/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — permissionset render + payload-guard.
 *
 * Render: the real PermissionSetParser runs over a committed
 * .permissionset-meta.xml; the grant list must draw at least one row. Guard: a
 * payload missing `apiName` must surface the invalid-data error block.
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

const PLUGIN = 'permissionset';
const SUCCESS = '.permissionset-app li[data-mv-id]';
const ROOT_CLASS = 'permissionset-app';

test('permissionset renders the grants from a real parse', async ({ page }) => {
  const errors = await openPlugin(page, PLUGIN, await buildPayload(PLUGIN));
  // The page view is headed by the parsed permission-set name...
  await expect(page.locator('.permissionset-app h1[data-mv-id]')).toHaveText(/Sales Manager/);
  // ...and lists every parsed grant, each labelled from the metadata.
  await expect(page.locator(SUCCESS)).toHaveCount(6);
  await expect(page.locator(SUCCESS, { hasText: 'AccountService' })).toHaveCount(1);
  expect(errors.join('\n')).not.toContain(FRAME_ERROR);
});

test('permissionset rejects a payload with no apiName', async ({ page }) => {
  const data = await loadPayload('permissionset.invalid.json');
  await openPlugin(page, PLUGIN, {
    data,
    context: fileContext(PLUGIN, '.permissionset-meta.xml'),
    fileId: 'permissionset:invalid',
  });
  await expectInvalidDataError(page, ROOT_CLASS);
  await expect(page.locator(SUCCESS)).toHaveCount(0);
});
