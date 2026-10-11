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
 *    context, wrong source kind, legacy context, silent / absent host, render
 *    correlation, render crash, runtime error reports, iframe trust.
 *  - liveUpdateSuite (`@update`) — `PLUGIN_DATA_UPDATE`: in-place re-render vs
 *    remount, invalid / empty updates and recovery, pre-reply buffering, noise.
 *  - vibeEditSuite (`@vibe-edit`) — select toggle and host gate, click and
 *    marquee selection, the edit panel, and the `SUBMIT_EDIT` hand-off.
 */
import { test, expect, type FrameLocator, type Page } from '@playwright/test';
import {
  pushDataUpdate,
  pushFramedUpdate,
  postToPage,
  readOutbox,
  PLUGIN_DATA_RESPONSE,
  PLUGIN_DATA_UPDATE,
  PLUGIN_ERROR,
  PLUGIN_FRAME,
  REQUEST_PLUGIN_DATA,
  SUBMIT_EDIT,
  type MockResponse,
} from '../host/mock-host';
import {
  asOtherFile,
  BRIDGE_ERROR,
  clickTarget,
  CRASH_TEXT,
  emptyOverlayPoint,
  enterSelectMode,
  expectErrorBlock,
  expectSent,
  expectVibeEditToggle,
  liveBox,
  markMountedTree,
  marqueeAround,
  mountedMarker,
  openFramedPlugin,
  openPlugin,
  pickSelectTargets,
  selectedIds,
  sentOfType,
  settle,
  vibeEdit,
} from './support';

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
  /** The plugin redraws its canvas on each update, so the same-file selection test is left out. */
  redrawsOnUpdate?: boolean;
}

/** A node the host forwarded in `selectableNodes`. */
interface SelectableNode {
  id: string;
  type: string;
  apiName: string;
}

/** The `SUBMIT_EDIT` payload the hook sends. */
interface EditRequest {
  prompt: string;
  attachments: { elementType: string; apiName: string; fileName?: string }[];
}

function nodeOf(response: MockResponse, id: string): SelectableNode {
  const nodes = (response.selectableNodes ?? []) as SelectableNode[];
  const node = nodes.find((n) => n.id === id);
  if (!node) {
    throw new Error(`no selectable node with id "${id}"`);
  }
  return node;
}

function filePathOf(response: MockResponse): string | null {
  return response.context.kind === 'file' ? response.context.filePath : null;
}

/** Wait until the browser console has logged an error mentioning `text`. */
async function expectLogged(errors: string[], text: string): Promise<void> {
  await expect
    .poll(() => errors.join('\n'), { message: `console error mentioning "${text}"` })
    .toContain(text);
}

