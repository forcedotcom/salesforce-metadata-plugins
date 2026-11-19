/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — shared spec helpers.
 *
 * Not a test file (no `.e2e.ts` suffix, so Playwright's testMatch skips it).
 * Every per-plugin spec drives the same moves through here: serve a payload,
 * open the built UI, assert the bootstrap's error blocks, read what the bundle
 * sent to the host, and drive the vibe-edit selection overlay. Keeping them in
 * one place means the host contract has a single caller shape to review when
 * it changes. Host setup lives in `platforms/e2e/playwright/helpers/host.ts`
 * (the real web adapter) and `platforms/e2e/playwright/mock-seam/` (the mock).
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Frame, type FrameLocator, type Page } from '@playwright/test';
import {
  COVERAGE_THRESHOLD,
  ID_ATTR,
  SELECTABLE_ATTR,
  TYPE_ATTR,
  type SelectableNode,
} from '@salesforce/metadata-core-sdk';
import {
  readOutbox,
  type LooseResponse,
  type MockContext,
  type MockResponse,
  type OutboundMessage,
} from '../helpers/host-contract.js';
import { openMockPlugin, postToMock, pushMockUpdate } from '../mock-seam/host.js';
import {
  getBundle,
  NO_PLUGIN_MESSAGE,
  openAdapterPlugin,
  postToAdapter,
  pushAdapterUpdate,
} from '../helpers/host.js';
import type { PluginCase } from './suites.js';

/**
 * Plugins the web adapter does not serve: `visualizeMetadata` answers "No plugin
 * found". A payload-only plugin (flowintent, devopscenter) is off unless the host sets
 * `pluginSettings.payloadPlugins`, and `createWebVisualizationEngine` has no
 * option for it (true of visualizer main too, when this was written). These run the same
 * suites on the mock host instead (the built bundle as the top page). Remove an
 * id from here once the adapter serves it; the host check below fails loudly
 * if one is listed that the adapter now serves.
 */
export const ADAPTER_UNSERVED: ReadonlySet<string> = new Set(['flowintent', 'devopscenter']);

export const usesAdapter = (pluginId: string): boolean => !ADAPTER_UNSERVED.has(pluginId);

const confirmed = new Set<string>();

/** Fail when the adapter now serves a plugin listed in ADAPTER_UNSERVED: it belongs on the adapter. */
async function confirmUnserved(pluginId: string): Promise<void> {
  if (confirmed.has(pluginId)) {
    return;
  }
  try {
    await getBundle(pluginId);
  } catch (error) {
    // Only the adapter's "no plugin" answer confirms it does not serve the id.
    // Any other failure (build, read, parse) is a real problem: surface it.
    if (error instanceof Error && error.message.includes(NO_PLUGIN_MESSAGE)) {
      confirmed.add(pluginId);
      return;
    }
    throw error;
  }
  throw new Error(`the web adapter now serves "${pluginId}": remove it from ADAPTER_UNSERVED`);
}

/** Which host a page was opened on, so later pushes go the right way. */
const hostOf = new WeakMap<Page, 'adapter' | 'mock'>();

export interface OpenOptions {
  /** Updates posted just BEFORE the reply — lands in the bootstrap's pre-render buffer. */
  preReplyUpdates?: (MockResponse | LooseResponse)[];
  /** Outbound message types the host's channel throws on (a broken host). Adapter host only. */
  rejectTypes?: string[];
}

/**
 * Open the plugin's built UI on its host and return the frame to drive plus
 * the browser console errors seen from now on. The frame is the iframe of the
 * real web adapter's bundle; for an unserved plugin it is the page's main frame.
 */
export async function openPlugin(
  page: Page,
  pluginId: string,
  response: MockResponse | LooseResponse,
  options: OpenOptions = {}
): Promise<{ frame: Frame; errors: string[] }> {
  if (usesAdapter(pluginId)) {
    hostOf.set(page, 'adapter');
    return openAdapterPlugin(page, pluginId, response, options);
  }
  if (options.rejectTypes) {
    throw new Error(`${pluginId} runs on the mock host, which cannot reject message types`);
  }
  await confirmUnserved(pluginId);
  hostOf.set(page, 'mock');
  const errors = await openMockPlugin(page, pluginId, response, {
    preReplyUpdates: options.preReplyUpdates,
  });
  return { frame: page.mainFrame(), errors };
}

