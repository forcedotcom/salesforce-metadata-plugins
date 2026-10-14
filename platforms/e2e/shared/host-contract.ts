/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `contract:changed` label) — the host contract both seams share.
 *
 * Every plugin bundle talks to its host through core-sdk
 * (`getPluginData` / `onDataUpdate` / `sendToHost`). The wire shape is the
 * same on every host; only how the bridge is wired differs. Each seam's
 * environment lives in its own folder:
 *
 *  - `vscode/mock-host/` — the plugin is the top-level page, like a VS Code webview.
 *    The bridge is defined on the page; replies are posted into the same
 *    window; render correlation (`renderId`) is on offer.
 *  - `web/mock-host/` — the plugin runs in an iframe, like the web adapter. The bridge
 *    relays to `window.parent`; the parent window is the host.
 *
 * Both hosts load the same bundle, and only core-sdk branches on the seam
 * (`sendToHost`'s parent fallback, the trust check, `renderId`). So the
 * shared suites run once, on the vscode seam. Each host folder adds a small
 * `mock-host/suite.ts` for what only that seam does.
 *
 * Contract (verified against core-sdk HostCommunicationUtils):
 *  - The bundle calls `window.__ExtensionHostPostMessage({ type: 'REQUEST_PLUGIN_DATA' })`
 *    and fails fast if that global is absent, so it must exist before the
 *    bundle runs (page.addInitScript).
 *  - The host replies with `{ type: 'PLUGIN_DATA_RESPONSE', payload: { data, context, fileId } }`.
 *  - Trust is by `event.source`: at top level any `Window` source; inside an
 *    iframe only `window.parent`. A `null` source (native bridges) is always
 *    trusted. No origin check.
 *  - Everything the bundle sends lands in the host window's `__mockHostOutbox`.
 *  - `context.kind` is `'file'` for the five file-based plugins and `'payload'`
 *    for the payload-only plugin (flowintent).
 */
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Page } from '@playwright/test';
// Type-only: binds this copy to core-sdk at compile time, so a contract change
// fails the e2e typecheck. Nothing from core-sdk loads at runtime here.
import type {
  PluginDataContext,
  PluginDataResponse,
  WebviewMessage,
  WebviewMessageType,
} from '@salesforce/metadata-core-sdk';

/** Source context discriminated union — core-sdk `PluginDataContext`. */
export type MockContext = PluginDataContext;

/** The `PLUGIN_DATA_RESPONSE.payload` envelope — core-sdk `PluginDataResponse`. */
export type MockResponse = PluginDataResponse;

/**
 * An envelope a buggy or legacy host might send (missing fields, no `kind`,
 * `null`). Only failure-path tests use it; the happy path stays on MockResponse.
 */
export type LooseResponse = { [key: string]: unknown } | null;

/** One message the bundle sent to the host — core-sdk `WebviewMessage`. */
export type OutboundMessage = WebviewMessage;

// Wire message types — typed as core-sdk `WebviewMessageType` values, so a
// rename there fails the typecheck here.
type Wire = typeof WebviewMessageType;
export const REQUEST_PLUGIN_DATA: Wire['REQUEST_PLUGIN_DATA'] = 'REQUEST_PLUGIN_DATA';
export const PLUGIN_DATA_RESPONSE: Wire['PLUGIN_DATA_RESPONSE'] = 'PLUGIN_DATA_RESPONSE';
export const PLUGIN_DATA_UPDATE: Wire['PLUGIN_DATA_UPDATE'] = 'PLUGIN_DATA_UPDATE';
export const PLUGIN_ERROR: Wire['PLUGIN_ERROR'] = 'PLUGIN_ERROR';
export const SUBMIT_EDIT: Wire['SUBMIT_EDIT'] = 'SUBMIT_EDIT';

/** The built UI of one plugin, as served by `serve.mjs`. */
export function pluginUrl(pluginId: string): string {
  return `/plugins/${pluginId}/ui/index.html`;
}

/**
 * Browser noise that says nothing about the plugin: Chromium reports a benign
 * ResizeObserver loop (React Flow under load) as a page error, and may ask for
 * a favicon the server doesn't have. Kept narrow: any other error still counts.
 */
const RESIZE_LOOP =
  /^ResizeObserver loop (completed with undelivered notifications|limit exceeded)/;
const isNoise = (text: string, url = '') =>
  RESIZE_LOOP.test(text) ||
  (text.startsWith('Failed to load resource') && /\/favicon\.ico$/.test(url));

/**
 * Collect browser console errors (all frames) and uncaught page exceptions
 * from now on, minus that noise.
 */
export function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && !isNoise(message.text(), message.location().url)) {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (err) => {
    if (!isNoise(err.message)) {
      errors.push(`pageerror: ${err.message}`);
    }
  });
  return errors;
}

/**
 * core-sdk's default design-system sheet. Every built index.html links
 * `@dist/design-system/platform.css` (see vite.config.ts); both real hosts
 * serve this file there. It defines the `--mv-*` tokens.
 */
export async function vscodePlatformCss(): Promise<string> {
  const file = path.join(
    path.dirname(
      createRequire(import.meta.url).resolve('@salesforce/metadata-core-sdk/design-system')
    ),
    'vscode-design-system.css'
  );
  return readFile(file, 'utf8');
}

/** Serve `body` as the platform stylesheet. */
export async function servePlatformStyles(page: Page, body: string): Promise<void> {
  await page.route('**/@dist/design-system/platform.css', (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body })
  );
}

/**
 * Read the outbox kept in the host page's window. Throws if there is none, so
 * a check against the wrong window (e.g. the plugin frame, whose outbox lives
 * in the parent) fails instead of reading as "nothing sent".
 */
export async function readOutbox(page: Page): Promise<OutboundMessage[]> {
  const outbox = await page.evaluate(
    () => (window as unknown as Record<string, unknown>).__mockHostOutbox
  );
  if (!Array.isArray(outbox)) {
    throw new Error('no mock host outbox in this window; read it from the host page');
  }
  return outbox as OutboundMessage[];
}
