/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — schema render + payload-guard.
 *
 * Render: the real SchemaParser runs over committed object metadata; the ERD
 * must draw a class box for each parsed object (SchemaTestA/B) with real field
 * rows inside. Guard: a payload missing `relationships` must trip
 * `validateData` and surface the invalid-data error block.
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

const PLUGIN = 'schema';
const SUCCESS = '.schema-visualization .object-card__title';
const ROOT_CLASS = 'schema-app';

test('schema renders the ERD from a real parse', async ({ page }) => {
  const errors = await openPlugin(page, PLUGIN, await buildPayload(PLUGIN));
  // A class box per parsed object, each carrying its real API name...
  await expect(page.locator(SUCCESS)).toHaveCount(2);
  await expect(page.locator(SUCCESS, { hasText: 'SchemaTestA__c' })).toHaveCount(1);
  await expect(page.locator(SUCCESS, { hasText: 'SchemaTestB__c' })).toHaveCount(1);
  // ...with the parsed fields drawn inside the boxes, not just empty shells.
  await expect(page.locator('.schema-visualization .field-row').first()).toBeVisible();
  expect(errors.join('\n')).not.toContain(FRAME_ERROR);
});

test('schema rejects a payload with no relationships', async ({ page }) => {
  const data = await loadPayload('schema.invalid.json');
  await openPlugin(page, PLUGIN, {
    data,
    context: fileContext(PLUGIN, '.object-meta.xml'),
    fileId: 'schema:invalid',
  });
  await expectInvalidDataError(page, ROOT_CLASS);
  await expect(page.locator(SUCCESS)).toHaveCount(0);
});