/** Push a live `PLUGIN_DATA_UPDATE`, the way the host would. */
export async function pushDataUpdate(
  page: Page,
  response: MockResponse | LooseResponse
): Promise<void> {
  if (hostOf.get(page) === 'mock') {
    await pushMockUpdate(page, response);
  } else {
    await pushAdapterUpdate(page, response);
  }
}

/** Post raw messages to the plugin as its host, all in one task (junk, late replies, bursts). */
export async function postToPage(page: Page, ...messages: unknown[]): Promise<void> {
  if (hostOf.get(page) === 'mock') {
    await postToMock(page, ...messages);
  } else {
    await postToAdapter(page, messages);
  }
}

/** Where a spec looks: the plugin frame (a Page only for the mock host's top-level plugin). */
export type Scope = Page | Frame;

const PAYLOADS_ROOT = path.resolve(
  fileURLToPath(new URL('../../shared/payloads', import.meta.url))
);

/** Read a committed static payload (`<name>.json`) as parsed JSON. */
export async function loadPayload(fileName: string): Promise<unknown> {
  return JSON.parse(await readFile(path.join(PAYLOADS_ROOT, fileName), 'utf8'));
}

/** A `'file'` source context. The path only matters on the success render path. */
export function fileContext(pluginId: string, ext: string): MockContext {
  return { kind: 'file', filePath: `/workspace/${pluginId}${ext}`, fileName: `${pluginId}${ext}` };
}

/** A `'payload'` source context (flowintent and devopscenter, the payload-only plugins). */
export function payloadContext(pluginId: string): MockContext {
  return { kind: 'payload', pluginId };
}

/**
 * The same response re-addressed to another file in the same folder. Keeps
 * the extension so the plugin still treats it as its own file type.
 */
export function asOtherFile(response: MockResponse, baseName = 'Other'): MockResponse {
  if (response.context.kind !== 'file') {
    throw new Error('asOtherFile needs a file context');
  }
  const { filePath, fileName } = response.context;
  const ext = fileName.slice(fileName.indexOf('.'));
  const nextName = `${baseName}${ext}`;
  return {
    ...response,
    context: {
      kind: 'file',
      filePath: `${filePath.slice(0, filePath.length - fileName.length)}${nextName}`,
      fileName: nextName,
    },
    fileId: `${response.fileId}:${baseName}`,
  };
}

/** Deep copy, so a test can edit a payload without touching the original. */
export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * The bundle logs this when it boots with no host bridge
 * (`__ExtensionHostPostMessage` missing). Every render asserts it is absent;
 * the bootstrap suite proves it does appear when the bridge is gone.
 */
export const BRIDGE_ERROR = 'Extension host postMessage not available';

/** The ErrorBoundary's fallback line (src/shared/components/ErrorBoundary.tsx). */
export const CRASH_TEXT = 'Something went wrong. Check the error panel for details.';

/**
 * Assert the bootstrap's error block: `title` in the h2, and optionally the
 * message line and the `File: <path>` line (`filePath: null` = no file line).
 */
export async function expectErrorBlock(
  scope: Scope | FrameLocator,
  rootClass: string,
  title: string,
  detail: { message?: string; filePath?: string | null; timeout?: number } = {}
): Promise<void> {
  const block = scope.locator(`.${rootClass} .error-message`);
  await expect(block.locator('h2')).toHaveText(title, { timeout: detail.timeout });
  if (detail.message !== undefined) {
    await expect(block.locator('p').first()).toHaveText(detail.message);
  }
  if (detail.filePath === null) {
    await expect(block.locator('p', { hasText: /^File: / })).toHaveCount(0);
  } else if (detail.filePath !== undefined) {
    await expect(block.locator('p', { hasText: /^File: / })).toHaveText(`File: ${detail.filePath}`);
  }
}

/** Messages of one `type` the bundle has sent so far. */
export async function sentOfType(page: Page, type: string): Promise<OutboundMessage[]> {
  return (await readOutbox(page)).filter((message) => message.type === type);
}