/** Locators shared by the suites, bound to one plugin. */
function views(cfg: PluginCase) {
  return {
    rendered: (scope: Page | FrameLocator) => scope.locator(cfg.success).first(),
    errorBlock: (scope: Page | FrameLocator) => scope.locator(`.${cfg.rootClass} .error-message`),
    label: (scope: Page | FrameLocator, text: string) =>
      scope.locator(cfg.labelAt, { hasText: text }),
  };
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
      const errors = await openPlugin(page, cfg.id, await cfg.valid());
      await expect(rendered(page)).toBeVisible();
      await settle(page);
      expect(await sentOfType(page, REQUEST_PLUGIN_DATA)).toHaveLength(1);
      expect(await sentOfType(page, PLUGIN_ERROR)).toEqual([]);
      await expect(errorBlock(page)).toHaveCount(0);
      expect(errors).toEqual([]);
    });

    test('response with no data: "No data provided"', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      await openPlugin(page, cfg.id, { ...valid, data: null });
      await expectErrorBlock(page, cfg.rootClass, 'Error: No data provided', {
        message: `${cfg.name} data is missing or invalid.`,
        filePath: filePathOf(valid),
      });
      await expect(page.locator(cfg.success)).toHaveCount(0);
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
        await openPlugin(page, cfg.id, { data: valid.data, fileId: valid.fileId });
        await expectErrorBlock(page, cfg.rootClass, 'Error: No data provided', {
          message: `${cfg.name} data is missing or invalid.`,
          filePath: null,
        });
        await expect(page.locator(cfg.success)).toHaveCount(0);
        const [report] = await expectSent(page, PLUGIN_ERROR);
        expect(report.payload).toMatchObject({
          category: 'Rendering',
          context: { reason: 'No data provided in response' },
        });
      }
    );

    test('null response: "Failed to load data"', { tag }, async ({ page }) => {
      await openPlugin(page, cfg.id, null);
      await expectErrorBlock(page, cfg.rootClass, 'Error: Failed to load data', {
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
        const errors = await openPlugin(page, cfg.id, { ...valid, context });
        await expectErrorBlock(page, cfg.rootClass, 'Error: Unsupported visualization source', {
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
        await settle(page);
        await expect(page.locator(cfg.success)).toHaveCount(0);
        await expect(errorBlock(page).locator('h2')).toHaveText(
          'Error: Unsupported visualization source'
        );
      });
    }

    if (cfg.kind === 'file') {
      test('legacy context with no kind: read as a file', { tag }, async ({ page }) => {
        const valid = await cfg.valid();
        const { filePath, fileName } = valid.context as { filePath: string; fileName: string };
        await openPlugin(page, cfg.id, { ...valid, context: { filePath, fileName } });
        await expect(rendered(page)).toBeVisible();
        await expect(errorBlock(page)).toHaveCount(0);
        await settle(page);
        expect(await sentOfType(page, PLUGIN_ERROR)).toEqual([]);
      });
    } else {
      test('legacy file context with no kind: a source mismatch', { tag }, async ({ page }) => {
        const valid = await cfg.valid();
        await openPlugin(page, cfg.id, {
          ...valid,
          context: { filePath: '/workspace/legacy.json', fileName: 'legacy.json' },
        });
        await expectErrorBlock(page, cfg.rootClass, 'Error: Unsupported visualization source', {
          filePath: null,
        });
        const [report] = await expectSent(page, PLUGIN_ERROR);
        expect(report.payload).toMatchObject({
          context: { expectedSourceKind: cfg.kind, actualSourceKind: 'file' },
        });
      });
    }

    test('silent host: times out, then a pushed update recovers', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      // Fake timers so the 5 s getPluginData timeout can be skipped, not waited.
      await page.clock.install();
      const errors = await openPlugin(page, cfg.id, valid, { mode: 'silent' });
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
      await postToPage(page, { type: PLUGIN_DATA_RESPONSE, payload: valid });
      await settle(page);
      await expect(page.locator(cfg.success)).toHaveCount(0);
      // The update subscription stays up after a failed load, so the host can still deliver.
      await pushDataUpdate(page, valid);
      await expect(rendered(page)).toBeVisible();
      await expect(errorBlock(page)).toHaveCount(0);
    });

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
    });

    if (cfg.crash) {
      const crash = cfg.crash;
      test('render crash: caught, shown, reported', { tag }, async ({ page }) => {
        await openPlugin(page, cfg.id, crash(await cfg.valid()));
        await expect(page.getByText(CRASH_TEXT)).toBeVisible();
        await expect(page.locator(cfg.success)).toHaveCount(0);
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
          await openPlugin(page, cfg.id, crash(valid));
          await expect(page.getByText(CRASH_TEXT)).toBeVisible();
          await pushDataUpdate(page, asOtherFile(valid));
          await expect(rendered(page)).toBeVisible();
          await expect(page.getByText(CRASH_TEXT)).toHaveCount(0);
        });
      }
    }

    test('platform stylesheet: linked and applied', { tag }, async ({ page }) => {
      await openPlugin(page, cfg.id, await cfg.valid());
      await expect(rendered(page)).toBeVisible();
      // The host serves its theme here; the design tokens must resolve from it.
      await expect(page.locator('link[data-platform-styles]')).toHaveAttribute(
        'href',
        /@dist\/design-system\/platform\.css$/
      );
      const token = await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--mv-spacing-md').trim()
      );
      expect(token).not.toBe('');
    });

    test('failed first load: a later valid update recovers', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      await openPlugin(page, cfg.id, { ...valid, data: null });
      await expectErrorBlock(page, cfg.rootClass, 'Error: No data provided');
      await pushDataUpdate(page, valid);
      await expect(rendered(page)).toBeVisible();
      await expect(errorBlock(page)).toHaveCount(0);
    });

    test('uncaught errors and rejections are reported as Runtime', { tag }, async ({ page }) => {
      await openPlugin(page, cfg.id, await cfg.valid());
      await expect(rendered(page)).toBeVisible();
      await page.evaluate(() => {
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
      await expect(rendered(page)).toBeVisible();
    });

    test('in an iframe: only the parent window is trusted', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      const { frame } = await openFramedPlugin(page, cfg.id, valid);
      await expect(rendered(frame)).toBeVisible();
      // The request went to the parent, through the bridge.
      expect(await sentOfType(page, REQUEST_PLUGIN_DATA)).toHaveLength(1);
      await pushFramedUpdate(page, cfg.relabel(valid, 'E2E From Sibling'), 'sibling');
      await pushFramedUpdate(page, cfg.relabel(valid, 'E2E From Self'), 'self');
      const pluginFrame = page.frame({ name: PLUGIN_FRAME });
      expect(pluginFrame).not.toBeNull();
      await settle(pluginFrame!);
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
        // sendToHost falls back to window.parent.postMessage — the harness got the report.
        const [report] = await expectSent(page, PLUGIN_ERROR);
        expect(report.payload).toMatchObject({
          category: 'Rendering',
          message: `${cfg.name} data is missing or invalid`,
        });
        // And the parent can still push data in.
        await pushFramedUpdate(page, valid, 'parent');
        await expect(rendered(frame)).toBeVisible();
      }
    );
  });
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
      await openPlugin(page, cfg.id, valid);
      await expect(rendered(page)).toBeVisible();
      await markMountedTree(page);
      // A new fileId alone is a new generation, not a new source.
      await pushDataUpdate(page, {
        ...cfg.relabel(valid, 'E2E Updated'),
        fileId: `${valid.fileId}:v2`,
      });
      await expect(label(page, 'E2E Updated').first()).toBeVisible();
      await expect(mountedMarker(page)).toHaveCount(1);
      expect(await sentOfType(page, REQUEST_PLUGIN_DATA)).toHaveLength(1);
      expect(await sentOfType(page, PLUGIN_ERROR)).toEqual([]);
    });

    if (cfg.kind === 'file') {
      test('another file: remounts', { tag }, async ({ page }) => {
        const valid = await cfg.valid();
        await openPlugin(page, cfg.id, valid);
        await expect(rendered(page)).toBeVisible();
        await markMountedTree(page);
        await pushDataUpdate(page, asOtherFile(cfg.relabel(valid, 'E2E Other File')));
        await expect(label(page, 'E2E Other File').first()).toBeVisible();
        await expect(mountedMarker(page)).toHaveCount(0);
      });
    }

    if (cfg.invalid) {
      const invalid = cfg.invalid;
      test('invalid update: "Invalid Updated Data", then recovers', { tag }, async ({ page }) => {
        const valid = await cfg.valid();
        await openPlugin(page, cfg.id, valid);
        await expect(rendered(page)).toBeVisible();
        await pushDataUpdate(page, { ...valid, data: await invalid.data() });
        await expectErrorBlock(page, cfg.rootClass, 'Error: Invalid Updated Data', {
          message: invalid.message,
          filePath: filePathOf(valid),
        });
        await expect(page.locator(cfg.success)).toHaveCount(0);
        const [report] = await expectSent(page, PLUGIN_ERROR);
        expect(report.payload).toMatchObject({
          category: 'Rendering',
          message: `${cfg.name} data structure is invalid`,
          context: { sourceKind: cfg.kind, reason: invalid.message },
        });
        await pushDataUpdate(page, cfg.relabel(valid, 'E2E Recovered'));
        await expect(label(page, 'E2E Recovered').first()).toBeVisible();
        await expect(errorBlock(page)).toHaveCount(0);
      });
    }

    if (cfg.crash) {
      const crash = cfg.crash;
      test('crashing update: caught, shown, reported', { tag }, async ({ page }) => {
        const valid = await cfg.valid();
        await openPlugin(page, cfg.id, valid);
        await expect(rendered(page)).toBeVisible();
        await pushDataUpdate(page, crash(valid));
        await expect(page.getByText(CRASH_TEXT)).toBeVisible();
        await expect(page.locator(cfg.success)).toHaveCount(0);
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
      await openPlugin(page, cfg.id, valid);
      await expect(rendered(page)).toBeVisible();
      const [[kind, context]] = wrongSources(cfg);
      await pushDataUpdate(page, { ...valid, context } as unknown as MockResponse);
      await expectErrorBlock(page, cfg.rootClass, 'Error: Unsupported visualization source', {
        filePath: null,
      });
      const [report] = await expectSent(page, PLUGIN_ERROR);
      expect(report.payload).toMatchObject({
        context: { expectedSourceKind: cfg.kind, actualSourceKind: kind },
      });
      await pushDataUpdate(page, valid);
      await settle(page);
      await expect(page.locator(cfg.success)).toHaveCount(0);
    });

    test('empty update: "No updated data provided", then recovers', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      await openPlugin(page, cfg.id, valid);
      await expect(rendered(page)).toBeVisible();
      await pushDataUpdate(page, { ...valid, data: null });
      await expectErrorBlock(page, cfg.rootClass, 'Error: No updated data provided', {
        message: `${cfg.name} data is missing or invalid.`,
        filePath: filePathOf(valid),
      });
      // A null envelope has no context at all, so no file line either.
      await pushDataUpdate(page, null);
      await expectErrorBlock(page, cfg.rootClass, 'Error: No updated data provided', {
        filePath: null,
      });
      await expectSent(page, PLUGIN_ERROR, 2);
      await pushDataUpdate(page, valid);
      await expect(rendered(page)).toBeVisible();
      await expect(errorBlock(page)).toHaveCount(0);
    });

    test('updates sent before the reply: replayed, latest wins', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      await openPlugin(page, cfg.id, valid, {
        preReplyUpdates: [
          cfg.relabel(valid, 'E2E Buffered One'),
          cfg.relabel(valid, 'E2E Buffered Two'),
        ],
      });
      await expect(label(page, 'E2E Buffered Two').first()).toBeVisible();
      await expect(label(page, 'E2E Buffered One')).toHaveCount(0);
    });

    test('a burst of updates: settles on the last one', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      await openPlugin(page, cfg.id, valid);
      await expect(rendered(page)).toBeVisible();
      const burst = ['E2E Burst 1', 'E2E Burst 2', 'E2E Burst 3'].map((text, i) => ({
        type: PLUGIN_DATA_UPDATE,
        payload: { ...cfg.relabel(valid, text), fileId: `${valid.fileId}:burst${i}` },
      }));
      // One evaluate, so all three are queued before any is handled.
      await page.evaluate((messages) => {
        for (const message of messages) {
          window.postMessage(message, '*');
        }
      }, burst);
      await expect(label(page, 'E2E Burst 3').first()).toBeVisible();
      await expect(label(page, 'E2E Burst 1')).toHaveCount(0);
      await expect(label(page, 'E2E Burst 2')).toHaveCount(0);
    });

    test('late responses and unrelated messages: ignored', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      await openPlugin(page, cfg.id, valid);
      await expect(rendered(page)).toBeVisible();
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
      await settle(page);
      await expect(label(page, 'E2E Noise')).toHaveCount(0);
      await expect(errorBlock(page)).toHaveCount(0);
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
  ): Promise<{ valid: MockResponse; errors: string[] }> {
    const valid = await cfg.valid();
    const errors = await openPlugin(page, cfg.id, valid, options);
    await expect(rendered(page)).toBeVisible();
    await enterSelectMode(page);
    return { valid, errors };
  }

  test.describe(`${cfg.id} vibe-edit`, () => {
    test('select toggle: present, labelled, toggles on and off', { tag }, async ({ page }) => {
      const payload = await cfg.valid();
      // Guard the premise: the real parse produced selectable nodes.
      expect((payload.selectableNodes ?? []).length).toBeGreaterThan(0);
      const errors = await openPlugin(page, cfg.id, payload);
      await expectVibeEditToggle(page);
      const { toggle, overlay } = vibeEdit(page);
      await expect(toggle).toHaveText(vibe.idle);
      await expect(overlay).toHaveCount(0);
      await toggle.click();
      await expect(toggle).toHaveText(vibe.active);
      await expect(overlay).toBeVisible();
      expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
    });

    test('no selectable nodes from the host: no toggle', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      await openPlugin(page, cfg.id, { ...valid, selectableNodes: undefined });
      await expect(rendered(page)).toBeVisible();
      await expect(vibeEdit(page).toggle).toHaveCount(0);
    });

    test('empty selectable nodes from the host: no toggle', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      await openPlugin(page, cfg.id, { ...valid, selectableNodes: [] });
      await expect(rendered(page)).toBeVisible();
      await expect(vibeEdit(page).toggle).toHaveCount(0);
    });

    test('host gate: the toggle follows live updates', { tag }, async ({ page }) => {
      const valid = await cfg.valid();
      await openPlugin(page, cfg.id, { ...valid, selectableNodes: [] });
      await expect(rendered(page)).toBeVisible();
      const { toggle } = vibeEdit(page);
      await expect(toggle).toHaveCount(0);
      await pushDataUpdate(page, valid);
      await expect(toggle).toBeVisible();
      await pushDataUpdate(page, { ...valid, selectableNodes: [] });
      await expect(toggle).toHaveCount(0);
    });

    test('host gate off mid-selection: selection UI goes away', { tag }, async ({ page }) => {
      const { valid } = await openSelecting(page);
      const [target] = await pickSelectTargets(page, 1);
      await clickTarget(page, target);
      const ve = vibeEdit(page);
      await expect(ve.panel).toBeVisible();
      await pushDataUpdate(page, { ...valid, selectableNodes: [] });
      await expect(ve.toggle).toHaveCount(0);
      await expect(ve.overlay).toHaveCount(0);
      await expect(ve.panel).toHaveCount(0);
      await expect(page.locator('[data-mv-selectable]')).toHaveCount(0);
      await expect(ve.selected).toHaveCount(0);
    });

    test('click: selects one element and opens the panel', { tag }, async ({ page }) => {
      const { valid } = await openSelecting(page);
      const [target] = await pickSelectTargets(page, 1);
      const ve = vibeEdit(page);
      await expect(ve.panel).toHaveCount(0);
      await clickTarget(page, target);
      await expect(ve.panel).toBeVisible();
      await expect(ve.title).toHaveText('Edit Element (1 Selected)');
      await expect(ve.chips).toHaveText([nodeOf(valid, target.id).apiName]);
      await expect.poll(() => selectedIds(page)).toEqual([target.id]);
      await expect(ve.input).toBeFocused();
      await expect(ve.input).toHaveAttribute('placeholder', vibe.placeholder);
      await expect(ve.hint).toHaveText('⌘/Ctrl + Enter to send');
    });

    test('blank prompt: Send stays disabled, nothing is sent', { tag }, async ({ page }) => {
      await openSelecting(page);
      const [target] = await pickSelectTargets(page, 1);
      await clickTarget(page, target);
      const ve = vibeEdit(page);
      await expect(ve.submit).toBeDisabled();
      await ve.input.fill('   \n  ');
      await expect(ve.submit).toBeDisabled();
      await ve.input.press('ControlOrMeta+Enter');
      await settle(page);
      expect(await sentOfType(page, SUBMIT_EDIT)).toEqual([]);
      await expect(ve.panel).toBeVisible();
    });

    test('Send: SUBMIT_EDIT with the trimmed prompt, then resets', { tag }, async ({ page }) => {
      const { valid } = await openSelecting(page);
      const [target] = await pickSelectTargets(page, 1);
      await clickTarget(page, target);
      const ve = vibeEdit(page);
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
            fileName: expect.any(String),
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
      await openSelecting(page);
      const [target] = await pickSelectTargets(page, 1);
      await clickTarget(page, target);
      const ve = vibeEdit(page);
      await ve.input.pressSequentially('Line one');
      await ve.input.press('Enter');
      await ve.input.pressSequentially('Line two');
      await settle(page);
      expect(await sentOfType(page, SUBMIT_EDIT)).toEqual([]);
      await expect(ve.input).toHaveValue('Line one\nLine two');
      await ve.input.press('ControlOrMeta+Enter');
      const [edit] = await expectSent(page, SUBMIT_EDIT);
      expect((edit.payload as EditRequest).prompt).toBe('Line one\nLine two');
    });

    test('multi-select by clicks; Cmd/Ctrl+Enter sends all', { tag }, async ({ page }) => {
      const { valid } = await openSelecting(page);
      const targets = await pickSelectTargets(page, 2);
      for (const target of targets) {
        await clickTarget(page, target);
      }
      const ve = vibeEdit(page);
      await expect(ve.title).toHaveText('Edit Element (2 Selected)');
      await expect.poll(() => selectedIds(page)).toEqual(targets.map((t) => t.id).sort());
      await ve.input.fill('Change both');
      await ve.input.press('ControlOrMeta+Enter');
      const [edit] = await expectSent(page, SUBMIT_EDIT);
      const request = edit.payload as EditRequest;
      expect(request.prompt).toBe('Change both');
      expect(request.attachments.map((a) => a.apiName).sort()).toEqual(
        targets.map((t) => nodeOf(valid, t.id).apiName).sort()
      );
      await expect(ve.panel).toHaveCount(0);
    });

    test('deselect: re-click, chip ✕, Clear selection, empty click', { tag }, async ({ page }) => {
      const { valid } = await openSelecting(page);
      const [a, b] = await pickSelectTargets(page, 2);
      const ve = vibeEdit(page);
      await clickTarget(page, a);
      await clickTarget(page, b);
      await expect(ve.title).toHaveText('Edit Element (2 Selected)');

      // Clicking a selected element again deselects it.
      await clickTarget(page, a);
      await expect(ve.title).toHaveText('Edit Element (1 Selected)');
      await expect.poll(() => selectedIds(page)).toEqual([b.id]);

      // The chip's ✕ drops it; with nothing left the panel closes.
      const bName = nodeOf(valid, b.id).apiName;
      await ve.panel.getByRole('button', { name: `Remove ${bName} from selection` }).click();
      await expect(ve.panel).toHaveCount(0);
      await expect(ve.selected).toHaveCount(0);

      // Clear selection empties it but stays in select mode.
      await clickTarget(page, a);
      await clickTarget(page, b);
      await expect(ve.title).toHaveText('Edit Element (2 Selected)');
      await ve.clear.click();
      await expect(ve.panel).toHaveCount(0);
      await expect(ve.active).toHaveCount(1);

      // A click on empty space clears too — unless a modifier is held.
      await clickTarget(page, a);
      await expect(ve.title).toHaveText('Edit Element (1 Selected)');
      const empty = await emptyOverlayPoint(page);
      await page.keyboard.down('Shift');
      await page.mouse.click(empty.x, empty.y);
      await page.keyboard.up('Shift');
      await settle(page);
      await expect(ve.title).toHaveText('Edit Element (1 Selected)');
      await page.mouse.click(empty.x, empty.y);
      await expect(ve.panel).toHaveCount(0);
      await expect(ve.active).toHaveCount(1);
    });

    test('marquee: drag replaces, Shift-drag adds', { tag }, async ({ page }) => {
      await openSelecting(page);
      const [a, b] = await pickSelectTargets(page, 2);
      await marqueeAround(page, a);
      await expect.poll(() => selectedIds(page)).toEqual([a.id]);
      await marqueeAround(page, b);
      await expect.poll(() => selectedIds(page)).toEqual([b.id]);
      await marqueeAround(page, a, { additive: true });
      await expect.poll(() => selectedIds(page)).toEqual([a.id, b.id].sort());
      await expect(vibeEdit(page).title).toHaveText('Edit Element (2 Selected)');
    });

    test('hover: marks the element under the pointer', { tag }, async ({ page }) => {
      await openSelecting(page);
      const [target] = await pickSelectTargets(page, 1);
      const hovered = page.locator('[data-mv-hover]');
      const { x, y, width, height } = await liveBox(page, target);
      await page.mouse.move(x + width / 2, y + height / 2);
      await expect(hovered).toHaveAttribute('data-mv-id', target.id);
      const empty = await emptyOverlayPoint(page);
      await page.mouse.move(empty.x, empty.y);
      await expect(hovered).toHaveCount(0);
    });

    test('leaving select mode clears the selection', { tag }, async ({ page }) => {
      await openSelecting(page);
      const [target] = await pickSelectTargets(page, 1);
      await clickTarget(page, target);
      const ve = vibeEdit(page);
      await expect(ve.panel).toBeVisible();
      await ve.toggle.click();
      await expect(ve.active).toHaveCount(0);
      await expect(ve.panel).toHaveCount(0);
      await expect(ve.overlay).toHaveCount(0);
      // Selectable tagging is a select-mode thing only.
      await expect(page.locator('[data-mv-selectable]')).toHaveCount(0);
      await ve.toggle.click();
      await expect(ve.active).toHaveCount(1);
      await settle(page);
      await expect(ve.panel).toHaveCount(0);
      await expect(ve.selected).toHaveCount(0);
    });

    test('host rejects the edit: selection and prompt kept', { tag }, async ({ page }) => {
      const { valid, errors } = await openSelecting(page, { rejectTypes: [SUBMIT_EDIT] });
      const [target] = await pickSelectTargets(page, 1);
      await clickTarget(page, target);
      const ve = vibeEdit(page);
      await ve.input.fill('Will not go through');
      await ve.submit.click();
      await expectLogged(errors, 'No host communication channel available');
      expect(await sentOfType(page, SUBMIT_EDIT)).toEqual([]);
      await expect(ve.panel).toBeVisible();
      await expect(ve.chips).toHaveText([nodeOf(valid, target.id).apiName]);
      await expect(ve.input).toHaveValue('Will not go through');
      await expect(ve.hint).toHaveText('⌘/Ctrl + Enter to send');
      await expect(ve.active).toHaveCount(1);
    });

    if (!vibe.redrawsOnUpdate) {
      test('same-file update: select mode and selection kept', { tag }, async ({ page }) => {
        const { valid } = await openSelecting(page);
        const [target] = await pickSelectTargets(page, 1);
        await clickTarget(page, target);
        const ve = vibeEdit(page);
        await expect(ve.title).toHaveText('Edit Element (1 Selected)');
        await pushDataUpdate(page, cfg.relabel(valid, 'E2E While Selecting'));
        await expect(label(page, 'E2E While Selecting').first()).toBeVisible();
        await expect(ve.active).toHaveCount(1);
        await expect(ve.title).toHaveText('Edit Element (1 Selected)');
        // The hook re-applies marks in an effect after the commit; let it run.
        await settle(page);
        expect(await selectedIds(page)).toEqual([target.id]);
      });
    }

    if (cfg.kind === 'file') {
      test('another file: select mode resets', { tag }, async ({ page }) => {
        const { valid } = await openSelecting(page);
        const [target] = await pickSelectTargets(page, 1);
        await clickTarget(page, target);
        const ve = vibeEdit(page);
        await expect(ve.panel).toBeVisible();
        await pushDataUpdate(page, asOtherFile(valid));
        await expect(ve.toggle).toBeVisible();
        await expect(ve.active).toHaveCount(0);
        await expect(ve.panel).toHaveCount(0);
        await expect(ve.selected).toHaveCount(0);
      });
    }
  });
}
