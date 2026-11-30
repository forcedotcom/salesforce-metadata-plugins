/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — keyvaluetable render, payload-guard, bootstrap, live update.
 *
 * Render: the real KeyValueTableParser runs over committed custom metadata and
 * remote site files. Guard: a payload missing `apiName` must surface the
 * invalid-data error block. The shared suites (./suites) cover the bootstrap and
 * live-update paths.
 */
import { test, expect } from '@playwright/test';
import { buildPayload } from '../setup/build-payload.js';
import { clone, loadPayload, openPlugin } from './support.js';
import {
  bootstrapSuite,
  guardSuite,
  liveUpdateSuite,
  vibeEditSuite,
  type PluginCase,
} from './suites.js';
import {
  expectKeyValueFixtureRendered,
  expectKeyValueTableRendered,
} from '../../shared/assertions/keyvaluetable.js';
import { KEY_VALUE_TABLE_FIXTURES, keyValueTableCase } from '../../shared/cases/keyvaluetable.js';

const { id: PLUGIN, success: SUCCESS, rootClass: ROOT_CLASS } = keyValueTableCase;

const INVALID_MESSAGE = 'Metadata data is missing required "apiName", "entries" or "lists"';

const keyvaluetable: PluginCase = {
  id: PLUGIN,
  name: 'KeyValueTable',
  rootClass: ROOT_CLASS,
  kind: 'file',
  success: SUCCESS,
  valid: () => buildPayload(PLUGIN),
  relabel: (response, text) => {
    const next = clone(response);
    (next.data as { title: string }).title = text;
    return next;
  },
  labelAt: '.keyvaluetable-app h1',
  invalid: { data: () => loadPayload('keyvaluetable.invalid.json'), message: INVALID_MESSAGE },
  // An object where the title text goes: React throws rendering it (caught by the ErrorBoundary).
  crash: (response) => {
    const next = clone(response);
    (next.data as { title: unknown }).title = { e2e: true };
    return next;
  },
};

test(
  'keyvaluetable renders the values table from a real parse',
  { tag: '@render' },
  async ({ page }) => {
    const payload = await buildPayload(PLUGIN);
    // Pin the key parser output, so a parser change fails here, before the UI.
    expect(payload.data).toMatchObject({
      apiName: 'Tax_Rate.US_CA',
      title: 'US California',
      metadataType: 'CustomMetadata',
      lists: [
        {
          title: 'Values',
          rows: [
            ['Rate__c', '7.25'],
            ['Region__c', 'CA'],
          ],
        },
      ],
    });
    const { frame, errors } = await openPlugin(page, PLUGIN, payload);
    await expectKeyValueTableRendered(frame);
    expect(errors).toEqual([]);
  }
);

test(
  'keyvaluetable renders a flat remote site setting with its status and no list tables',
  { tag: '@render' },
  async ({ page }) => {
    const payload = await buildPayload(
      PLUGIN,
      'remoteSiteSettings/Billing_API.remoteSite-meta.xml'
    );
    expect(payload.data).toMatchObject({ metadataType: 'RemoteSiteSetting', lists: [] });
    const { frame, errors } = await openPlugin(page, PLUGIN, payload);
    await expect(frame.locator('.keyvaluetable-app h1')).toHaveText('Billing_API');
    await expect(frame.getByText('Active', { exact: true })).toBeVisible();
    await expect(frame.getByText('https://billing.example.com')).toBeVisible();
    // Only the Settings section: no repeated list, so no list tables.
    await expect(frame.getByRole('region')).toHaveCount(1);
    expect(errors).toEqual([]);
  }
);

// One test per supported metadata type, each rendering its committed fixture.
// The primary and remote site fixtures have their own, more detailed tests above.
const COVERED_ABOVE = [
  keyValueTableCase.fixture,
  'remoteSiteSettings/Billing_API.remoteSite-meta.xml',
];
for (const fixture of KEY_VALUE_TABLE_FIXTURES.filter((f) => !COVERED_ABOVE.includes(f.path))) {
  test(
    `keyvaluetable renders the ${fixture.path} fixture`,
    { tag: '@render' },
    async ({ page }) => {
      const payload = await buildPayload(PLUGIN, fixture.path);
      const { frame, errors } = await openPlugin(page, PLUGIN, payload);
      await expectKeyValueFixtureRendered(frame, fixture);
      expect(errors).toEqual([]);
    }
  );
}

guardSuite(keyvaluetable);
bootstrapSuite(keyvaluetable);
liveUpdateSuite(keyvaluetable);
vibeEditSuite(keyvaluetable, {
  idle: 'Select to Edit',
  active: 'Selecting…',
  placeholder: 'Describe your changes…',
});
