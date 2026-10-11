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
 * one place means the mock-host contract has a single caller shape to review
 * when it changes.
 */
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Frame, type FrameLocator, type Page } from '@playwright/test';
import {
  installFramedMockHost,
  installMockHost,
  readOutbox,
  PLUGIN_FRAME,
  type LooseResponse,
  type MockContext,
  type MockHostOptions,
  type MockResponse,
  type OutboundMessage,
} from '../host/mock-host';

const PAYLOADS_ROOT = path.resolve(fileURLToPath(new URL('../fixtures/payloads', import.meta.url)));

/** Read a committed static payload (`<name>.json`) as parsed JSON. */
export async function loadPayload(fileName: string): Promise<unknown> {
  return JSON.parse(await readFile(path.join(PAYLOADS_ROOT, fileName), 'utf8'));
}

/** A `'file'` source context. The path only matters on the success render path. */
export function fileContext(pluginId: string, ext: string): MockContext {
  return { kind: 'file', filePath: `/workspace/${pluginId}${ext}`, fileName: `${pluginId}${ext}` };
}

/** A `'payload'` source context (flowintent, the payload-only plugin). */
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
 * Every built index.html links `@dist/design-system/platform.css` (see
 * vite.config.ts); the host serves core-sdk's default design-system sheet
 * there. It defines the `--mv-*` tokens, so without it spacing and docking
 * (the edit panel's `bottom`, for one) fall back to nothing.
 */
const PLATFORM_CSS = path.join(
  path.dirname(
    createRequire(import.meta.url).resolve('@salesforce/metadata-core-sdk/design-system')
  ),
  'vscode-design-system.css'
);

/** Serve the platform stylesheet the way the host does. */
async function servePlatformStyles(page: Page): Promise<void> {
  const body = await readFile(PLATFORM_CSS, 'utf8');
  await page.route('**/@dist/design-system/platform.css', (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body })
  );
}

/** Collect browser console errors (all frames) from now on. */
function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  return errors;
}

/**
 * Install the host with `response`, open the plugin's built UI, and return the
 * array of browser console errors seen so far (used to assert the bundle found
 * its host bridge — no `BRIDGE_ERROR`).
 */
export async function openPlugin(
  page: Page,
  pluginId: string,
  response: MockResponse | LooseResponse,
  options: MockHostOptions = {}
): Promise<string[]> {
  const errors = collectConsoleErrors(page);
  await servePlatformStyles(page);
  await installMockHost(page, response, options);
  await page.goto(`/plugins/${pluginId}/ui/index.html`);
  return errors;
}

/**
 * Open the plugin inside an iframe on a harness page that plays the parent
 * host (see installFramedMockHost). Returns the plugin frame to locate in.
 */
export async function openFramedPlugin(
  page: Page,
  pluginId: string,
  response: MockResponse,
  options: { bridge?: boolean } = {}
): Promise<{ frame: FrameLocator; errors: string[] }> {
  const errors = collectConsoleErrors(page);
  await servePlatformStyles(page);
  await page.goto(await installFramedMockHost(page, pluginId, response, options));
  return { frame: page.frameLocator(`iframe[name="${PLUGIN_FRAME}"]`), errors };
}

/**
 * Assert the bootstrap's error block: `title` in the h2, and optionally the
 * message line and the `File: <path>` line (`filePath: null` = no file line).
 */
export async function expectErrorBlock(
  scope: Page | FrameLocator,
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
export async function sentOfType(page: Page | Frame, type: string): Promise<OutboundMessage[]> {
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

/**
 * Let every message already posted be dispatched, then let React commit.
 * Message events are queued in post order, so once our sentinel arrives the
 * earlier posts have run their listeners; two frames cover React's commit.
 * Use before asserting that something did NOT change.
 */
export async function settle(target: Page | Frame): Promise<void> {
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
export async function markMountedTree(scope: Page | FrameLocator): Promise<void> {
  await scope
    .locator('#root > *')
    .first()
    .evaluate((el) => el.setAttribute('data-e2e-mounted', '1'));
}

/** Locator for the marker set by markMountedTree. */
export function mountedMarker(scope: Page | FrameLocator) {
  return scope.locator('#root [data-e2e-mounted]');
}

// ---------------------------------------------------------------------------
// Vibe-edit (core-sdk useVibeEdit) — toggle, overlay, and panel.
// ---------------------------------------------------------------------------

/** The vibe-edit UI pieces, as rendered by core-sdk useVibeEdit. */
export function vibeEdit(page: Page) {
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
export async function expectVibeEditToggle(page: Page): Promise<void> {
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
export async function enterSelectMode(page: Page): Promise<void> {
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
export async function pickSelectTargets(page: Page, count: number): Promise<SelectTarget[]> {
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
      const all = Array.from(root.querySelectorAll('[data-mv-selectable]'));
      const rects = new Map(all.map((el) => [el, el.getBoundingClientRect()]));
      const picked: { id: string; type: string; rect: R }[] = [];
      for (const el of all) {
        if (picked.length >= args.count) {
          break;
        }
        const r = rects.get(el)!;
        if (el.querySelector('[data-mv-selectable]') || r.width < 8 || r.height < 8) {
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
          return smallerAtCentre || coverage(box, o) >= 0.5;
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
          id: el.getAttribute('data-mv-id') ?? '',
          type: el.getAttribute('data-mv-type') ?? '',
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
    { count, pad: MARQUEE_PAD }
  );
  expect(targets.length, `need ${count} cleanly selectable elements on screen`).toBe(count);
  return targets;
}

/** Where a target is now (layout can move after a pick); falls back to the picked box. */
export async function liveBox(page: Page, target: SelectTarget): Promise<SelectTarget['box']> {
  const box = await page.evaluate(
    ({ id, type }) => {
      const el = Array.from(document.querySelectorAll('[data-mv-selectable]')).find(
        (e) => e.getAttribute('data-mv-id') === id && e.getAttribute('data-mv-type') === type
      );
      if (!el) {
        return null;
      }
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    },
    { id: target.id, type: target.type }
  );
  return box ?? target.box;
}

/** Click a target's centre on the overlay (a click-toggle gesture). */
export async function clickTarget(page: Page, target: SelectTarget): Promise<void> {
  const { x, y, width, height } = await liveBox(page, target);
  await page.mouse.click(x + width / 2, y + height / 2);
}

/** Drag a marquee just around a target. `additive` holds Shift (add to selection). */
export async function marqueeAround(
  page: Page,
  target: SelectTarget,
  options: { additive?: boolean } = {}
): Promise<void> {
  const { x, y, width, height } = await liveBox(page, target);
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
export async function emptyOverlayPoint(page: Page): Promise<{ x: number; y: number }> {
  const point = await page.evaluate(() => {
    const overlay = document.querySelector('.mv-marquee-overlay');
    const root = overlay?.parentElement;
    if (!overlay || !root) {
      return null;
    }
    const ov = overlay.getBoundingClientRect();
    const rects = Array.from(root.querySelectorAll('[data-mv-selectable]')).map((el) =>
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
  });
  expect(point, 'need an empty spot on the selection overlay').not.toBeNull();
  return point!;
}

/** The ids currently marked selected (`data-mv-selected`), sorted. */
export async function selectedIds(page: Page): Promise<string[]> {
  const ids = await vibeEdit(page).selected.evaluateAll((els) =>
    els.map((el) => el.getAttribute('data-mv-id') ?? '')
  );
  return ids.sort();
}
