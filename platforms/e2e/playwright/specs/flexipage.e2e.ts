/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — flexipage render, bootstrap, live update, vibe-edit (no payload-guard).
 *
 * flexipage defines no `validateData`, so there is no invalid-data path to
 * assert — no `@guard` test. The payload is produced the framework way: the
 * FlexipageVisualizer initializes (registering its UEM transformer), then its
 * parser runs over a committed .flexipage-meta.xml. The shared UEM visualizer
 * renders the region tree, so the root is `.uem-visualizer`. The shared suites
 * (./suites) cover the bootstrap, live-update, and vibe-edit paths.
 */
import { test, expect } from '@playwright/test';
import { buildPayload } from '../setup/build-payload';
import { BRIDGE_ERROR, clone, openPlugin } from './support';
import { bootstrapSuite, liveUpdateSuite, vibeEditSuite, type PluginCase } from './suites';

const PLUGIN = 'flexipage';
const SUCCESS = '.uem-visualizer [role="treeitem"]';

const flexipage: PluginCase = {
  id: PLUGIN,
  name: 'FlexiPage',
  rootClass: 'flexipage-app',
  kind: 'file',
  success: SUCCESS,
  valid: () => buildPayload(PLUGIN),
  // The page's master label is the overview title.
  relabel: (response, text) => {
    const next = clone(response);
    (
      next.data as { fragment: { attributes: { masterLabel: string } } }
    ).fragment.attributes.masterLabel = text;
    return next;
  },
  labelAt: '.overview-main-title',
  // Throws while rendering (caught by the ErrorBoundary).
  crash: (response) => {
    const next = clone(response);
    (next.data as { fragment: { children: unknown } }).fragment.children = {};
    return next;
  },
};

test(
  'flexipage renders the region tree from a real parse',
  { tag: '@render' },
  async ({ page }) => {
    const errors = await openPlugin(page, PLUGIN, await buildPayload(PLUGIN));
    // The parsed region/component tree draws one treeitem per node...
    await expect(page.locator(SUCCESS)).toHaveCount(9);
    // ...including the real page regions parsed from the metadata.
    await expect(page.locator(SUCCESS, { hasText: 'header' })).not.toHaveCount(0);
    await expect(page.locator(SUCCESS, { hasText: 'main' })).not.toHaveCount(0);
    expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
  }
);

bootstrapSuite(flexipage);
liveUpdateSuite(flexipage);
vibeEditSuite(flexipage, {
  idle: 'Select',
  active: 'Selecting',
  placeholder: 'Describe the change you want…',
});
