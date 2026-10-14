/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `contract:changed` label) — the web-adapter seam.
 *
 * Mirrors visualizer-web-adapter: the plugin runs in an iframe on a parent
 * page that plays the host.
 *  - `BROWSER_IFRAME_BOOTSTRAP` — in the plugin frame,
 *    `__ExtensionHostPostMessage` relays to `window.parent` (left out with
 *    `bridge: false`, so `sendToHost`'s own parent fallback has to carry it).
 *  - The parent records what the plugin sends and answers
 *    `REQUEST_PLUGIN_DATA` with `PLUGIN_DATA_RESPONSE`. No `renderId`.
 *  - `platform.css` is the VS Code design system with
 *    `WEB_SCROLLBAR_OVERRIDE_CSS` appended.
 *  - A hidden sibling iframe stands in for an untrusted frame.
 *
 * The plugin frame fills the viewport at (0, 0) with no border, so page mouse
 * coordinates equal the frame's own.
 */
import type { Frame, Page } from '@playwright/test';
import {
  collectConsoleErrors,
  pluginUrl,
  servePlatformStyles,
  vscodePlatformCss,
  PLUGIN_DATA_RESPONSE,
  PLUGIN_DATA_UPDATE,
  REQUEST_PLUGIN_DATA,
  type MockResponse,
} from '../../shared/host-contract.js';

/** Frame names inside the harness page. */
export const PLUGIN_FRAME = 'plugin';
export const SIBLING_FRAME = 'sibling';

/**
 * Copy of the web adapter's `WEB_SCROLLBAR_OVERRIDE_CSS`. Not importable: the
 * constant is internal and the package only exports ".".
 * Mirrors @salesforce/metadata-visualizer-web@1.7.0 src/internal/constants.ts
 * (same rules; comments trimmed). Re-check on a web-adapter bump.
 */
export const WEB_SCROLLBAR_OVERRIDE_CSS = `
/* Web-only platform scrollbar override — appended after the VS Code platform CSS. */
* {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}
*:hover {
  scrollbar-color: rgba(121, 121, 121, 0.5) transparent;
}
::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: transparent;
  border-radius: 10px;
  transition: background 0.2s ease;
}
:hover::-webkit-scrollbar-thumb {
  background: rgba(121, 121, 121, 0.4);
}
::-webkit-scrollbar-thumb:hover {
  background: rgba(100, 100, 100, 0.7);
}
`.trim();

function harnessHtml(pluginId: string, response: MockResponse): string {
  // `<` is escaped so the JSON can't close the inline <script>.
  const payload = JSON.stringify(response).replace(/</g, '\\u003c');
  return `<!doctype html>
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
    <iframe name="${PLUGIN_FRAME}" src="${pluginUrl(pluginId)}" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>
    <iframe name="${SIBLING_FRAME}" srcdoc="<!doctype html><title>sibling</title>" style="position:fixed;width:0;height:0;border:0;visibility:hidden"></iframe>
  </body>
</html>`;
}

/**
 * Open the plugin inside the harness. Returns the plugin frame and the
 * browser console errors (all frames) seen from now on. The outbox lives in
 * the parent, so `readOutbox(page)` reads it.
 */
export async function openFramedPlugin(
  page: Page,
  pluginId: string,
  response: MockResponse,
  options: { bridge?: boolean } = {}
): Promise<{ frame: Frame; errors: string[] }> {
  const errors = collectConsoleErrors(page);
  await servePlatformStyles(page, `${await vscodePlatformCss()}\n${WEB_SCROLLBAR_OVERRIDE_CSS}`);
  const harnessPath = `/__harness__/${pluginId}.html`;
  const html = harnessHtml(pluginId, response);
  await page.route(`**${harnessPath}`, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })
  );
  if (options.bridge !== false) {
    // Mirrors @salesforce/metadata-visualizer-web@1.7.0 `BROWSER_IFRAME_BOOTSTRAP`
    // (src/internal/constants.ts). Re-check on a web-adapter bump.
    await page.addInitScript((frameName: string) => {
      if (window.parent !== window && window.name === frameName) {
        Object.defineProperty(window, '__ExtensionHostPostMessage', {
          value: (msg: unknown): void => window.parent.postMessage(msg, '*'),
          writable: false,
          configurable: false,
        });
      }
    }, PLUGIN_FRAME);
  }
  // The parent's load event waits for its iframes, so the frame exists now.
  await page.goto(harnessPath);
  const frame = page.frame({ name: PLUGIN_FRAME });
  if (!frame) {
    throw new Error('harness plugin frame not found');
  }
  return { frame, errors };
}

/** Who posts a framed message. Only the parent is a trusted host. */
export type FramedSender = 'parent' | 'sibling' | 'self';

/** Post a `PLUGIN_DATA_UPDATE` to the plugin frame from `from` (default: the parent). */
export async function pushFramedUpdate(
  page: Page,
  response: MockResponse,
  from: FramedSender = 'parent'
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
