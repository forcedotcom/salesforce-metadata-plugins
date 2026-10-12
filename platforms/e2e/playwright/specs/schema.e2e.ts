/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — schema render, payload-guard, bootstrap, live update, vibe-edit.
 *
 * Render: the real SchemaParser runs over committed object metadata; the ERD
 * must draw a class box for each parsed object (SchemaTestA/B) with real field
 * rows inside. Guard: a payload missing `relationships` must trip
 * `validateData` and surface the invalid-data error block. The shared suites
 * (./suites) cover the bootstrap, live-update, and vibe-edit paths.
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

const PLUGIN = 'schema';
const SUCCESS = '.schema-visualization .object-card__title';
const ROOT_CLASS = 'schema-app';
const INVALID_MESSAGE =
  'Schema data structure is missing required properties (objects or relationships)';

const schema: PluginCase = {
  id: PLUGIN,
  name: 'Schema',
  rootClass: ROOT_CLASS,
  kind: 'file',
  success: SUCCESS,
  valid: () => buildPayload(PLUGIN),
  // The object's master label shows as the card subtitle ("Label: …").
  relabel: (response, text) => {
    const next = clone(response);
    (next.data as { objects: { label: string }[] }).objects[0].label = text;
    return next;
  },
  labelAt: '.schema-visualization .object-card__subtitle',
  invalid: { data: () => loadPayload('schema.invalid.json'), message: INVALID_MESSAGE },
  // Passes validation, then throws while rendering (caught by the ErrorBoundary).
  crash: (response) => {
    const next = clone(response);
    (next.data as { objects: unknown }).objects = {};
    return next;
  },
};

test('schema renders the ERD from a real parse', { tag: '@render' }, async ({ page }) => {
  const errors = await openPlugin(page, PLUGIN, await buildPayload(PLUGIN));
  // A class box per parsed object, each carrying its real API name...
  await expect(page.locator(SUCCESS)).toHaveCount(2);
  await expect(page.locator(SUCCESS, { hasText: 'SchemaTestA__c' })).toHaveCount(1);
  await expect(page.locator(SUCCESS, { hasText: 'SchemaTestB__c' })).toHaveCount(1);
  // ...with the parsed fields drawn inside the boxes, not just empty shells.
  await expect(page.locator('.schema-visualization .field-row').first()).toBeVisible();
  expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
});

test('schema rejects a payload with no relationships', { tag: '@guard' }, async ({ page }) => {
  const context = fileContext(PLUGIN, '.object-meta.xml');
  await openPlugin(page, PLUGIN, {
    data: await loadPayload('schema.invalid.json'),
    context,
    fileId: 'schema:invalid',
  });
  await expectErrorBlock(page, ROOT_CLASS, 'Error: Invalid Data', {
    message: INVALID_MESSAGE,
    filePath: context.kind === 'file' ? context.filePath : null,
  });
  await expect(page.locator(SUCCESS)).toHaveCount(0);
  const [report] = await expectSent(page, PLUGIN_ERROR);
  expect(report.payload).toMatchObject({
    category: 'Rendering',
    message: 'Schema data structure is invalid',
  });
});

bootstrapSuite(schema);
liveUpdateSuite(schema);
vibeEditSuite(schema, {
  idle: 'Select to Edit',
  active: 'Selecting…',
  placeholder: 'Describe your changes…',
});
