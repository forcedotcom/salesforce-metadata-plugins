/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — shared per-plugin suites.
 *
 * Every plugin boots through the same bootstrap (`createPluginApp`) and, when
 * it has selectable nodes, the same core-sdk vibe-edit hook. These suites run
 * those shared paths once per plugin, called from the plugin's own spec, so a
 * plugin that breaks the contract fails under its own name:
 *
 *  - bootstrapSuite (`@bootstrap`) — first load: clean boot, missing data or
 *    context, wrong source kind, legacy context, silent host, render crash,
 *    runtime error reports, platform styles.
 *  - liveUpdateSuite (`@update`) — `PLUGIN_DATA_UPDATE`: in-place re-render vs
 *    remount, invalid / empty updates and recovery, pre-reply buffering, noise.
 *  - vibeEditSuite (`@vibe-edit`) — select toggle and host gate, click and
 *    marquee selection, the edit panel, and the `SUBMIT_EDIT` hand-off.
 *
 * They run on the real web adapter (the plugin in an iframe of `helpers/parent.html`),
 * through `openPlugin` in `./support`. flowintent, which the adapter does not
 * serve, runs on the mock host instead. What the adapter cannot produce (no bridge,
 * silent host, `renderId`, top-level self message) lives in
 * `platforms/e2e/vscode/mock-host/suite.ts`; the suites above call it too, so each
 * plugin gets those cases under its own spec.
 */
import { test, expect, type Frame, type Page } from '@playwright/test';
import type { EditRequest } from '@salesforce/metadata-core-sdk';
import {
  PLUGIN_DATA_RESPONSE,
  PLUGIN_DATA_UPDATE,
  PLUGIN_ERROR,
  REQUEST_PLUGIN_DATA,
  SUBMIT_EDIT,
  type MockResponse,
} from '../../shared/host-contract.js';
import { postToAdapter, readAdapterRejected } from '../helpers/host.js';
import { mockSeamSuite } from '../../vscode/mock-host/suite.js';
import {
  asOtherFile,
  BRIDGE_ERROR,
  clickTarget,
  CRASH_TEXT,
  emptyOverlayPoint,
  enterSelectMode,
  expectErrorBlock,
  expectLogged,
  expectSent,
  expectVibeEditToggle,
  liveBox,
  markMountedTree,
  marqueeAround,
  mountedMarker,
  nodeOf,
  openPlugin,
  pickSelectTargets,
  postToPage,
  pushDataUpdate,
  selectedIds,
  sentOfType,
  settle,
  usesAdapter,
  vibeEdit,
  views,
} from './support.js';

/** What a plugin spec hands the shared suites. */
export interface PluginCase {
  /** Plugin id: `src/plugins/<id>`, served from `dist/plugins/<id>/ui`. */
  id: string;
  /** The bootstrap's `pluginName` — it is in every error message. */
  name: string;
  /** The bootstrap's `rootClass` — wraps the error block only. */
  rootClass: string;
  /** The bootstrap's `expectedSourceKind`. */
  kind: 'file' | 'payload';
  /** The plugin's own rendered output (absent on every error path). */
  success: string;
  /** A response that renders cleanly. */
  valid(): Promise<MockResponse>;
  /** Copy of `response` with one visible label set to `text`... */
  relabel(response: MockResponse, text: string): MockResponse;
  /** ...and the elements that label shows up in. */
  labelAt: string;
  /** Data that fails `validateData`, and the validator's message. Omit when there is no validator. */
  invalid?: { data(): Promise<unknown>; message: string };
  /** Copy of `response` that passes validation but throws while rendering. */
  crash?(response: MockResponse): MockResponse;
}

/** Vibe-edit specifics: the plugin's toggle labels and prompt placeholder. */
export interface VibeEditCase {
  idle: string;
  active: string;
  placeholder: string;
  /** The plugin redraws its canvas on each update, so the same-file selection test is not declared for it (see its spec for the TODO). */
  redrawsOnUpdate?: boolean;
}

/**
 * The file name the hook attaches (core-sdk `nodeToSpatialContext`): the node's
 * own file when it carries a path, else the response's file; none for a payload source.
 */
function fileNameOf(response: MockResponse, node: { filePath?: string }): string | undefined {
  const own = node.filePath?.split('/').pop();
  return own ?? (response.context.kind === 'file' ? response.context.fileName : undefined);
}

/**
 * `{ fileName }` for an attachment, or `{}` when there is none (payload source).
 * `objectContaining({ fileName: undefined })` needs the key present, and the
 * sent message has no such key.
 */
function fileNameField(response: MockResponse, node: { filePath?: string }): { fileName?: string } {
  const fileName = fileNameOf(response, node);
  return fileName === undefined ? {} : { fileName };
}

function filePathOf(response: MockResponse): string | null {
  return response.context.kind === 'file' ? response.context.filePath : null;
}

/**
 * The `validateData` guard: data that fails it shows "Invalid Data" with the
 * validator's message and sends a Rendering report. Needs `cfg.invalid`.
 */
