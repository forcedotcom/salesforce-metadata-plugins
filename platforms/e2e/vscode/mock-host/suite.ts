/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — VS Code seam only.
 *
 * What only the top-level webview does: render correlation (`renderId`),
 * trusting its own window, no parent to fall back to when the bridge is
 * missing or throws. Called from the shared suites, so each plugin runs these
 * under its own spec.
 */
import { test, expect } from '@playwright/test';
import {
  PLUGIN_ERROR,
  REQUEST_PLUGIN_DATA,
  SUBMIT_EDIT,
  readOutbox,
} from '../../shared/host-contract';
import type { PluginCase } from '../../playwright/specs/suites';
import {
  BRIDGE_ERROR,
  clickTarget,
  enterSelectMode,
  expectErrorBlock,
  expectLogged,
  expectSent,
  nodeOf,
  pickSelectTargets,
  sentOfType,
  settle,
  vibeEdit,
  views,
} from '../../playwright/specs/support';
import { openPlugin, pushDataUpdate } from './host';

export function vscodeBootstrapSuite(cfg: PluginCase): void {
  const tag = ['@bootstrap', '@vscode'];
  const { rendered, label } = views(cfg);

  test.describe(`${cfg.id} vscode seam`, () => {
    test('no host bridge: fails fast and logs the missing bridge', { tag }, async ({ page }) => {
      const errors = await openPlugin(page, cfg.id, await cfg.valid(), { mode: 'absent' });
      // Well under the 5 s request timeout: this is the fail-fast path.
      await expectErrorBlock(page, cfg.rootClass, 'Error: Failed to load data', {
        filePath: null,
        timeout: 2_000,
      });
      await expectLogged(errors, BRIDGE_ERROR);
      // With no bridge and no parent frame, the error report has nowhere to go.
      await expectLogged(errors, 'No host communication channel available');
      expect(await readOutbox(page)).toEqual([]);
    });

    test('top level: messages from its own window are taken', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      await openPlugin(page, cfg.id, valid);
      await expect(rendered(page)).toBeVisible();
      expect(await sentOfType(page, REQUEST_PLUGIN_DATA)).toHaveLength(1);
      // VS Code posts into the webview's own window; there is no parent.
      expect(await page.evaluate(() => window.parent === window)).toBe(true);
      await pushDataUpdate(page, cfg.relabel(valid, 'E2E From Self'));
      await expect(label(page, 'E2E From Self').first()).toBeVisible();
    });

    test('render correlation: only the current renderId is taken', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      await openPlugin(page, cfg.id, valid, { expectedRenderId: 'render-2' });
      await expect(rendered(page)).toBeVisible();
      const stale = cfg.relabel(valid, 'E2E Stale Render');
      await pushDataUpdate(page, stale, { renderId: 'render-1' });
      await pushDataUpdate(page, stale);
      await settle(page);
      await expect(label(page, 'E2E Stale Render')).toHaveCount(0);
      await pushDataUpdate(page, cfg.relabel(valid, 'E2E Current Render'), {
        renderId: 'render-2',
      });
      await expect(label(page, 'E2E Current Render').first()).toBeVisible();
    });

    test('render correlation: a reply for another render is ignored', { tag }, async ({ page }) => {
      await page.clock.install();
      await openPlugin(page, cfg.id, await cfg.valid(), {
        expectedRenderId: 'render-2',
        replyRenderId: 'render-1',
      });
      await expectSent(page, REQUEST_PLUGIN_DATA);
      await settle(page);
      await expect(page.locator(cfg.success)).toHaveCount(0);
      await page.clock.fastForward(5_000);
      await expectErrorBlock(page, cfg.rootClass, 'Error: Failed to load data');
      await expectSent(page, PLUGIN_ERROR);
    });
  });
}

export function vscodeVibeEditSuite(cfg: PluginCase): void {
  const tag = ['@vibe-edit', '@vscode'];
  const { rendered } = views(cfg);

  test.describe(`${cfg.id} vscode seam vibe-edit`, () => {
    test('host rejects the edit: selection and prompt kept', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const errors = await openPlugin(page, cfg.id, valid, { rejectTypes: [SUBMIT_EDIT] });
      await expect(rendered(page)).toBeVisible();
      await enterSelectMode(page);
      const [target] = await pickSelectTargets(page, 1);
      await clickTarget(page, target);
      const ve = vibeEdit(page);
      await ve.input.fill('Will not go through');
      await ve.submit.click();
      // At top level there is no parent to fall back to.
      await expectLogged(errors, 'No host communication channel available');
      expect(await sentOfType(page, SUBMIT_EDIT)).toEqual([]);
      await expect(ve.panel).toBeVisible();
      await expect(ve.chips).toHaveText([nodeOf(valid, target.id).apiName]);
      await expect(ve.input).toHaveValue('Will not go through');
      await expect(ve.hint).toHaveText('⌘/Ctrl + Enter to send');
      await expect(ve.active).toHaveCount(1);
    });
  });
}
