/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — the REAL web adapter as the host.
 *
 * The visualizer repo's web adapter is the production web host: it parses
 * metadata with the framework and returns the plugin's self-contained HTML
 * bundle (assets inlined, platform CSS inlined, `BROWSER_IFRAME_BOOTSTRAP`
 * injected). Nothing of that is copied here. This file only plays the page
 * around it, as Codey Studio does:
 *
 *  - `getEngine()` — one engine per worker over the fixture workspace. The
 *    adapter is loaded from the visualizer checkout named by `E2E_HOST_DIR`,
 *    which carries THIS checkout's parsers and UIs (`setup/host-dir.ts`).
 *  - `engineResponse()` — the `PLUGIN_DATA_RESPONSE` payload for a fixture,
 *    from `engine.getParsedMetadata()` (the production parse path).
 *  - `openAdapterPlugin()` — routes a parent page (`parent.html`) and the
 *    engine's bundle, and returns the plugin's iframe.
 *
 * Not served by the adapter: a payload-only plugin (flowintent) is off unless
 * the host sets `pluginSettings.payloadPlugins`, and the adapter has no option
 * for it. See ADAPTER_UNSERVED in specs/support.ts.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Frame, Page } from '@playwright/test';
import {
  collectConsoleErrors,
  PLUGIN_DATA_UPDATE,
  type LooseResponse,
  type MockResponse,
} from './host-contract.js';
import { SFDX_PROJECT_ROOT } from '../../shared/test-data/fixtures.js';
import { adapterEntry } from '../setup/host-dir.js';
import { NodeFileSystem } from './node-file-system.js';

/** The fixture workspace root: the SFDX project in `shared/test-data/sfdx-project` (see test-data/fixtures.ts). */
export const METADATA_ROOT = SFDX_PROJECT_ROOT;
const PARENT_HTML = fileURLToPath(new URL('./parent.html', import.meta.url));

/** Frame names inside the parent page. */
export const PLUGIN_FRAME = 'plugin';
export const SIBLING_FRAME = 'sibling';

/**
 * The part of the adapter's `WebVisualizationEngine` this suite calls. A local
 * type on purpose: the adapter is not a dependency of this repo, it is loaded at
 * run time from the visualizer checkout. If the real engine changes shape, the
 * calls below fail with its own error, not a compile error here.
 */
export interface HostEngine {
  visualizeMetadata(
    pluginId: string
  ): Promise<{ bundle: { body: string } | null; error: { message?: string } | null }>;
  getParsedMetadata(filePath: string): Promise<{
    result: { data: unknown; selectableNodes?: MockResponse['selectableNodes'] } | null;
    error: { message?: string } | null;
  }>;
}

/** The adapter's entry point, as far as this suite uses it. */
interface HostAdapterModule {
  createWebVisualizationEngine(options: { fileSystem: NodeFileSystem }): HostEngine;
}

// One engine and one bundle per plugin for the whole worker: building them is
// the slow part, and they hold no per-test state.
let enginePromise: Promise<HostEngine> | undefined;
const bundles = new Map<string, Promise<string>>();

/** The real engine over the fixture workspace (read-only Node file system). */
export function getEngine(): Promise<HostEngine> {
  if (!enginePromise) {
    // Loaded lazily, so that merely loading the specs (`playwright test --list`,
    // the coverage gate) neither needs the host nor imports it.
    const created = (import(pathToFileURL(adapterEntry()).href) as Promise<HostAdapterModule>).then(
      ({ createWebVisualizationEngine }) =>
        createWebVisualizationEngine({ fileSystem: new NodeFileSystem(METADATA_ROOT) })
    );
    // A failed build must not stick for the rest of the worker: let the next call retry.
    created.catch(() => {
      if (enginePromise === created) {
        enginePromise = undefined;
      }
    });
    enginePromise = created;
  }
  return enginePromise;
}

/** The adapter's own answer when it does not serve a plugin id (`WebVisualizationEngine` in the visualizer repo). */
export const NO_PLUGIN_MESSAGE = 'No plugin found for pluginId';

