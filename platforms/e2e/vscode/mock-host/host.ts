/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `contract:changed` label) — the VS Code seam.
 *
 * Mirrors salesforce-metadata-visualizer@466ba44
 * packages/visualizer-vscode-ext/src/visualization/webview/vscodeHostApiBootstrap.ts
 * (re-check when that file changes): the plugin is the
 * top-level page. `__ExtensionHostPostMessage` is defined on the page before
 * the bundle runs, replies are posted into the same window, and
 * `__ExtensionHostExpectedRenderId` turns on render correlation. Like the real
 * bridge, every outbound message is cloned and stamped with that id before it
 * is recorded (the VS Code engine rejects messages without it). The platform
 * stylesheet is core-sdk's VS Code design system.
 *
 * This is the primary seam: the shared suites run here.
 */
import type { Page } from '@playwright/test';
import {
  collectConsoleErrors,
  pluginUrl,
  servePlatformStyles,
  vscodePlatformCss,
  PLUGIN_DATA_RESPONSE,
  PLUGIN_DATA_UPDATE,
  REQUEST_PLUGIN_DATA,
  type LooseResponse,
  type MockResponse,
} from '../../shared/host-contract.js';

export interface MockHostOptions {
  /**
   * How the host answers `REQUEST_PLUGIN_DATA`:
   *  - `'reply'` (default) — post `PLUGIN_DATA_RESPONSE` with the response.
   *  - `'silent'` — never answer (drives `getPluginData`'s 5 s timeout).
   *  - `'absent'` — install no `__ExtensionHostPostMessage` at all.
   */
  mode?: 'reply' | 'silent' | 'absent';
  /**
   * Installs `window.__ExtensionHostExpectedRenderId` (VS Code's render
   * correlation), read-only like the real bootstrap.
   */
  expectedRenderId?: string;
  /** `renderId` stamped on the reply. Defaults to `expectedRenderId`. */
  replyRenderId?: string;
  /** Updates posted just BEFORE the reply — lands in the bootstrap's pre-render buffer. */
  preReplyUpdates?: (MockResponse | LooseResponse)[];
  /** Outbound message types the bridge throws on (a broken host channel). */
  rejectTypes?: string[];
}

/**
 * Install the host BEFORE the plugin bundle loads. Defines
 * `window.__ExtensionHostPostMessage`, records every outbound message, and
 * answers `REQUEST_PLUGIN_DATA` per `options.mode`.
 */
async function installMockHost(
  page: Page,
  response: MockResponse | LooseResponse,
  options: MockHostOptions
): Promise<void> {
  await page.addInitScript(
    (args: {
      response: MockResponse | LooseResponse;
      options: MockHostOptions;
      types: { request: string; reply: string; update: string };
    }) => {
      const { response, options, types } = args;
      const w = window as unknown as Record<string, unknown>;
      const outbox: unknown[] = [];
      const rejected: unknown[] = [];
      w.__mockHostOutbox = outbox;
      w.__mockHostRejected = rejected;
      const expected = options.expectedRenderId;
      if (expected !== undefined) {
        // Read-only, like the real bootstrap: the bundle can't rewrite it.
        Object.defineProperty(window, '__ExtensionHostExpectedRenderId', {
          value: expected,
          writable: false,
          configurable: false,
        });
      }
      if (options.mode === 'absent') {
        return;
      }
      const renderId = options.replyRenderId ?? expected;
      const stamp = (type: string, payload: unknown): Record<string, unknown> =>
        renderId === undefined ? { type, payload } : { type, payload, renderId };
      Object.defineProperty(window, '__ExtensionHostPostMessage', {
        value: (msg: { type?: string }): void => {
          // Snapshot: the bundle may mutate the object after handing it off.
          // `undefined` has no JSON form, so it is kept as is.
          const copy: unknown = msg === undefined ? msg : JSON.parse(JSON.stringify(msg));
          // Stamp the active render id on objects, as the real bridge does.
          const snapshot: unknown =
            expected !== undefined && copy !== null && typeof copy === 'object'
              ? { ...(copy as object), renderId: expected }
              : copy;
          if (msg && options.rejectTypes?.includes(msg.type ?? '')) {
            rejected.push(snapshot);
            throw new Error(`mock host rejected ${msg.type}`);
          }
          outbox.push(snapshot);
          if (msg && msg.type === types.request && options.mode !== 'silent') {
            for (const update of options.preReplyUpdates ?? []) {
              window.postMessage(stamp(types.update, update), '*');
            }
            window.postMessage(stamp(types.reply, response), '*');
          }
        },
        writable: false,
        configurable: false,
      });
    },
    {
      response,
      options,
      types: {
        request: REQUEST_PLUGIN_DATA,
        reply: PLUGIN_DATA_RESPONSE,
        update: PLUGIN_DATA_UPDATE,
      },
    }
  );
}

/**
 * Install the host with `response`, open the plugin's built UI as the top
 * page, and return the browser console errors seen from now on.
 */
export async function openPlugin(
  page: Page,
  pluginId: string,
  response: MockResponse | LooseResponse,
  options: MockHostOptions = {}
): Promise<string[]> {
  const errors = collectConsoleErrors(page);
  await servePlatformStyles(page, await vscodePlatformCss());
  await installMockHost(page, response, options);
  await page.goto(pluginUrl(pluginId));
  return errors;
}

/**
 * The messages the bridge threw on (`rejectTypes`). They never reach the
 * outbox, so this is the proof the bundle actually tried to send them.
 */
export async function readRejected(page: Page): Promise<{ type?: string }[]> {
  return page.evaluate(
    () =>
      (window as unknown as { __mockHostRejected?: { type?: string }[] }).__mockHostRejected ?? []
  );
}

/** Push a live `PLUGIN_DATA_UPDATE`, the way the host would. */
export async function pushDataUpdate(
  page: Page,
  response: MockResponse | LooseResponse,
  options: { renderId?: string } = {}
): Promise<void> {
  await postToPage(page, { type: PLUGIN_DATA_UPDATE, payload: response, ...options });
}

/** Post raw messages to the page, all in one task (junk, late replies, bursts). */
export async function postToPage(page: Page, ...messages: unknown[]): Promise<void> {
  await page.evaluate((list) => {
    for (const msg of list) {
      window.postMessage(msg, '*');
    }
  }, messages);
}
