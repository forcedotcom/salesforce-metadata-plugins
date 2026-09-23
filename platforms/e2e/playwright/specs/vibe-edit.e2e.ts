/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — vibe-edit select toggle (selectable nodes present + toggle
 * functional).
 *
 * Scope: NOT the "Send to Agent" submit round-trip (SUBMIT_EDIT has no host
 * consumer in the browser adapter). We cover only what the bundle owns on its
 * own — the select toggle. It renders iff the payload carries a non-empty
 * `selectableNodes` array (`isVibeEditAvailable(nodes) = nodes.length > 0`),
 * and toggling select mode is pure client state (no host round-trip). So:
 *   1. present  — every file plugin's real parse yields selectable nodes, so
 *      the toggle renders (proves selectableNodes flowed through the contract).
 *   2. functional — clicking flips `.mv-vibe-edit-toggle--active` on, and again
 *      off, driven entirely inside the bundle.
 *
 * flowintent is excluded: it is payload-only and its parser exposes no
 * `getSelectableNodes`, so it emits no selectable nodes and shows no toggle.
 */
import { test, expect } from '@playwright/test';
import { buildPayload, type FilePluginId } from '../setup/build-payload';
import { openPlugin, FRAME_ERROR } from './support';

const TOGGLE = '.mv-vibe-edit-toggle';
const TOGGLE_ACTIVE = '.mv-vibe-edit-toggle--active';
const TOGGLE_LABEL = 'Select components to edit with AI';

// Every file-based plugin's parser implements getSelectableNodes, so each one
// must surface the select toggle and let it be toggled.
const PLUGINS: FilePluginId[] = ['schema', 'agent', 'flow', 'permissionset', 'flexipage'];

for (const pluginId of PLUGINS) {
  test(`${pluginId} shows a functional vibe-edit select toggle`, async ({ page }) => {
    const payload = await buildPayload(pluginId);
    // Guard the premise: the real parse produced selectable nodes.
    expect((payload.selectableNodes ?? []).length).toBeGreaterThan(0);

    const errors = await openPlugin(page, pluginId, payload);

    // Present: the toggle renders because selectableNodes is non-empty.
    const toggle = page.locator(TOGGLE);
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-label', TOGGLE_LABEL);
    await expect(page.locator(TOGGLE_ACTIVE)).toHaveCount(0);

    // Functional: clicking enters select mode, clicking again leaves it.
    await toggle.click();
    await expect(page.locator(TOGGLE_ACTIVE)).toHaveCount(1);
    await toggle.click();
    await expect(page.locator(TOGGLE_ACTIVE)).toHaveCount(0);

    expect(errors.join('\n')).not.toContain(FRAME_ERROR);
  });
}