export function guardSuite(cfg: PluginCase): void {
  const invalid = cfg.invalid;
  if (!invalid) {
    throw new Error(`${cfg.id}: guardSuite needs PluginCase.invalid`);
  }
  const tag = '@guard';
  test.describe(`${cfg.id} guard`, () => {
    test('data that fails validateData: "Invalid Data" and a report', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const { frame } = await openPlugin(page, cfg.id, {
        ...valid,
        data: await invalid.data(),
        fileId: `${cfg.id}:invalid`,
      });
      await expectErrorBlock(frame, cfg.rootClass, 'Error: Invalid Data', {
        message: invalid.message,
        filePath: filePathOf(valid),
      });
      await expect(frame.locator(cfg.success)).toHaveCount(0);
      const [report] = await expectSent(page, PLUGIN_ERROR);
      expect(report.payload).toMatchObject({
        category: 'Rendering',
        message: `${cfg.name} data structure is invalid`,
      });
    });
  });
}

/** Contexts of the wrong source kind for this plugin. */
function wrongSources(cfg: PluginCase): [string, Record<string, unknown>][] {
  const other: [string, Record<string, unknown>] =
    cfg.kind === 'file'
      ? ['payload', { kind: 'payload', pluginId: cfg.id }]
      : [
          'file',
          { kind: 'file', filePath: `/workspace/${cfg.id}.json`, fileName: `${cfg.id}.json` },
        ];
  return [other, ['bogus', { kind: 'bogus' }]];
}

// ---------------------------------------------------------------------------
// @bootstrap
// ---------------------------------------------------------------------------

