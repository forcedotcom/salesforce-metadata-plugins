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
 * `onDataUpdate` / `sendToHost`). Changing it silently would let a real
 * contract drift pass unnoticed, so call out any edit in the PR description.
 * Treat the wire shape below as the contract.
 *
 * Contract (verified against core-sdk HostCommunicationUtils):
 *  - The bundle calls `window.__ExtensionHostPostMessage({ type: 'REQUEST_PLUGIN_DATA' })`
 *    and fails fast (renders nothing, returns null) if that global is absent —
 *    so it must exist BEFORE the bundle runs (page.addInitScript).
 *  - The host replies by dispatching a `message` event carrying
 *    `{ type: 'PLUGIN_DATA_RESPONSE', payload: { data, context, fileId } }`.
 *  - Trust is by `event.source`: at top level the client accepts any source
 *    whose `constructor.name === 'Window'`; inside an iframe only
 *    `window.parent`. Dispatching via `window.postMessage` from the page itself
 *    satisfies the top-level rule; the framed harness below covers the other.
 *  - Render correlation: when `window.__ExtensionHostExpectedRenderId` is set,
 *    only messages whose `renderId` equals it are accepted. Off by default.
 *  - Everything the bundle sends (`REQUEST_PLUGIN_DATA`, `PLUGIN_ERROR`,
 *    `SUBMIT_EDIT`) lands in `window.__mockHostOutbox` for assertions.
 *  - `context.kind` is `'file'` for the five file-based plugins and `'payload'`
 *    for the payload-only plugin (flowintent).
 */
import type { Frame, Page } from '@playwright/test';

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

/**
 * An envelope a buggy or legacy host might send (missing fields, no `kind`,
 * `null`). Only failure-path tests use it; the happy path stays on MockResponse.
 */
export type LooseResponse = { [key: string]: unknown } | null;

/** One message the bundle sent to the host. */
export interface OutboundMessage {
  type: string;
  payload?: unknown;
}

export interface MockHostOptions {
  /**
   * How the host answers `REQUEST_PLUGIN_DATA`:
   *  - `'reply'` (default) — post `PLUGIN_DATA_RESPONSE` with the response.
   *  - `'silent'` — never answer (drives `getPluginData`'s 5 s timeout).
   *  - `'absent'` — install no `__ExtensionHostPostMessage` at all.
   */
  mode?: 'reply' | 'silent' | 'absent';
  /** Installs `window.__ExtensionHostExpectedRenderId` (VS Code's render correlation). */
  expectedRenderId?: string;
  /** `renderId` stamped on the reply. Defaults to `expectedRenderId`. */
  replyRenderId?: string;
  /** Updates posted just BEFORE the reply — lands in the bootstrap's pre-render buffer. */
  preReplyUpdates?: (MockResponse | LooseResponse)[];
  /** Outbound message types the bridge throws on (a broken host channel). */
  rejectTypes?: string[];
}

// Wire message types — must equal core-sdk `WebviewMessageType` string values.
export const REQUEST_PLUGIN_DATA = 'REQUEST_PLUGIN_DATA';
export const PLUGIN_DATA_RESPONSE = 'PLUGIN_DATA_RESPONSE';
export const PLUGIN_DATA_UPDATE = 'PLUGIN_DATA_UPDATE';
export const PLUGIN_ERROR = 'PLUGIN_ERROR';
export const SUBMIT_EDIT = 'SUBMIT_EDIT';

/**
 * Install the synthetic host BEFORE the plugin bundle loads. Defines
 * `window.__ExtensionHostPostMessage`, records every outbound message, and
 * answers `REQUEST_PLUGIN_DATA` per `options.mode`.
 */
