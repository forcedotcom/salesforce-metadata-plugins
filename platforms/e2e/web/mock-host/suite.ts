/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — web-adapter seam only.
 *
 * The shared suites run on the VS Code seam. These prove the same bundle works
 * framed: a smoke pass (boot, render, live update, `SUBMIT_EDIT`) through the
 * parent relay, plus what only an iframe does — trust only `window.parent`,
 * fall back to it with no bridge, and take the web scrollbar override.
 * Called from the shared suites, so each plugin runs these under its own spec.
 */
import { test, expect } from '@playwright/test';
import { PLUGIN_ERROR, REQUEST_PLUGIN_DATA, SUBMIT_EDIT } from '../../shared/host-contract.js';
import type { EditRequest } from '@salesforce/metadata-core-sdk';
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
import { openFramedPlugin, pushFramedUpdate } from './host.js';

export function webBootstrapSuite(cfg: PluginCase): void {
  const tag = ['@bootstrap', '@web'];
  const { rendered, errorBlock, label } = views(cfg);

  test.describe(`${cfg.id} web seam`, () => {
    test('in an iframe: boots, renders, takes a live update', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const { frame, errors } = await openFramedPlugin(page, cfg.id, valid);
      await expect(rendered(frame)).toBeVisible();
      // The request went to the parent, through the bridge.
      expect(await sentOfType(page, REQUEST_PLUGIN_DATA)).toHaveLength(1);
      await pushFramedUpdate(page, cfg.relabel(valid, 'E2E Framed Update'));
      await expect(label(frame, 'E2E Framed Update').first()).toBeVisible();
      await settle(frame);
      await settle(page);
      expect(await sentOfType(page, PLUGIN_ERROR)).toEqual([]);
      await expect(errorBlock(frame)).toHaveCount(0);
      expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
    });

    test('in an iframe: only the parent window is trusted', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const { frame } = await openFramedPlugin(page, cfg.id, valid);
      await expect(rendered(frame)).toBeVisible();
      await pushFramedUpdate(page, cfg.relabel(valid, 'E2E From Sibling'), 'sibling');
      await pushFramedUpdate(page, cfg.relabel(valid, 'E2E From Self'), 'self');
      await settle(frame);
      await expect(label(frame, 'E2E From')).toHaveCount(0);
      await pushFramedUpdate(page, cfg.relabel(valid, 'E2E From Parent'), 'parent');
      await expect(label(frame, 'E2E From Parent').first()).toBeVisible();
    });

    test(
      'in an iframe with no bridge: reports still reach the parent',
      { tag },
      async ({ page }) => {
        const valid = await cfg.valid();
        const { frame, errors } = await openFramedPlugin(page, cfg.id, valid, { bridge: false });
        await expectErrorBlock(frame, cfg.rootClass, 'Error: Failed to load data');
        await expectLogged(errors, BRIDGE_ERROR);
        // sendToHost falls back to window.parent.postMessage — the parent got the report.
        const [report] = await expectSent(page, PLUGIN_ERROR);
        expect(report.payload).toMatchObject({
          category: 'Rendering',
          message: `${cfg.name} data is missing or invalid`,
        });
        // And the parent can still push data in.
        await pushFramedUpdate(page, valid);
        await expect(rendered(frame)).toBeVisible();
      }
    );

    test(
      'web platform stylesheet: tokens plus the scrollbar override',
      { tag },
      async ({ page }) => {
        const { frame } = await openFramedPlugin(page, cfg.id, await cfg.valid());
        await expect(rendered(frame)).toBeVisible();
        await expect(frame.locator('link[data-platform-styles]')).toHaveAttribute(
          'href',
          /@dist\/design-system\/platform\.css$/
        );
        const styles = await frame.evaluate(() => ({
          token: getComputedStyle(document.documentElement)
            .getPropertyValue('--mv-spacing-md')
            .trim(),
          scrollbar: getComputedStyle(document.body).scrollbarWidth,
        }));
        // The VS Code tokens still resolve; the web-only override sits on top.
        expect(styles.token).not.toBe('');
        expect(styles.scrollbar).toBe('thin');
      }
    );
  });
}

export function webVibeEditSuite(cfg: PluginCase): void {
  const tag = ['@vibe-edit', '@web'];
  const { rendered } = views(cfg);

  test.describe(`${cfg.id} web seam vibe-edit`, () => {
    test('in an iframe: select and Send reaches the parent', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const { frame } = await openFramedPlugin(page, cfg.id, valid);
      await expect(rendered(frame)).toBeVisible();
      await enterSelectMode(frame);
      const [target] = await pickSelectTargets(frame, 1);
      await clickTarget(frame, target);
      const ve = vibeEdit(frame);
      await expect(ve.panel).toBeVisible();
      await ve.input.fill('Rename this element');
      await ve.submit.click();
      const [edit] = await expectSent(page, SUBMIT_EDIT);
      const node = nodeOf(valid, target.id);
      expect((edit.payload as EditRequest).prompt).toBe('Rename this element');
      expect((edit.payload as EditRequest).attachments).toEqual([
        expect.objectContaining({ elementType: node.type, apiName: node.apiName }),
      ]);
      await expect(ve.panel).toHaveCount(0);
    });
  });
}