/** Wait until the bundle has sent at least `count` messages of `type`; return them all. */
export async function expectSent(page: Page, type: string, count = 1): Promise<OutboundMessage[]> {
  await expect
    .poll(async () => (await sentOfType(page, type)).length, {
      message: `expected ≥${count} outbound ${type}`,
    })
    .toBeGreaterThanOrEqual(count);
  return sentOfType(page, type);
}

/** Wait until the browser console has logged an error mentioning `text`. */
export async function expectLogged(errors: string[], text: string): Promise<void> {
  await expect
    .poll(() => errors.join('\n'), { message: `console error mentioning "${text}"` })
    .toContain(text);
}

/** Locators shared by the suites, bound to one plugin. */
export function views(cfg: PluginCase) {
  return {
    rendered: (scope: Scope) => scope.locator(cfg.success).first(),
    errorBlock: (scope: Scope) => scope.locator(`.${cfg.rootClass} .error-message`),
    label: (scope: Scope, text: string) => scope.locator(cfg.labelAt, { hasText: text }),
  };
}

export function nodeOf(response: MockResponse, id: string): SelectableNode {
  const nodes = response.selectableNodes ?? [];
  const node = nodes.find((n) => n.id === id);
  if (!node) {
    throw new Error(`no selectable node with id "${id}"`);
  }
  return node;
}

/**
 * Let every message already posted be dispatched, then let React commit.
 * Message events are queued in post order, so once our sentinel arrives the
 * earlier posts have run their listeners; two frames cover React's commit.
 * Use before asserting that something did NOT change.
 */
export async function settle(target: Scope): Promise<void> {
  await target.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const sentinel = `__e2e_settle__${Math.random()}`;
        const onMessage = (event: MessageEvent): void => {
          if (event.data === sentinel) {
            window.removeEventListener('message', onMessage);
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
          }
        };
        window.addEventListener('message', onMessage);
        window.postMessage(sentinel, '*');
      })
  );
}

/**
 * Tag the root's top element with a marker attribute React does not own. A
 * same-source update re-renders in place and keeps it; a remount drops it.
 */
export async function markMountedTree(scope: Scope): Promise<void> {
  await scope
    .locator('#root > *')
    .first()
    .evaluate((el) => el.setAttribute('data-e2e-mounted', '1'));
}

/** Locator for the marker set by markMountedTree. */
export function mountedMarker(scope: Scope) {
  return scope.locator('#root [data-e2e-mounted]');
}

// ---------------------------------------------------------------------------
// Vibe-edit (core-sdk useVibeEdit) — toggle, overlay, and panel.
// ---------------------------------------------------------------------------

/** The vibe-edit UI pieces, as rendered by core-sdk useVibeEdit. */
export function vibeEdit(page: Scope) {
  const panel = page.getByRole('dialog', { name: 'Edit selected metadata with AI' });
  return {
    toggle: page.locator('.mv-vibe-edit-toggle'),
    active: page.locator('.mv-vibe-edit-toggle--active'),
    overlay: page.locator('.mv-marquee-overlay'),
    selected: page.locator('[data-mv-selected]'),
    panel,
    title: panel.locator('.vibe-edit-panel__title'),
    chips: panel.locator('.vibe-edit-panel__chip-label'),
    input: panel.locator('textarea.vibe-edit-panel__input'),
    submit: panel.locator('.vibe-edit-panel__submit'),
    clear: panel.getByRole('button', { name: 'Clear selection' }),
    hint: panel.locator('.vibe-edit-panel__hint'),
  };
}

/**
 * Assert the vibe-edit select toggle is present and functional. It renders iff
 * the payload carries a non-empty `selectableNodes` array, and toggling select
 * mode is pure client state (no host round-trip).
 */
export async function expectVibeEditToggle(page: Scope): Promise<void> {
  const { toggle, active } = vibeEdit(page);
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-label', 'Select components to edit with AI');
  await expect(active).toHaveCount(0);
  // Clicking enters select mode, clicking again leaves it.
  await toggle.click();
  await expect(active).toHaveCount(1);
  await toggle.click();
  await expect(active).toHaveCount(0);
}

