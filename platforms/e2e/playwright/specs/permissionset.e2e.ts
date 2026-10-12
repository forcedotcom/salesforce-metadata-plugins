/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — permissionset render, payload-guard, bootstrap, live update, vibe-edit.
 *
 * Render: the real PermissionSetParser runs over a committed
 * .permissionset-meta.xml; the grant list must draw at least one row. Guard: a
 * payload missing `apiName` must surface the invalid-data error block. The
 * shared suites (./suites) cover the bootstrap, live-update, and vibe-edit
 * paths.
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

const PLUGIN = 'permissionset';
const SUCCESS = '.permissionset-app li[data-mv-id]';
const ROOT_CLASS = 'permissionset-app';
const INVALID_MESSAGE = 'Permission set data is missing required "apiName"';

const permissionset: PluginCase = {
  id: PLUGIN,
  name: 'PermissionSet',
  rootClass: ROOT_CLASS,
  kind: 'file',
  success: SUCCESS,
  valid: () => buildPayload(PLUGIN),
  // The permission set's label heads the page.
  relabel: (response, text) => {
    const next = clone(response);
    (next.data as { label: string }).label = text;
    return next;
  },
  labelAt: '.permissionset-app h1',
  invalid: { data: () => loadPayload('permissionset.invalid.json'), message: INVALID_MESSAGE },
  // An object where the label text goes: React throws rendering it (caught by
  // the ErrorBoundary). A malformed grant list would throw before the boundary.
  crash: (response) => {
    const next = clone(response);
    (next.data as { label: unknown }).label = { e2e: true };
    return next;
  },
};

test('permissionset renders the grants from a real parse', { tag: '@render' }, async ({ page }) => {
  const errors = await openPlugin(page, PLUGIN, await buildPayload(PLUGIN));
  // The page view is headed by the parsed permission-set name...
  await expect(page.locator('.permissionset-app h1[data-mv-id]')).toHaveText(/Sales Manager/);
  // ...and lists every parsed grant, each labelled from the metadata.
  await expect(page.locator(SUCCESS)).toHaveCount(6);
  await expect(page.locator(SUCCESS, { hasText: 'AccountService' })).toHaveCount(1);
  expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
});

test('permissionset rejects a payload with no apiName', { tag: '@guard' }, async ({ page }) => {
  const context = fileContext(PLUGIN, '.permissionset-meta.xml');
  await openPlugin(page, PLUGIN, {
    data: await loadPayload('permissionset.invalid.json'),
    context,
    fileId: 'permissionset:invalid',
  });
  await expectErrorBlock(page, ROOT_CLASS, 'Error: Invalid Data', {
    message: INVALID_MESSAGE,
    filePath: context.kind === 'file' ? context.filePath : null,
  });
  await expect(page.locator(SUCCESS)).toHaveCount(0);
  const [report] = await expectSent(page, PLUGIN_ERROR);
  expect(report.payload).toMatchObject({
    category: 'Rendering',
    message: 'PermissionSet data structure is invalid',
  });
});

bootstrapSuite(permissionset);
liveUpdateSuite(permissionset);
vibeEditSuite(permissionset, {
  idle: 'Select to Edit',
  active: 'Selecting…',
  placeholder: 'Describe your changes…',
});
