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
} from '../../shared/host-contract.js';
import type { PluginCase } from '../../playwright/specs/suites.js';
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
} from '../../playwright/specs/support.js';
import { openPlugin, pushDataUpdate, readRejected } from './host.js';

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
      // Precondition: the bridge really is absent, so the empty outbox means
      // "nothing could be sent" and not "a bridge nobody used".
      expect(await page.evaluate(() => '__ExtensionHostPostMessage' in window)).toBe(false);
      expect(await readOutbox(page)).toEqual([]);
    });

    test('top level: messages from its own window are taken', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      await openPlugin(page, cfg.id, valid);
      await expect(rendered(page)).toBeVisible();
      expect(await sentOfType(page, REQUEST_PLUGIN_DATA)).toHaveLength(1);
      // VS Code posts into the webview's own window; there is no parent.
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

    test('render correlation: outbound messages carry the render id', { tag }, async ({ page }) => {
      await openPlugin(page, cfg.id, await cfg.valid(), { expectedRenderId: 'render-2' });
      await expect(rendered(page)).toBeVisible();
      const sent = await expectSent(page, REQUEST_PLUGIN_DATA);
      expect(sent.map((m) => (m as { renderId?: string }).renderId)).toEqual(['render-2']);
      const outbox = await readOutbox(page);
      expect(outbox.length).toBeGreaterThan(0);
      expect(outbox.filter((m) => (m as { renderId?: string }).renderId !== 'render-2')).toEqual(
        []
      );
    });

    test('no render correlation: outbound messages are not stamped', { tag }, async ({ page }) => {
      await openPlugin(page, cfg.id, await cfg.valid());
      await expect(rendered(page)).toBeVisible();
      const outbox = await readOutbox(page);
      expect(outbox.length).toBeGreaterThan(0);
      expect(outbox.filter((m) => 'renderId' in m)).toEqual([]);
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
      // The bundle did try to send, and the bridge threw; nothing got through.
      await expect
        .poll(async () => (await readRejected(page)).map((m) => m.type))
        .toEqual([SUBMIT_EDIT]);
      expect(await sentOfType(page, SUBMIT_EDIT)).toEqual([]);
      await expect(ve.panel).toBeVisible();
      await expect(ve.chips).toHaveText([nodeOf(valid, target.id).apiName]);
      await expect(ve.input).toHaveValue('Will not go through');
      await expect(ve.hint).toHaveText('⌘/Ctrl + Enter to send');
      await expect(ve.active).toHaveCount(1);
    });
  });
}