/** The adapter's HTML bundle for `pluginId`. Throws with the adapter's own reason. */
export function getBundle(pluginId: string): Promise<string> {
  let bundle = bundles.get(pluginId);
  if (!bundle) {
    bundle = getEngine()
      .then((engine) => engine.visualizeMetadata(pluginId))
      .then((outcome) => {
        if (!outcome.bundle) {
          throw new Error(`web adapter has no bundle for "${pluginId}": ${outcome.error?.message}`);
        }
        return outcome.bundle.body;
      });
    const pending = bundle;
    // Same as the engine: a rejection is not cached.
    pending.catch(() => {
      if (bundles.get(pluginId) === pending) {
        bundles.delete(pluginId);
      }
    });
    bundles.set(pluginId, pending);
  }
  return bundle;
}

/**
 * Parse a fixture through the engine and shape the `PLUGIN_DATA_RESPONSE`
 * payload. `filePath` is absolute. `selectableNodes` are forwarded as the
 * engine returns them: their presence turns vibe-edit on.
 */
export async function engineResponse(filePath: string, fileId: string): Promise<MockResponse> {
  const outcome = await (await getEngine()).getParsedMetadata(filePath);
  if (!outcome.result) {
    throw new Error(`engine could not parse ${filePath}: ${outcome.error?.message}`);
  }
  return {
    data: outcome.result.data,
    context: { kind: 'file', filePath, fileName: path.basename(filePath) },
    fileId,
    selectableNodes: outcome.result.selectableNodes,
  };
}

export interface AdapterHostOptions {
  /** Updates posted just BEFORE the reply (lands in the bootstrap's pre-render buffer). */
  preReplyUpdates?: (MockResponse | LooseResponse)[];
  /** Outbound message types whose `postMessage` to the parent throws (a broken host channel). */
  rejectTypes?: string[];
  /**
   * Serve the bundle WITHOUT the adapter's `BROWSER_IFRAME_BOOTSTRAP`, so
   * `window.__ExtensionHostPostMessage` is never defined (a missing bridge in an
   * iframe). The rest of the bundle is untouched.
   */
  withoutBridge?: boolean;
}

/** The bundle minus the adapter's bridge script. Fails loudly if its shape changes. */
function stripBridge(bundle: string): string {
  const marker = bundle.indexOf('[browser-bootstrap]');
  const start = marker === -1 ? -1 : bundle.lastIndexOf('<script', marker);
  const end = marker === -1 ? -1 : bundle.indexOf('</script>', marker);
  if (start === -1 || end === -1) {
    throw new Error('cannot find the adapter bridge script in the bundle: update stripBridge');
  }
  return bundle.slice(0, start) + bundle.slice(end + '</script>'.length);
}

/**
 * Open the plugin's real bundle in an iframe of the parent page. Returns the
 * plugin frame and the browser console errors (all frames) seen from now on.
 * The outbox lives in the parent, so `readOutbox(page)` reads it.
 */
export async function openAdapterPlugin(
  page: Page,
  pluginId: string,
  response: MockResponse | LooseResponse,
  options: AdapterHostOptions = {}
): Promise<{ frame: Frame; errors: string[] }> {
  const bundle = options.withoutBridge
    ? stripBridge(await getBundle(pluginId))
    : await getBundle(pluginId);
  const parent = await readFile(PARENT_HTML, 'utf8');
  const errors = collectConsoleErrors(page);
  if (options.rejectTypes?.length) {
    rejectingPages.add(page);
  } else {
    rejectingPages.delete(page);
  }
  const config = {
    pluginId,
    response,
    preReplyUpdates: options.preReplyUpdates ?? [],
    rejectTypes: options.rejectTypes ?? [],
  };
  await page.route('**/__mv__/parent', (route) =>
    route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: parent })
  );
  await page.route('**/__mv__/bundle/*', (route) =>
    route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: bundle })
  );
  await page.route('**/__mv__/config', (route) => route.fulfill({ json: config }));
  // The parent's load event does not wait for the bundle (it is set after a fetch).
  await page.goto('/__mv__/parent');
  const frame = await pluginFrame(page);
  return { frame, errors };
}

