/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — the synthetic extension-host contract shim.
 *
 * This file encodes the browser postMessage contract that every plugin bundle
 * depends on via `@salesforce/metadata-core-sdk` (`getPluginData` /
 * `onDataUpdate`). Changing it silently would let a real contract drift pass
 * unnoticed, so call out any edit in the PR description. Treat the wire shape
 * below as the contract.
 *
 * Contract (verified against core-sdk HostCommunicationUtils):
 *  - The bundle calls `window.__ExtensionHostPostMessage({ type: 'REQUEST_PLUGIN_DATA' })`
 *    and fails fast (renders nothing, returns null) if that global is absent —
 *    so it must exist BEFORE the bundle runs (page.addInitScript).
 *  - The host replies by dispatching a `message` event carrying
 *    `{ type: 'PLUGIN_DATA_RESPONSE', payload: { data, context, fileId } }`.
 *  - Trust is by `event.source`: at top level the client accepts any source
 *    whose `constructor.name === 'Window'`. Dispatching via `window.postMessage`
 *    from the page itself satisfies that, so no iframe is required here.
 *  - We deliberately do NOT set `window.__ExtensionHostExpectedRenderId` — the
 *    mock host does no render-id gating.
 *  - `context.kind` is `'file'` for the five file-based plugins and `'payload'`
 *    for the payload-only plugin (flowintent).
 */
import type { Page } from '@playwright/test';

/** Source context discriminated union — mirrors core-sdk `PluginDataContext`. */
export type MockContext =
  | { kind: 'file'; filePath: string; fileName: string }
  | { kind: 'payload'; pluginId: string };

/** The `PLUGIN_DATA_RESPONSE.payload` envelope — mirrors `PluginDataResponse`. */
export interface MockResponse {
  data: unknown;
  context: MockContext;
  fileId: string;
  selectableNodes?: unknown[];
}

// Wire message types — must equal core-sdk `WebviewMessageType` string values.
const REQUEST_PLUGIN_DATA = 'REQUEST_PLUGIN_DATA';
const PLUGIN_DATA_RESPONSE = 'PLUGIN_DATA_RESPONSE';
const PLUGIN_DATA_UPDATE = 'PLUGIN_DATA_UPDATE';

/**
 * Install the synthetic host BEFORE the plugin bundle loads. Defines
 * `window.__ExtensionHostPostMessage` and answers `REQUEST_PLUGIN_DATA` with the
 * given response.
 */
export async function installMockHost(page: Page, response: MockResponse): Promise<void> {
  await page.addInitScript(
    (args: { response: MockResponse; request: string; reply: string }) => {
      Object.defineProperty(window, '__ExtensionHostPostMessage', {
        value: (msg: { type?: string }): void => {
          if (msg && msg.type === args.request) {
            window.postMessage({ type: args.reply, payload: args.response }, '*');
          }
        },
        writable: false,
        configurable: true,
      });
    },
    { response, request: REQUEST_PLUGIN_DATA, reply: PLUGIN_DATA_RESPONSE }
  );
}

/**
 * Push a live `PLUGIN_DATA_UPDATE` after the app has rendered. Drives the
 * live-update path (`onDataUpdate`) the same way the host would.
 */
export async function pushDataUpdate(page: Page, response: MockResponse): Promise<void> {
  await page.evaluate(
    (args: { response: MockResponse; update: string }) => {
      window.postMessage({ type: args.update, payload: args.response }, '*');
    },
    { response, update: PLUGIN_DATA_UPDATE }
  );
}
