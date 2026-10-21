/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — what only a mock host can do.
 *
 * The real web adapter always defines the bridge, always answers, and has no
 * render correlation, so these run against the mock host (the plugin as the top
 * page, like a VS Code webview), or, for the iframe case, against the adapter's
 * own bundle with its bridge script removed. Everything else runs on the
 * adapter. Called from `bootstrapSuite`, so each plugin runs these under its own spec.
 */
import { test, expect } from '@playwright/test';
import {
  PLUGIN_DATA_RESPONSE,
  PLUGIN_ERROR,
  REQUEST_PLUGIN_DATA,
  readOutbox,
} from '../../shared/host-contract.js';
import { openAdapterPlugin, pushAdapterUpdate } from '../../playwright/helpers/host.js';
import type { PluginCase } from '../../playwright/specs/suites.js';
import {
  BRIDGE_ERROR,
  expectErrorBlock,
  expectLogged,
  expectSent,
  sentOfType,
  settle,
  usesAdapter,
  views,
} from '../../playwright/specs/support.js';
import { openMockPlugin, postToMock, pushMockUpdate } from './host.js';

export function mockSeamSuite(cfg: PluginCase): void {
  const tag = ['@bootstrap', '@mock'];
  const { rendered, errorBlock, label } = views(cfg);

  test.describe(`${cfg.id} mock host`, () => {
    test('no host bridge: fails fast and logs the missing bridge', { tag }, async ({ page }) => {
      const errors = await openMockPlugin(page, cfg.id, await cfg.valid(), { mode: 'absent' });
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

    if (usesAdapter(cfg.id)) {
      test(
        'in an iframe with no bridge: the report still reaches the parent',
        { tag },
        async ({ page }) => {
          const valid = await cfg.valid();
          const { frame, errors } = await openAdapterPlugin(page, cfg.id, valid, {
            withoutBridge: true,
          });
          await expectErrorBlock(frame, cfg.rootClass, 'Error: Failed to load data');
          await expectLogged(errors, BRIDGE_ERROR);
          // sendToHost falls back to window.parent.postMessage: the parent got the report.
          const [report] = await expectSent(page, PLUGIN_ERROR);
          expect(report.payload).toMatchObject({
            category: 'Rendering',
            message: `${cfg.name} data is missing or invalid`,
          });
          // Unlike the top-level case above, the fallback exists, so nothing
          // is logged about a missing channel. The parent can still push data in.
          expect(errors.some((e) => e.includes('No host communication channel available'))).toBe(
            false
          );
          await pushAdapterUpdate(page, valid);
          await expect(rendered(frame)).toBeVisible();
        }
      );
    }

    test('top level: messages from its own window are taken', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      await openMockPlugin(page, cfg.id, valid);
      await expect(rendered(page)).toBeVisible();
      expect(await sentOfType(page, REQUEST_PLUGIN_DATA)).toHaveLength(1);
      // VS Code posts into the webview's own window; there is no parent.
      await pushMockUpdate(page, cfg.relabel(valid, 'E2E From Self'));
      await expect(label(page, 'E2E From Self').first()).toBeVisible();
    });

    test('render correlation: only the current renderId is taken', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      await openMockPlugin(page, cfg.id, valid, { expectedRenderId: 'render-2' });
      await expect(rendered(page)).toBeVisible();
      const stale = cfg.relabel(valid, 'E2E Stale Render');
      await pushMockUpdate(page, stale, { renderId: 'render-1' });
      await pushMockUpdate(page, stale);
      await settle(page);
      await expect(label(page, 'E2E Stale Render')).toHaveCount(0);
      await pushMockUpdate(page, cfg.relabel(valid, 'E2E Current Render'), {
        renderId: 'render-2',
      });
      await expect(label(page, 'E2E Current Render').first()).toBeVisible();
    });

    test('render correlation: outbound messages carry the render id', { tag }, async ({ page }) => {
      await openMockPlugin(page, cfg.id, await cfg.valid(), { expectedRenderId: 'render-2' });
      await expect(rendered(page)).toBeVisible();
      const sent = await expectSent(page, REQUEST_PLUGIN_DATA);
      expect(sent.map((m) => (m as { renderId?: string }).renderId)).toEqual(['render-2']);
      const outbox = await readOutbox(page);
      expect(outbox.filter((m) => (m as { renderId?: string }).renderId !== 'render-2')).toEqual(
        []
      );
    });

    test('no render correlation: outbound messages are not stamped', { tag }, async ({ page }) => {
      await openMockPlugin(page, cfg.id, await cfg.valid());
      await expect(rendered(page)).toBeVisible();
      const outbox = await readOutbox(page);
      expect(outbox.length).toBeGreaterThan(0);
      expect(outbox.filter((m) => 'renderId' in m)).toEqual([]);
    });

    test('silent host: times out, then a pushed update recovers', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      // Fake timers so the 5 s getPluginData timeout can be skipped, not waited.
      await page.clock.install();
      const errors = await openMockPlugin(page, cfg.id, valid, { mode: 'silent' });
      await expectSent(page, REQUEST_PLUGIN_DATA);
      await settle(page);
      await expect(page.locator(cfg.success)).toHaveCount(0);
      await expect(errorBlock(page)).toHaveCount(0);
      await page.clock.fastForward(5_000);
      await expectErrorBlock(page, cfg.rootClass, 'Error: Failed to load data', {
        message: `Could not receive ${cfg.name} data from the extension host.`,
        filePath: null,
      });
      await expectLogged(errors, 'Timeout waiting for plugin data');
      const [report] = await expectSent(page, PLUGIN_ERROR);
      expect(report.payload).toMatchObject({
        context: { reason: 'Failed to receive plugin data from host' },
      });
      // A reply after the timeout finds no listener: still the error.
      await postToMock(page, { type: PLUGIN_DATA_RESPONSE, payload: valid });
      await settle(page);
      await expect(page.locator(cfg.success)).toHaveCount(0);
      // The update subscription stays up after a failed load, so the host can still deliver.
      await pushMockUpdate(page, valid);
      await expect(rendered(page)).toBeVisible();
      await expect(errorBlock(page)).toHaveCount(0);
    });

    test('wrong renderId: a reply for another render is ignored', { tag }, async ({ page }) => {
      await page.clock.install();
      await openMockPlugin(page, cfg.id, await cfg.valid(), {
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