export function bootstrapSuite(cfg: PluginCase): void {
  const tag = '@bootstrap';
  const { rendered, errorBlock, label } = views(cfg);

  test.describe(`${cfg.id} bootstrap`, () => {
    test('clean boot: one data request, nothing reported', { tag }, async ({ page }) => {
      const { frame, errors } = await openPlugin(page, cfg.id, await cfg.valid());
      await expect(rendered(frame)).toBeVisible();
      await settle(frame);
      expect(await sentOfType(page, REQUEST_PLUGIN_DATA)).toHaveLength(1);
      expect(await sentOfType(page, PLUGIN_ERROR)).toEqual([]);
      await expect(errorBlock(frame)).toHaveCount(0);
      expect(errors).toEqual([]);
    });

    test('response with no data: "No data provided"', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const { frame } = await openPlugin(page, cfg.id, { ...valid, data: null });
      await expectErrorBlock(frame, cfg.rootClass, 'Error: No data provided', {
        message: `${cfg.name} data is missing or invalid.`,
        filePath: filePathOf(valid),
      });
      await expect(frame.locator(cfg.success)).toHaveCount(0);
      const [report] = await expectSent(page, PLUGIN_ERROR);
      expect(report.payload).toMatchObject({
        category: 'Rendering',
        message: `${cfg.name} data is missing or invalid`,
        context: { sourceKind: cfg.kind, reason: 'No data provided in response' },
      });
    });

    test(
      'response with no context: "No data provided", no file line',
      { tag },
      async ({ page }) => {
        const valid = await cfg.valid();
        const { frame } = await openPlugin(page, cfg.id, {
          data: valid.data,
          fileId: valid.fileId,
        });
        await expectErrorBlock(frame, cfg.rootClass, 'Error: No data provided', {
          message: `${cfg.name} data is missing or invalid.`,
          filePath: null,
        });
        await expect(frame.locator(cfg.success)).toHaveCount(0);
        const [report] = await expectSent(page, PLUGIN_ERROR);
        expect(report.payload).toMatchObject({
          category: 'Rendering',
          context: { reason: 'No data provided in response' },
        });
      }
    );

    test('null response: "Failed to load data"', { tag }, async ({ page }) => {
      const { frame } = await openPlugin(page, cfg.id, null);
      await expectErrorBlock(frame, cfg.rootClass, 'Error: Failed to load data', {
        message: `Could not receive ${cfg.name} data from the extension host.`,
        filePath: null,
      });
      const [report] = await expectSent(page, PLUGIN_ERROR);
      expect(report.payload).toMatchObject({
        category: 'Rendering',
        message: `${cfg.name} data is missing or invalid`,
        context: { reason: 'Failed to receive plugin data from host' },
      });
    });

    for (const [kind, context] of wrongSources(cfg)) {
      test(`"${kind}" source: rejected, later updates ignored`, { tag }, async ({ page }) => {
        const valid = await cfg.valid();
        const { frame, errors } = await openPlugin(page, cfg.id, { ...valid, context });
        await expectErrorBlock(frame, cfg.rootClass, 'Error: Unsupported visualization source', {
          message: `${cfg.name} cannot render data from this source.`,
          filePath: null,
        });
        const [report] = await expectSent(page, PLUGIN_ERROR);
        expect(report.payload).toMatchObject({
          category: 'Rendering',
          message: `${cfg.name} received an incompatible visualization source`,
          context: { expectedSourceKind: cfg.kind, actualSourceKind: kind },
        });
        await expectLogged(errors, `Expected ${cfg.kind} context but received ${kind}`);
        // The bootstrap unsubscribes on a source mismatch: even a valid update stays dropped.
        await pushDataUpdate(page, valid);
        await settle(frame);
        await expect(frame.locator(cfg.success)).toHaveCount(0);
        await expect(errorBlock(frame).locator('h2')).toHaveText(
          'Error: Unsupported visualization source'
        );
      });
    }

    if (cfg.kind === 'file') {
      test('legacy context with no kind: read as a file', { tag }, async ({ page }) => {
        const valid = await cfg.valid();
        const { filePath, fileName } = valid.context as { filePath: string; fileName: string };
        const { frame } = await openPlugin(page, cfg.id, {
          ...valid,
          context: { filePath, fileName },
        });
        await expect(rendered(frame)).toBeVisible();
        await expect(errorBlock(frame)).toHaveCount(0);
        await settle(frame);
        expect(await sentOfType(page, PLUGIN_ERROR)).toEqual([]);
      });
    } else {
      test('legacy file context with no kind: a source mismatch', { tag }, async ({ page }) => {
        const valid = await cfg.valid();
        const { frame } = await openPlugin(page, cfg.id, {
          ...valid,
          context: { filePath: '/workspace/legacy.json', fileName: 'legacy.json' },
        });
        await expectErrorBlock(frame, cfg.rootClass, 'Error: Unsupported visualization source', {
          filePath: null,
        });
        const [report] = await expectSent(page, PLUGIN_ERROR);
        expect(report.payload).toMatchObject({
          context: { expectedSourceKind: cfg.kind, actualSourceKind: 'file' },
        });
      });
    }

    if (cfg.crash) {
      const crash = cfg.crash;
      test('render crash: caught, shown, reported', { tag }, async ({ page }) => {
        const { frame } = await openPlugin(page, cfg.id, crash(await cfg.valid()));
        await expect(frame.getByText(CRASH_TEXT)).toBeVisible();
        await expect(frame.locator(cfg.success)).toHaveCount(0);
        await expect
          .poll(async () => (await sentOfType(page, PLUGIN_ERROR)).map((m) => m.payload))
          .toContainEqual(
            expect.objectContaining({
              category: 'Rendering',
              context: expect.objectContaining({ errorName: expect.any(String) }),
            })
          );
      });

      if (cfg.kind === 'file') {
        test('render crash: opening another file recovers', { tag }, async ({ page }) => {
          const valid = await cfg.valid();
          const { frame } = await openPlugin(page, cfg.id, crash(valid));
          await expect(frame.getByText(CRASH_TEXT)).toBeVisible();
          await pushDataUpdate(page, asOtherFile(valid));
          await expect(rendered(frame)).toBeVisible();
          await expect(frame.getByText(CRASH_TEXT)).toHaveCount(0);
        });
      }
    }

    test('platform stylesheet: applied', { tag }, async ({ page }) => {
      const { frame } = await openPlugin(page, cfg.id, await cfg.valid());
      await expect(rendered(frame)).toBeVisible();
      if (usesAdapter(cfg.id)) {
        // The adapter inlines the theme: tokens from the VS Code design system,
        // then its web-only scrollbar override on top. Assert what the styles do,
        // not how the adapter marks its <style> tag (that is adapter-internal).
        await expect(frame.locator('link[data-platform-styles]')).toHaveCount(0);
        const styles = await frame.evaluate(() => ({
          token: getComputedStyle(document.documentElement)
            .getPropertyValue('--mv-spacing-md')
            .trim(),
          scrollbar: getComputedStyle(document.body).scrollbarWidth,
        }));
        expect(styles.token).not.toBe('');
        expect(styles.scrollbar).toBe('thin');
      } else {
        // The mock host serves its theme at the linked URL; the tokens must resolve from it.
        await expect(frame.locator('link[data-platform-styles]')).toHaveAttribute(
          'href',
          /@dist\/design-system\/platform\.css$/
        );
        const token = await frame.evaluate(() =>
          getComputedStyle(document.documentElement).getPropertyValue('--mv-spacing-md').trim()
        );
        expect(token).not.toBe('');
      }
    });

    if (usesAdapter(cfg.id)) {
      test('only the parent window is trusted', { tag }, async ({ page }) => {
        const valid = await cfg.valid();
        const { frame } = await openPlugin(page, cfg.id, valid);
        await expect(rendered(frame)).toBeVisible();
        const update = (text: string) => [
          { type: PLUGIN_DATA_UPDATE, payload: cfg.relabel(valid, text) },
        ];
        await postToAdapter(page, update('E2E From Sibling'), 'sibling');
        await postToAdapter(page, update('E2E From Self'), 'self');
        await settle(frame);
        await expect(label(frame, 'E2E From')).toHaveCount(0);
        await postToAdapter(page, update('E2E From Parent'), 'parent');
        await expect(label(frame, 'E2E From Parent').first()).toBeVisible();
      });
    }

    test('failed first load: a later valid update recovers', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const { frame } = await openPlugin(page, cfg.id, { ...valid, data: null });
      await expectErrorBlock(frame, cfg.rootClass, 'Error: No data provided');
      await pushDataUpdate(page, valid);
      await expect(rendered(frame)).toBeVisible();
      await expect(errorBlock(frame)).toHaveCount(0);
    });

    test('uncaught errors and rejections are reported as Runtime', { tag }, async ({ page }) => {
      const { frame } = await openPlugin(page, cfg.id, await cfg.valid());
      await expect(rendered(frame)).toBeVisible();
      await frame.evaluate(() => {
        setTimeout(() => {
          throw new Error('e2e uncaught');
        });
        void Promise.reject(new Error('e2e rejected'));
        void Promise.reject({ code: 'E2E' });
      });
      await expect
        .poll(async () => (await sentOfType(page, PLUGIN_ERROR)).map((m) => m.payload))
        .toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              category: 'Runtime',
              message: expect.stringContaining('e2e uncaught'),
            }),
            expect.objectContaining({ category: 'Runtime', message: 'e2e rejected' }),
            expect.objectContaining({ category: 'Runtime', message: '{"code":"E2E"}' }),
          ])
        );
      // Reporting is all it does: the rendered view is untouched.
      await expect(rendered(frame)).toBeVisible();
    });
  });

  mockSeamSuite(cfg);
}