/** Turn select mode on and wait for the overlay to mount. */
export async function enterSelectMode(page: Scope): Promise<void> {
  const { toggle, active, overlay } = vibeEdit(page);
  await toggle.click();
  await expect(active).toHaveCount(1);
  await expect(overlay).toBeVisible();
}

/** A selectable element the overlay can hit-test exactly. */
export interface SelectTarget {
  id: string;
  type: string;
  box: { x: number; y: number; width: number; height: number };
}

/**
 * The page that owns `scope`, for mouse and keyboard. The plugin frame fills
 * the viewport at (0, 0), so frame coordinates are page coordinates.
 */
function pageOf(scope: Scope): Page {
  return 'mouse' in scope ? scope : scope.page();
}

/** Padding around a target for its marquee box. */
const MARQUEE_PAD = 3;

/**
 * Pick `count` selectable elements (select mode must be on) that the overlay's
 * click and marquee gestures resolve to exactly themselves:
 *  - a leaf (no selectable inside it), fully in view and under the overlay;
 *  - its padded marquee box covers no other selectable by ≥ 50%;
 *  - nothing smaller is under its centre;
 *  - clear of the bottom-docked edit panel, so it stays clickable once a
 *    selection opens the panel;
 *  - the picked boxes do not overlap each other.
 */
export async function pickSelectTargets(page: Scope, count: number): Promise<SelectTarget[]> {
  const targets = await page.evaluate(
    (args) => {
      const overlay = document.querySelector('.mv-marquee-overlay');
      const root = overlay?.parentElement;
      if (!overlay || !root) {
        return [];
      }
      const ov = overlay.getBoundingClientRect();
      const view = {
        left: Math.max(ov.left, 0) + 4,
        top: Math.max(ov.top, 0) + 4,
        right: Math.min(ov.right, window.innerWidth) - 4,
        bottom: Math.min(ov.bottom, window.innerHeight) - 4,
      };
      // Where the edit panel docks (bottom-centre, ≤ 560 px wide) — keep out.
      const centre = (view.left + view.right) / 2;
      const panelZone = { left: centre - 300, right: centre + 300, top: view.bottom - 300 };
      type R = { left: number; top: number; right: number; bottom: number };
      const area = (r: R): number => Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top);
      const coverage = (box: R, r: R): number => {
        const inter = {
          left: Math.max(box.left, r.left),
          top: Math.max(box.top, r.top),
          right: Math.min(box.right, r.right),
          bottom: Math.min(box.bottom, r.bottom),
        };
        const a = area(r);
        return a === 0 ? 0 : area(inter) / a;
      };
      const all = Array.from(root.querySelectorAll(`[${args.sel}]`));
      const rects = new Map(all.map((el) => [el, el.getBoundingClientRect()]));
      const picked: { id: string; type: string; rect: R }[] = [];
      for (const el of all) {
        if (picked.length >= args.count) {
          break;
        }
        const r = rects.get(el)!;
        if (el.querySelector(`[${args.sel}]`) || r.width < 8 || r.height < 8) {
          continue;
        }
        const box = {
          left: r.left - args.pad,
          top: r.top - args.pad,
          right: r.right + args.pad,
          bottom: r.bottom + args.pad,
        };
        if (
          box.left < view.left ||
          box.top < view.top ||
          box.right > view.right ||
          box.bottom > view.bottom
        ) {
          continue;
        }
        if (
          box.bottom > panelZone.top &&
          box.right > panelZone.left &&
          box.left < panelZone.right
        ) {
          continue;
        }
        const cx = (r.left + r.right) / 2;
        const cy = (r.top + r.bottom) / 2;
        const clashes = all.some((other) => {
          if (other === el) {
            return false;
          }
          const o = rects.get(other)!;
          const smallerAtCentre =
            area(o) < area(r) && cx >= o.left && cx <= o.right && cy >= o.top && cy <= o.bottom;
          return smallerAtCentre || coverage(box, o) >= args.threshold;
        });
        const underOverlay =
          document.elementFromPoint(cx, cy) === overlay &&
          document.elementFromPoint(box.left, box.top) === overlay &&
          document.elementFromPoint(box.right, box.bottom) === overlay;
        const overlapsPicked = picked.some(
          (p) =>
            box.left < p.rect.right + args.pad &&
            box.right > p.rect.left - args.pad &&
            box.top < p.rect.bottom + args.pad &&
            box.bottom > p.rect.top - args.pad
        );
        if (clashes || !underOverlay || overlapsPicked) {
          continue;
        }
        picked.push({
          id: el.getAttribute(args.idAttr) ?? '',
          type: el.getAttribute(args.typeAttr) ?? '',
          rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
        });
      }
      return picked.map((p) => ({
        id: p.id,
        type: p.type,
        box: {
          x: p.rect.left,
          y: p.rect.top,
          width: p.rect.right - p.rect.left,
          height: p.rect.bottom - p.rect.top,
        },
      }));
    },
    {
      count,
      pad: MARQUEE_PAD,
      sel: SELECTABLE_ATTR,
      idAttr: ID_ATTR,
      typeAttr: TYPE_ATTR,
      threshold: COVERAGE_THRESHOLD,
    }
  );
  expect(targets.length, `need ${count} cleanly selectable elements on screen`).toBe(count);
  return targets;
}