export async function installMockHost(
  page: Page,
  response: MockResponse | LooseResponse,
  options: MockHostOptions = {}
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
      w.__mockHostOutbox = outbox;
      if (options.expectedRenderId !== undefined) {
        w.__ExtensionHostExpectedRenderId = options.expectedRenderId;
      }
      if (options.mode === 'absent') {
        return;
      }
      const renderId = options.replyRenderId ?? options.expectedRenderId;
      const stamp = (type: string, payload: unknown): Record<string, unknown> =>
        renderId === undefined ? { type, payload } : { type, payload, renderId };
      Object.defineProperty(window, '__ExtensionHostPostMessage', {
        value: (msg: { type?: string }): void => {
          if (msg && options.rejectTypes?.includes(msg.type ?? '')) {
            throw new Error(`mock host rejected ${msg.type}`);
          }
          // Snapshot: the bundle may mutate the object after handing it off.
          outbox.push(JSON.parse(JSON.stringify(msg)));
          if (msg && msg.type === types.request && options.mode !== 'silent') {
            for (const update of options.preReplyUpdates ?? []) {
              window.postMessage(stamp(types.update, update), '*');
            }
            window.postMessage(stamp(types.reply, response), '*');
          }
        },
        writable: false,
        configurable: true,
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
 * Push a live `PLUGIN_DATA_UPDATE` after the app has rendered. Drives the
 * live-update path (`onDataUpdate`) the same way the host would.
 */
export async function pushDataUpdate(
  page: Page,
  response: MockResponse | LooseResponse,
  options: { renderId?: string } = {}
): Promise<void> {
  await postToPage(page, { type: PLUGIN_DATA_UPDATE, payload: response, ...options });
}

/** Post any raw message to the page (unrelated types, late responses, junk). */
export async function postToPage(page: Page, message: unknown): Promise<void> {
  await page.evaluate((msg) => {
    window.postMessage(msg, '*');
  }, message);
}

/** Everything the bundle has sent to the host so far, oldest first. */
export async function readOutbox(page: Page | Frame): Promise<OutboundMessage[]> {
  return page.evaluate(
    () =>
      ((window as unknown as Record<string, unknown>).__mockHostOutbox ?? []) as OutboundMessage[]
  );
}

// ---------------------------------------------------------------------------
// Framed harness — the plugin inside an iframe, like a real webview host.
// ---------------------------------------------------------------------------

/** Frame names inside the harness page. */
export const PLUGIN_FRAME = 'plugin';
export const SIBLING_FRAME = 'sibling';

/**
 * Serve a same-origin harness page that hosts the plugin in an iframe and plays
 * the parent host: it answers the plugin's requests and records what the
 * plugin sends. A second, empty sibling iframe stands in for an untrusted
 * frame. Returns the harness URL to `page.goto`.
 *
 * In the plugin frame, `__ExtensionHostPostMessage` relays to `window.parent`
 * (unless `bridge: false`, where the bundle's own `window.parent` fallback in
 * `sendToHost` has to carry error reports).
 */
export async function installFramedMockHost(
  page: Page,
  pluginId: string,
  response: MockResponse,
  options: { bridge?: boolean } = {}
): Promise<string> {
  const harnessPath = `/__harness__/${pluginId}.html`;
  // `<` is escaped so the JSON can't close the inline <script>.
  const payload = JSON.stringify(response).replace(/</g, '\\u003c');
  const html = `<!doctype html>
<html>
  <body style="margin:0">
    <script>
      window.__mockHostOutbox = [];
      window.addEventListener('message', (event) => {
        const plugin = document.querySelector('iframe[name="${PLUGIN_FRAME}"]').contentWindow;
        if (event.source !== plugin) return;
        window.__mockHostOutbox.push(event.data);
        if (event.data && event.data.type === '${REQUEST_PLUGIN_DATA}') {
          plugin.postMessage({ type: '${PLUGIN_DATA_RESPONSE}', payload: ${payload} }, '*');
        }
      });
    </script>
    <iframe name="${PLUGIN_FRAME}" src="/plugins/${pluginId}/ui/index.html" style="width:1200px;height:760px;border:0"></iframe>
    <iframe name="${SIBLING_FRAME}" srcdoc="<!doctype html><title>sibling</title>" style="width:10px;height:10px;border:0"></iframe>
  </body>
</html>`;
  await page.route(`**${harnessPath}`, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: html })
  );
  if (options.bridge !== false) {
    await page.addInitScript((frameName: string) => {
      if (window.parent !== window && window.name === frameName) {
        Object.defineProperty(window, '__ExtensionHostPostMessage', {
          value: (msg: unknown): void => window.parent.postMessage(msg, '*'),
          writable: false,
          configurable: true,
        });
      }
    }, PLUGIN_FRAME);
  }
  return harnessPath;
}

/** Who posts a framed-mode message. Only the parent is a trusted host. */
export type FramedSender = 'parent' | 'sibling' | 'self';

/** Post a `PLUGIN_DATA_UPDATE` to the plugin frame from `from`. */
export async function pushFramedUpdate(
  page: Page,
  response: MockResponse,
  from: FramedSender
): Promise<void> {
  const message = { type: PLUGIN_DATA_UPDATE, payload: response };
  const frameOf = (name: string): Frame => {
    const frame = page.frame({ name });
    if (!frame) {
      throw new Error(`harness frame "${name}" not found`);
    }
    return frame;
  };
  // The sender is whichever window runs the postMessage call, so each case
  // evaluates in a different frame.
  if (from === 'parent') {
    await page.evaluate(
      (args) => {
        const frame = document.querySelector<HTMLIFrameElement>(`iframe[name="${args.name}"]`);
        frame?.contentWindow?.postMessage(args.message, '*');
      },
      { name: PLUGIN_FRAME, message }
    );
  } else if (from === 'sibling') {
    await frameOf(SIBLING_FRAME).evaluate(
      (args) => {
        const frames = window.parent.frames as unknown as Record<string, Window>;
        frames[args.name].postMessage(args.message, '*');
      },
      { name: PLUGIN_FRAME, message }
    );
  } else {
    await frameOf(PLUGIN_FRAME).evaluate((msg) => window.postMessage(msg, '*'), message);
  }
}