/**
 * The plugin iframe, once the adapter bundle has loaded in it. Also use this
 * after `page.reload()`: the old Frame is detached and the new iframe is a new one.
 */
export async function pluginFrame(page: Page): Promise<Frame> {
  // Either the iframe, or the parent page saying it could not set one up.
  const handle = await page.waitForSelector(
    `iframe[name="${PLUGIN_FRAME}"][src], body[data-host-error]`,
    { state: 'attached' }
  );
  const hostError = await handle.getAttribute('data-host-error');
  if (hostError) {
    throw new Error(hostError);
  }
  const frame = await handle.contentFrame();
  if (!frame) {
    throw new Error('adapter plugin frame not found');
  }
  // The `src` attribute is set before the navigation commits. Until then the
  // frame is the initial about:blank, which has already fired `domcontentloaded`,
  // so waiting on the load state alone returns too early and a first `evaluate`
  // can land in a document that is about to be replaced. Wait for the bundle URL.
  await frame.waitForURL(/\/__mv__\/bundle\//, { waitUntil: 'domcontentloaded' });
  return frame;
}

/**
 * Pages opened with `rejectTypes`: parent.html replaced the parent window's
 * `window.postMessage`. Precaution only, see the guard in `postToAdapter`.
 */
const rejectingPages = new WeakSet<Page>();

/** Who posts a framed message. Only the parent is a trusted host. */
export type FramedSender = 'parent' | 'sibling' | 'self';

/** Post `messages` to the plugin frame from `from` (default: the parent, as a host does). */
export async function postToAdapter(
  page: Page,
  messages: unknown[],
  from: FramedSender = 'parent'
): Promise<void> {
  // Precaution, not a known failure. The rejectTypes hook replaces the PARENT
  // window's postMessage, so it only sees messages posted TO the parent and
  // treats every such caller as the bundle frame. The sibling/self paths below
  // post to the plugin frame, so they would work today. Mixed-sender tests stay
  // blocked until someone re-checks the hook.
  if (from !== 'parent' && rejectingPages.has(page)) {
    throw new Error(`cannot post from "${from}" on a page opened with rejectTypes`);
  }
  const frameOf = (name: string): Frame => {
    const frame = page.frame({ name });
    if (!frame) {
      throw new Error(`parent frame "${name}" not found`);
    }
    return frame;
  };
  // The sender is whichever window runs the postMessage call, so each case
  // evaluates in a different frame. One evaluate = one task: a burst stays a burst.
  if (from === 'parent') {
    await page.evaluate((list) => {
      for (const message of list) {
        (window as unknown as { __mvPost(m: unknown): void }).__mvPost(message);
      }
    }, messages);
  } else if (from === 'sibling') {
    await frameOf(SIBLING_FRAME).evaluate(
      (args) => {
        const frames = window.parent.frames as unknown as Record<string, Window>;
        for (const message of args.list) {
          frames[args.name].postMessage(message, '*');
        }
      },
      { name: PLUGIN_FRAME, list: messages }
    );
  } else {
    await frameOf(PLUGIN_FRAME).evaluate((list) => {
      for (const message of list) {
        window.postMessage(message, '*');
      }
    }, messages);
  }
}

/** Push a live `PLUGIN_DATA_UPDATE` from the parent. */
export async function pushAdapterUpdate(
  page: Page,
  response: MockResponse | LooseResponse,
  from: FramedSender = 'parent'
): Promise<void> {
  await postToAdapter(page, [{ type: PLUGIN_DATA_UPDATE, payload: response }], from);
}

/**
 * The messages the parent's channel threw on (`rejectTypes`). They never reach
 * the outbox, so this is the proof the bundle actually tried to send them.
 */
export async function readAdapterRejected(page: Page): Promise<{ type?: string }[]> {
  return page.evaluate(
    () =>
      (window as unknown as { __mockHostRejected?: { type?: string }[] }).__mockHostRejected ?? []
  );
}