/** Where a target is now (layout can move after a pick); falls back to the picked box. */
export async function liveBox(page: Scope, target: SelectTarget): Promise<SelectTarget['box']> {
  const box = await page.evaluate(
    ({ id, type, sel, idAttr, typeAttr }) => {
      const el = Array.from(document.querySelectorAll(`[${sel}]`)).find(
        (e) => e.getAttribute(idAttr) === id && e.getAttribute(typeAttr) === type
      );
      if (!el) {
        return null;
      }
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    },
    { id: target.id, type: target.type, sel: SELECTABLE_ATTR, idAttr: ID_ATTR, typeAttr: TYPE_ATTR }
  );
  return box ?? target.box;
}

/** Click a target's centre on the overlay (a click-toggle gesture). */
export async function clickTarget(page: Scope, target: SelectTarget): Promise<void> {
  const { x, y, width, height } = await liveBox(page, target);
  await pageOf(page).mouse.click(x + width / 2, y + height / 2);
}

/** Drag a marquee just around a target. `additive` holds Shift (add to selection). */
export async function marqueeAround(
  scope: Scope,
  target: SelectTarget,
  options: { additive?: boolean } = {}
): Promise<void> {
  const { x, y, width, height } = await liveBox(scope, target);
  const page = pageOf(scope);
  if (options.additive) {
    await page.keyboard.down('Shift');
  }
  await page.mouse.move(x - MARQUEE_PAD, y - MARQUEE_PAD);
  await page.mouse.down();
  await page.mouse.move(x + width + MARQUEE_PAD, y + height + MARQUEE_PAD, { steps: 8 });
  await page.mouse.up();
  if (options.additive) {
    await page.keyboard.up('Shift');
  }
}

/** A point on the overlay with no selectable under it (click = clear selection). */
export async function emptyOverlayPoint(page: Scope): Promise<{ x: number; y: number }> {
  const point = await page.evaluate((sel) => {
    const overlay = document.querySelector('.mv-marquee-overlay');
    const root = overlay?.parentElement;
    if (!overlay || !root) {
      return null;
    }
    const ov = overlay.getBoundingClientRect();
    const rects = Array.from(root.querySelectorAll(`[${sel}]`)).map((el) =>
      el.getBoundingClientRect()
    );
    const bottom = Math.min(ov.bottom, window.innerHeight);
    const right = Math.min(ov.right, window.innerWidth);
    for (let y = Math.max(ov.top, 0) + 12; y < bottom - 12; y += 16) {
      for (let x = Math.max(ov.left, 0) + 12; x < right - 12; x += 16) {
        const hit = rects.some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
        if (!hit && document.elementFromPoint(x, y) === overlay) {
          return { x, y };
        }
      }
    }
    return null;
  }, SELECTABLE_ATTR);
  expect(point, 'need an empty spot on the selection overlay').not.toBeNull();
  return point!;
}

/** The ids currently marked selected (`data-mv-selected`), sorted. */
export async function selectedIds(page: Scope): Promise<string[]> {
  const ids = await vibeEdit(page).selected.evaluateAll(
    (els, idAttr) => els.map((el) => el.getAttribute(idAttr) ?? ''),
    ID_ATTR
  );
  return ids.sort();
}