// ---------------------------------------------------------------------------
// @update
// ---------------------------------------------------------------------------

export function liveUpdateSuite(cfg: PluginCase): void {
  const tag = '@update';
  const { rendered, errorBlock, label } = views(cfg);

  test.describe(`${cfg.id} live update`, () => {
    test('same source: re-renders in place', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const { frame } = await openPlugin(page, cfg.id, valid);
      await expect(rendered(frame)).toBeVisible();
      await markMountedTree(frame);
      // A new fileId alone is a new generation, not a new source.
      await pushDataUpdate(page, {
        ...cfg.relabel(valid, 'E2E Updated'),
        fileId: `${valid.fileId}:v2`,
      });
      await expect(label(frame, 'E2E Updated').first()).toBeVisible();
      await expect(mountedMarker(frame)).toHaveCount(1);
      expect(await sentOfType(page, REQUEST_PLUGIN_DATA)).toHaveLength(1);
      expect(await sentOfType(page, PLUGIN_ERROR)).toEqual([]);
    });

    if (cfg.kind === 'file') {
      test('another file: remounts', { tag }, async ({ page }) => {
        const valid = await cfg.valid();
        const { frame } = await openPlugin(page, cfg.id, valid);
        await expect(rendered(frame)).toBeVisible();
        await markMountedTree(frame);
        await pushDataUpdate(page, asOtherFile(cfg.relabel(valid, 'E2E Other File')));
        await expect(label(frame, 'E2E Other File').first()).toBeVisible();
        await expect(mountedMarker(frame)).toHaveCount(0);
      });
    }

    if (cfg.invalid) {
      const invalid = cfg.invalid;
      test('invalid update: "Invalid Updated Data", then recovers', { tag }, async ({ page }) => {
        const valid = await cfg.valid();
        const { frame } = await openPlugin(page, cfg.id, valid);
        await expect(rendered(frame)).toBeVisible();
        await pushDataUpdate(page, { ...valid, data: await invalid.data() });
        await expectErrorBlock(frame, cfg.rootClass, 'Error: Invalid Updated Data', {
          message: invalid.message,
          filePath: filePathOf(valid),
        });
        await expect(frame.locator(cfg.success)).toHaveCount(0);
        const [report] = await expectSent(page, PLUGIN_ERROR);
        expect(report.payload).toMatchObject({
          category: 'Rendering',
          message: `${cfg.name} data structure is invalid`,
          context: { sourceKind: cfg.kind, reason: invalid.message },
        });
        await pushDataUpdate(page, cfg.relabel(valid, 'E2E Recovered'));
        await expect(label(frame, 'E2E Recovered').first()).toBeVisible();
        await expect(errorBlock(frame)).toHaveCount(0);
      });
    }

    if (cfg.crash) {
      const crash = cfg.crash;
      test('crashing update: caught, shown, reported', { tag }, async ({ page }) => {
        const valid = await cfg.valid();
        const { frame } = await openPlugin(page, cfg.id, valid);
        await expect(rendered(frame)).toBeVisible();
        await pushDataUpdate(page, crash(valid));
        await expect(frame.getByText(CRASH_TEXT)).toBeVisible();
        await expect(frame.locator(cfg.success)).toHaveCount(0);
        await expect
          .poll(async () => (await sentOfType(page, PLUGIN_ERROR)).map((m) => m.payload))
          .toContainEqual(
            expect.objectContaining({
              category: 'Rendering',
              context: expect.objectContaining({ errorName: expect.any(String) }),
            })
          );
      });
    }

    test('wrong-source update: rejected, later updates ignored', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const { frame } = await openPlugin(page, cfg.id, valid);
      await expect(rendered(frame)).toBeVisible();
      const [[kind, context]] = wrongSources(cfg);
      await pushDataUpdate(page, { ...valid, context } as unknown as MockResponse);
      await expectErrorBlock(frame, cfg.rootClass, 'Error: Unsupported visualization source', {
        filePath: null,
      });
      const [report] = await expectSent(page, PLUGIN_ERROR);
      expect(report.payload).toMatchObject({
        context: { expectedSourceKind: cfg.kind, actualSourceKind: kind },
      });
      await pushDataUpdate(page, valid);
      await settle(frame);
      await expect(frame.locator(cfg.success)).toHaveCount(0);
    });

    test('empty update: "No updated data provided", then recovers', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const { frame } = await openPlugin(page, cfg.id, valid);
      await expect(rendered(frame)).toBeVisible();
      await pushDataUpdate(page, { ...valid, data: null });
      await expectErrorBlock(frame, cfg.rootClass, 'Error: No updated data provided', {
        message: `${cfg.name} data is missing or invalid.`,
        filePath: filePathOf(valid),
      });
      // A null envelope has no context at all, so no file line either.
      await pushDataUpdate(page, null);
      await expectErrorBlock(frame, cfg.rootClass, 'Error: No updated data provided', {
        filePath: null,
      });
      await expectSent(page, PLUGIN_ERROR, 2);
      await pushDataUpdate(page, valid);
      await expect(rendered(frame)).toBeVisible();
      await expect(errorBlock(frame)).toHaveCount(0);
    });

    test('updates sent before the reply: replayed, latest wins', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const { frame } = await openPlugin(page, cfg.id, valid, {
        preReplyUpdates: [
          cfg.relabel(valid, 'E2E Buffered One'),
          cfg.relabel(valid, 'E2E Buffered Two'),
        ],
      });
      await expect(label(frame, 'E2E Buffered Two').first()).toBeVisible();
      await expect(label(frame, 'E2E Buffered One')).toHaveCount(0);
    });

    test('a burst of updates: settles on the last one', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const { frame } = await openPlugin(page, cfg.id, valid);
      await expect(rendered(frame)).toBeVisible();
      const burst = ['E2E Burst 1', 'E2E Burst 2', 'E2E Burst 3'].map((text, i) => ({
        type: PLUGIN_DATA_UPDATE,
        payload: { ...cfg.relabel(valid, text), fileId: `${valid.fileId}:burst${i}` },
      }));
      // One evaluate, so all three are queued before any is handled.
      await postToPage(page, ...burst);
      await expect(label(frame, 'E2E Burst 3').first()).toBeVisible();
      await expect(label(frame, 'E2E Burst 1')).toHaveCount(0);
      await expect(label(frame, 'E2E Burst 2')).toHaveCount(0);
    });

    test('late responses and unrelated messages: ignored', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const { frame } = await openPlugin(page, cfg.id, valid);
      await expect(rendered(frame)).toBeVisible();
      const noise = cfg.relabel(valid, 'E2E Noise');
      for (const message of [
        { type: PLUGIN_DATA_RESPONSE, payload: noise }, // the initial request is already answered
        { type: 'PLUGIN_DATA_REFRESH', payload: noise }, // not a type the bundle knows
        { payload: noise }, // no type at all
        PLUGIN_DATA_UPDATE, // a bare string
        42,
      ]) {
        await postToPage(page, message);
      }
      await settle(frame);
      await expect(label(frame, 'E2E Noise')).toHaveCount(0);
      await expect(errorBlock(frame)).toHaveCount(0);
      expect(await sentOfType(page, PLUGIN_ERROR)).toEqual([]);
    });
  });
}

