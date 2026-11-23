/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * @render for the VS Code lane: each file plugin, opened from a real workspace
 * file through the real extension, draws its fixture inside the webview; the
 * payload-only flowintent draws a payload another extension pushes.
 *
 * The component assertions are shared with the web lane (`shared/assertions/`),
 * run here on `pluginFrame(window)`. Opening the file, starting the
 * visualization and waiting for the webview stay in this lane.
 */
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test as plainTest } from '@playwright/test';
import { expectKeyValueFixtureRendered } from '../../shared/assertions/keyvaluetable.js';
import { KEY_VALUE_TABLE_FIXTURES, keyValueTableCase } from '../../shared/cases/keyvaluetable.js';
import { schemaCase } from '../../shared/cases/schema.js';
import {
  EXPECT_RENDERED,
  RENDER_CASES,
  fixturePath,
  openVisualization,
  visualizeFile,
} from '../support/cases.js';
import { PAYLOAD_CASES, loadPayload, pushPayload } from '../support/payload.js';
import { expect, pluginFrame, test } from '../support/vscode.js';

const PLUGINS_DIR = fileURLToPath(new URL('../../../../src/plugins', import.meta.url));

// Every plugin gets a test below: a new plugin without one fails here.
// Plain Playwright `test`, not the VS Code one: pure filesystem check, so no VS Code launch,
// and a launch failure must not read as missing coverage.
plainTest('every plugin under src/plugins has a VS Code render test', () => {
  const plugins = readdirSync(PLUGINS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const covered = [
    ...RENDER_CASES.map((plugin) => plugin.id),
    ...PAYLOAD_CASES.map((payload) => payload.id),
  ].sort();
  expect(
    covered,
    'add the plugin to RENDER_CASES (support/cases.ts) or PAYLOAD_CASES (support/payload.ts)'
  ).toEqual(plugins);
});

for (const plugin of RENDER_CASES) {
  test(`${plugin.id}: renders the fixture in the webview @render`, async ({ vscode }) => {
    const { window } = vscode;
    await openVisualization(window, plugin);

    // The web lane's component assertions for this fixture, on the real webview:
    // every component drawn, and no error block. The real host builds the
    // payload itself, so a contract change it does not meet shows up here.
    await EXPECT_RENDERED[plugin.id](pluginFrame(window));

    // The webview loads this plugin's own UI bundle: the bundle is a module script from the
    // webview resource origin, under the plugin's own ui folder.
    const bundle = pluginFrame(window).locator('script[type="module"]').first();
    await expect(bundle).toHaveAttribute(
      'src',
      new RegExp(
        `^https://file(?:\\+|%2B)\\.vscode-resource\\.vscode-cdn\\.net/.*/dist/plugins/${plugin.id}/ui/`
      )
    );
  });
}

// keyvaluetable handles many metadata types: render the committed fixture of each (the primary
// one is already covered by RENDER_CASES above).
for (const fixture of KEY_VALUE_TABLE_FIXTURES.filter(
  (f) => f.path !== keyValueTableCase.fixture
)) {
  test(`keyvaluetable: renders the ${fixture.path} fixture @render`, async ({ vscode }) => {
    const { window } = vscode;
    await visualizeFile(window, fixturePath('keyvaluetable', fixture.path), 'button');
    await expectKeyValueFixtureRendered(pluginFrame(window), fixture);
  });
}

// Payload-only: no file. Another extension pushes the payload by id, as Flow Jam does.
for (const { id, fixture, expectRendered } of PAYLOAD_CASES) {
  test(`${id}: renders a payload pushed by another extension @render`, async ({ vscode }) => {
    await pushPayload(vscode, 'show', id, loadPayload(fixture));
    await expectRendered(pluginFrame(vscode.window));
  });
}

// The other way in: the command palette instead of the editor title button.
test('flexipage: Visualization: Visualize from the command palette @render', async ({ vscode }) => {
  const plugin = RENDER_CASES.find((candidate) => candidate.id === 'flexipage');
  if (!plugin) {
    throw new Error('flexipage case missing from RENDER_CASES');
  }
  await visualizeFile(vscode.window, fixturePath(plugin.id, plugin.fixture), 'palette');
  await EXPECT_RENDERED[plugin.id](pluginFrame(vscode.window));
});

// Schema also opens from a `.field-meta.xml` (here a custom field on the
// standard Account, which has no object file) and draws the object around it.
test('schema: renders from a .field-meta.xml file @render', async ({ vscode }) => {
  await visualizeFile(
    vscode.window,
    fixturePath(schemaCase.id, 'objects/Account/fields/Loyalty_Tier__c.field-meta.xml')
  );
  const frame = pluginFrame(vscode.window);
  const account = frame.locator('.schema-visualization .object-card').filter({
    has: frame.locator('.object-card__title', { hasText: /^Account$/ }),
  });
  await expect(account).toBeVisible();
  await expect(
    account.locator('.field-row:has(.field-row__api-name:text-is("Loyalty_Tier__c"))')
  ).toBeVisible();
});