// ---------------------------------------------------------------------------
// @vibe-edit
// ---------------------------------------------------------------------------

export function vibeEditSuite(cfg: PluginCase, vibe: VibeEditCase): void {
  const tag = '@vibe-edit';
  const { rendered, label } = views(cfg);

  /** Open the plugin and enter select mode. */
  async function openSelecting(
    page: Page,
    options: Parameters<typeof openPlugin>[3] = {}
  ): Promise<{ valid: MockResponse; frame: Frame; errors: string[] }> {
    const valid = await cfg.valid();
    const { frame, errors } = await openPlugin(page, cfg.id, valid, options);
    await expect(rendered(frame)).toBeVisible();
    await enterSelectMode(frame);
    return { valid, frame, errors };
  }

  test.describe(`${cfg.id} vibe-edit`, () => {
    test('select toggle: present, labelled, toggles on and off', { tag }, async ({ page }) => {
      const payload = await cfg.valid();
      // Guard the premise: the real parse produced selectable nodes.
      expect((payload.selectableNodes ?? []).length).toBeGreaterThan(0);
      const { frame, errors } = await openPlugin(page, cfg.id, payload);
      await expectVibeEditToggle(frame);
      const { toggle, overlay } = vibeEdit(frame);
      await expect(toggle).toHaveText(vibe.idle);
      await expect(overlay).toHaveCount(0);
      await toggle.click();
      await expect(toggle).toHaveText(vibe.active);
      await expect(overlay).toBeVisible();
      expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
    });

    test('no selectable nodes from the host: no toggle', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const { frame } = await openPlugin(page, cfg.id, { ...valid, selectableNodes: undefined });
      await expect(rendered(frame)).toBeVisible();
      await expect(vibeEdit(frame).toggle).toHaveCount(0);
    });

    test('empty selectable nodes from the host: no toggle', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const { frame } = await openPlugin(page, cfg.id, { ...valid, selectableNodes: [] });
      await expect(rendered(frame)).toBeVisible();
      await expect(vibeEdit(frame).toggle).toHaveCount(0);
    });

    test('host gate: the toggle follows live updates', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const { frame } = await openPlugin(page, cfg.id, { ...valid, selectableNodes: [] });
      await expect(rendered(frame)).toBeVisible();
      const { toggle } = vibeEdit(frame);
      await expect(toggle).toHaveCount(0);
      await pushDataUpdate(page, valid);
      await expect(toggle).toBeVisible();
      await pushDataUpdate(page, { ...valid, selectableNodes: [] });
      await expect(toggle).toHaveCount(0);
    });

    test('host gate off mid-selection: selection UI goes away', { tag }, async ({ page }) => {
      const { valid, frame } = await openSelecting(page);
      const [target] = await pickSelectTargets(frame, 1);
      await clickTarget(frame, target);
      const ve = vibeEdit(frame);
      await expect(ve.panel).toBeVisible();
      await pushDataUpdate(page, { ...valid, selectableNodes: [] });
      await expect(ve.toggle).toHaveCount(0);
      await expect(ve.overlay).toHaveCount(0);
      await expect(ve.panel).toHaveCount(0);
      await expect(frame.locator('[data-mv-selectable]')).toHaveCount(0);
      await expect(ve.selected).toHaveCount(0);
    });

    test('every stamped data-mv-id is a selectable node', { tag }, async ({ page }) => {
      const { valid, frame } = await openSelecting(page);
      const selectable = new Set((valid.selectableNodes as { id: string }[]).map((n) => n.id));
      const stamped = await frame
        .locator('[data-mv-id]')
        .evaluateAll((els) => els.map((el) => el.getAttribute('data-mv-id') ?? ''));
      expect(stamped.length).toBeGreaterThan(0);
      expect(stamped.filter((id) => !selectable.has(id))).toEqual([]);
    });

    test('click: selects one element and opens the panel', { tag }, async ({ page }) => {
      const { valid, frame } = await openSelecting(page);
      const [target] = await pickSelectTargets(frame, 1);
      const ve = vibeEdit(frame);
      await expect(ve.panel).toHaveCount(0);
      await clickTarget(frame, target);
      await expect(ve.panel).toBeVisible();
      await expect(ve.title).toHaveText('Edit Element (1 Selected)');
      await expect(ve.chips).toHaveText([nodeOf(valid, target.id).apiName]);
      await expect.poll(() => selectedIds(frame)).toEqual([target.id]);
      await expect(ve.input).toBeFocused();
      await expect(ve.input).toHaveAttribute('placeholder', vibe.placeholder);
      await expect(ve.hint).toHaveText('⌘/Ctrl + Enter to send');
    });

    test('blank prompt: Send stays disabled, nothing is sent', { tag }, async ({ page }) => {
      const { frame } = await openSelecting(page);
      const [target] = await pickSelectTargets(frame, 1);
      await clickTarget(frame, target);
      const ve = vibeEdit(frame);
      await expect(ve.submit).toBeDisabled();
      await ve.input.fill('   \n  ');
      await expect(ve.submit).toBeDisabled();
      await ve.input.press('ControlOrMeta+Enter');
      await settle(frame);
      expect(await sentOfType(page, SUBMIT_EDIT)).toEqual([]);
      await expect(ve.panel).toBeVisible();
    });

    test('Send: SUBMIT_EDIT with the trimmed prompt, then resets', { tag }, async ({ page }) => {
      const { valid, frame } = await openSelecting(page);
      const [target] = await pickSelectTargets(frame, 1);
      await clickTarget(frame, target);
      const ve = vibeEdit(frame);
      await ve.input.fill('  Rename this element  ');
      await expect(ve.submit).toBeEnabled();
      await ve.submit.click();
      const [edit] = await expectSent(page, SUBMIT_EDIT);
      const node = nodeOf(valid, target.id);
      expect(edit.payload).toEqual({
        prompt: 'Rename this element',
        attachments: [
          expect.objectContaining({
            elementType: node.type,
            apiName: node.apiName,
            ...fileNameField(valid, node),
          }),
        ],
      });
      // A successful hand-off clears the selection and leaves select mode.
      await expect(ve.panel).toHaveCount(0);
      await expect(ve.active).toHaveCount(0);
      await expect(ve.overlay).toHaveCount(0);
      await expect(ve.selected).toHaveCount(0);
      await expect(ve.toggle).toHaveText(vibe.idle);
    });

    test('Enter adds a line; Cmd/Ctrl+Enter sends it all', { tag }, async ({ page }) => {
      const { frame } = await openSelecting(page);
      const [target] = await pickSelectTargets(frame, 1);
      await clickTarget(frame, target);
      const ve = vibeEdit(frame);
      await ve.input.pressSequentially('Line one');
      await ve.input.press('Enter');
      await ve.input.pressSequentially('Line two');
      await settle(frame);
      expect(await sentOfType(page, SUBMIT_EDIT)).toEqual([]);
      await expect(ve.input).toHaveValue('Line one\nLine two');
      await ve.input.press('ControlOrMeta+Enter');
      const [edit] = await expectSent(page, SUBMIT_EDIT);
      expect((edit.payload as EditRequest).prompt).toBe('Line one\nLine two');
    });

    test('multi-select by clicks; Cmd/Ctrl+Enter sends all', { tag }, async ({ page }) => {
      const { valid, frame } = await openSelecting(page);
      const targets = await pickSelectTargets(frame, 2);
      for (const target of targets) {
        await clickTarget(frame, target);
      }
      const ve = vibeEdit(frame);
      await expect(ve.title).toHaveText('Edit Element (2 Selected)');
      await expect.poll(() => selectedIds(frame)).toEqual(targets.map((t) => t.id).sort());
      await ve.input.fill('Change both');
      await ve.input.press('ControlOrMeta+Enter');
      const [edit] = await expectSent(page, SUBMIT_EDIT);
      const request = edit.payload as EditRequest;
      expect(request.prompt).toBe('Change both');
      const byName = (a: { apiName: string }, b: { apiName: string }) =>
        a.apiName.localeCompare(b.apiName);
      expect(
        request.attachments
          .map((a) => ({ elementType: a.elementType, apiName: a.apiName, fileName: a.fileName }))
          .sort(byName)
      ).toEqual(
        targets
          .map((t) => nodeOf(valid, t.id))
          .map((n) => ({
            elementType: n.type,
            apiName: n.apiName,
            fileName: fileNameOf(valid, n),
          }))
          .sort(byName)
      );
      await expect(ve.panel).toHaveCount(0);
    });

    test('deselect: re-click, chip ✕, Clear selection, empty click', { tag }, async ({ page }) => {
      const { valid, frame } = await openSelecting(page);
      const [a, b] = await pickSelectTargets(frame, 2);
      const ve = vibeEdit(frame);
      await clickTarget(frame, a);
      await clickTarget(frame, b);
      await expect(ve.title).toHaveText('Edit Element (2 Selected)');

      // Clicking a selected element again deselects it.
      await clickTarget(frame, a);
      await expect(ve.title).toHaveText('Edit Element (1 Selected)');
      await expect.poll(() => selectedIds(frame)).toEqual([b.id]);

      // The chip's ✕ drops it; with nothing left the panel closes.
      const bName = nodeOf(valid, b.id).apiName;
      await ve.panel.getByRole('button', { name: `Remove ${bName} from selection` }).click();
      await expect(ve.panel).toHaveCount(0);
      await expect(ve.selected).toHaveCount(0);

      // Clear selection empties it but stays in select mode.
      await clickTarget(frame, a);
      await clickTarget(frame, b);
      await expect(ve.title).toHaveText('Edit Element (2 Selected)');
      await ve.clear.click();
      await expect(ve.panel).toHaveCount(0);
      await expect(ve.active).toHaveCount(1);

      // A click on empty space clears too — unless a modifier is held.
      await clickTarget(frame, a);
      await expect(ve.title).toHaveText('Edit Element (1 Selected)');
      const empty = await emptyOverlayPoint(frame);
      await page.keyboard.down('Shift');
      await page.mouse.click(empty.x, empty.y);
      await page.keyboard.up('Shift');
      await settle(frame);
      await expect(ve.title).toHaveText('Edit Element (1 Selected)');
      await page.mouse.click(empty.x, empty.y);
      await expect(ve.panel).toHaveCount(0);
      await expect(ve.active).toHaveCount(1);
    });

    test('marquee: drag replaces, Shift-drag adds', { tag }, async ({ page }) => {
      const { frame } = await openSelecting(page);
      const [a, b] = await pickSelectTargets(frame, 2);
      await marqueeAround(frame, a);
      await expect.poll(() => selectedIds(frame)).toEqual([a.id]);
      await marqueeAround(frame, b);
      await expect.poll(() => selectedIds(frame)).toEqual([b.id]);
      await marqueeAround(frame, a, { additive: true });
      await expect.poll(() => selectedIds(frame)).toEqual([a.id, b.id].sort());
      await expect(vibeEdit(frame).title).toHaveText('Edit Element (2 Selected)');
    });

    test('hover: marks the element under the pointer', { tag }, async ({ page }) => {
      const { frame } = await openSelecting(page);
      const [target] = await pickSelectTargets(frame, 1);
      const hovered = frame.locator('[data-mv-hover]');
      const { x, y, width, height } = await liveBox(frame, target);
      await page.mouse.move(x + width / 2, y + height / 2);
      await expect(hovered).toHaveAttribute('data-mv-id', target.id);
      const empty = await emptyOverlayPoint(frame);
      await page.mouse.move(empty.x, empty.y);
      await expect(hovered).toHaveCount(0);
    });

    test('leaving select mode clears the selection', { tag }, async ({ page }) => {
      const { frame } = await openSelecting(page);
      const [target] = await pickSelectTargets(frame, 1);
      await clickTarget(frame, target);
      const ve = vibeEdit(frame);
      await expect(ve.panel).toBeVisible();
      await ve.toggle.click();
      await expect(ve.active).toHaveCount(0);
      await expect(ve.panel).toHaveCount(0);
      await expect(ve.overlay).toHaveCount(0);
      // Selectable tagging is a select-mode thing only.
      await expect(frame.locator('[data-mv-selectable]')).toHaveCount(0);
      await ve.toggle.click();
      await expect(ve.active).toHaveCount(1);
      await settle(frame);
      await expect(ve.panel).toHaveCount(0);
      await expect(ve.selected).toHaveCount(0);
    });

    // Not declared for a plugin that redraws on update, so it never shows as
    // runnable or skipped. The flow spec has the TODO.
    if (!vibe.redrawsOnUpdate) {
      test('same-file update: select mode and selection kept', { tag }, async ({ page }) => {
        const { valid, frame } = await openSelecting(page);
        const [target] = await pickSelectTargets(frame, 1);
        await clickTarget(frame, target);
        const ve = vibeEdit(frame);
        await expect(ve.title).toHaveText('Edit Element (1 Selected)');
        await pushDataUpdate(page, cfg.relabel(valid, 'E2E While Selecting'));
        await expect(label(frame, 'E2E While Selecting').first()).toBeVisible();
        await expect(ve.active).toHaveCount(1);
        await expect(ve.title).toHaveText('Edit Element (1 Selected)');
        // The hook re-applies marks in an effect after the commit; let it run.
        await settle(frame);
        expect(await selectedIds(frame)).toEqual([target.id]);
      });
    }

    if (cfg.kind === 'file') {
      test('another file: select mode resets', { tag }, async ({ page }) => {
        const { valid, frame } = await openSelecting(page);
        const [target] = await pickSelectTargets(frame, 1);
        await clickTarget(frame, target);
        const ve = vibeEdit(frame);
        await expect(ve.panel).toBeVisible();
        await pushDataUpdate(page, asOtherFile(valid));
        await expect(ve.toggle).toBeVisible();
        await expect(ve.active).toHaveCount(0);
        await expect(ve.panel).toHaveCount(0);
        await expect(ve.selected).toHaveCount(0);
      });
    }
  });

  if (usesAdapter(cfg.id)) {
    test.describe(`${cfg.id} vibe-edit host`, () => {
      test('host rejects the edit: selection and prompt kept', { tag }, async ({ page }) => {
        const { valid, frame, errors } = await openSelecting(page, {
          rejectTypes: [SUBMIT_EDIT],
        });
        const [target] = await pickSelectTargets(frame, 1);
        await clickTarget(frame, target);
        const ve = vibeEdit(frame);
        await ve.input.fill('Will not go through');
        await ve.submit.click();
        // The parent's channel threw on the bundle's send: the bundle did try to
        // send, and the host never received it. core-sdk's sendToHost tries the
        // bridge, then the window.parent fallback; both reach the parent, so it is
        // one or two tries, and nothing else is sent through the broken channel.
        await expectLogged(errors, 'No host communication channel available');
        const rejected = (await readAdapterRejected(page)).map((m) => m.type);
        expect(rejected.length).toBeGreaterThanOrEqual(1);
        expect(rejected.length).toBeLessThanOrEqual(2);
        expect(rejected.filter((type) => type !== SUBMIT_EDIT)).toEqual([]);
        expect(await sentOfType(page, SUBMIT_EDIT)).toEqual([]);
        await expect(ve.panel).toBeVisible();
        await expect(ve.chips).toHaveText([nodeOf(valid, target.id).apiName]);
        await expect(ve.input).toHaveValue('Will not go through');
        await expect(ve.hint).toHaveText('⌘/Ctrl + Enter to send');
        await expect(ve.active).toHaveCount(1);
      });
    });
  }
}
