/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * The VS Code (Electron) driver: launches VS Code once per worker and gives
 * specs a few helpers on top of Playwright.
 *
 * The plugin UI lives two iframes deep inside the workbench page:
 *   workbench page > iframe.webview.ready (VS Code's webview host)
 *                  > iframe#active-frame  (the extension's HTML, CSP applied)
 * `pluginFrame` walks that chain with `frameLocator`, so assertions on it
 * auto-retry like any other locator.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  _electron as electron,
  expect,
  test as base,
  type ElectronApplication,
  type FrameLocator,
  type Page,
} from '@playwright/test';
import { USER_DATA_DIR_PREFIX } from '../setup/socket-path.js';
import { PAYLOAD_CALLER_DIR, USER_SETTINGS, cleanEnv, readState } from '../setup/state.js';
import { classifyConsoleError } from './console-errors.js';

export { expect };

const MOD = process.platform === 'darwin' ? 'Meta' : 'Control';

/** A running VS Code. */
export interface VSCode {
  app: ElectronApplication;
  /** The workbench window. */
  window: Page;
  /** Absolute path of the temp workspace (`sfdx-project.json` + `force-app/main/default/...`). */
  workspaceDir: string;
  /** Webview and page errors seen since launch, minus the workbench's own noise (see `collectErrors`). */
  errors: string[];
}

/** The plugin's own page: inside VS Code's webview host frame, then the extension frame. */
export function pluginFrame(window: Page): FrameLocator {
  return window.frameLocator('iframe.webview.ready').frameLocator('#active-frame');
}

/** Run a command from the palette by its title, e.g. `Visualization: Visualize`. */
export async function runCommand(window: Page, title: string): Promise<void> {
  await window.keyboard.press('F1');
  const input = window.locator('.quick-input-widget .quick-input-box input');
  await expect(input).toBeVisible();
  await input.fill(`>${title}`);
  // Click the row, do not press Enter: Enter runs the TOP row, and the fuzzy
  // filter can rank another command first (`Visualization: List Visualizer
  // Plugins` outranks `Visualization: Visualize`).
  const row = window.locator('.quick-input-list .monaco-list-row', { hasText: title }).first();
  await expect(row).toBeVisible();
  await row.click();
  await expect(window.locator('.quick-input-widget')).toBeHidden();
}

/** Open a workspace file in an editor with Quick Open. `relativePath` is from the workspace root. */
export async function openFile(window: Page, relativePath: string): Promise<void> {
  await window.keyboard.press(`${MOD}+P`);
  const input = window.locator('.quick-input-widget .quick-input-box input');
  await expect(input).toBeVisible();
  await input.fill(relativePath);
  const name = path.posix.basename(relativePath);
  // The list filters as you type: press Enter only once the top row is the file,
  // or Enter opens whatever matched a moment earlier.
  await expect(window.locator('.quick-input-list .monaco-list-row').first()).toContainText(name);
  await window.keyboard.press('Enter');
  await expect(window.locator(`.tab[data-resource-name="${name}"]`)).toBeVisible();
}

/**
 * Click the "Visualize" button in the editor title bar. It shows only once the
 * extension has activated and the active file has a visualization, so waiting
 * for it doubles as the wait for activation.
 */
export async function clickVisualize(window: Page): Promise<void> {
  const button = visualizeButton(window);
  await expect(button).toBeVisible({ timeout: 90_000 });
  await button.click();
}

/**
 * Run `Visualization: Visualize` from the command palette. The palette lists it
 * under the same context key as the button, so wait for the button first: that
 * is the wait for activation.
 */
export async function visualizeFromPalette(window: Page): Promise<void> {
  await expect(visualizeButton(window)).toBeVisible({ timeout: 90_000 });
  await runCommand(window, 'Visualization: Visualize');
}

function visualizeButton(window: Page) {
  return window.getByRole('button', { name: 'Visualize', exact: true });
}

/** Close every editor and group, including the locked group the visualizer opens. */
export async function closeAllEditors(window: Page): Promise<void> {
  await runCommand(window, 'View: Close All Editor Groups');
  await expect(window.locator('.tab')).toHaveCount(0);
}

/**
 * Wait until the webview iframes of the closed editors are gone, so a late
 * error from the old webview cannot land in the next test's error baseline.
 * Best effort: a timeout only warns.
 */
export async function waitForWebviewsGone(window: Page, timeout = 5_000): Promise<void> {
  try {
    await expect(window.locator('iframe.webview')).toHaveCount(0, { timeout });
  } catch (error) {
    console.warn(`[vscode-e2e] webview iframes still present after closing editors: ${error}`);
  }
}

/**
 * Errors from the webview or the page. VS Code logs plenty of its own console
 * errors (extension host, services), all from `vscode-file://` scripts, so
 * those do not count. What counts: uncaught exceptions in any frame, and
 * console errors from anywhere else (the webview's scripts).
 *
 * Console errors with an EMPTY source URL do not count; each is logged with
 * `console.warn`. Known trade-off: inline webview scripts and CSP violations
 * from inline code also have an empty URL, so this gate does not catch them.
 * The plugin UI bundle loads as an external script, so its own errors carry a
 * URL, and uncaught exceptions arrive as `pageerror` and still count.
 */
function collectErrors(window: Page): string[] {
  const errors: string[] = [];
  window.on('console', (message) => {
    const info = { type: message.type(), url: message.location().url, text: message.text() };
    const verdict = classifyConsoleError(info);
    if (verdict === 'count') {
      errors.push(info.text);
    } else if (verdict === 'ignored-empty-url') {
      console.warn(`[vscode-e2e] ignored console error with no source location: ${info.text}`);
    }
  });
  window.on('pageerror', (error) => {
    if (!thrownByWebviewShell(error)) {
      errors.push(`pageerror: ${error.stack ?? error.message}`);
    }
  });
  return errors;
}

/**
 * VS Code's own webview shell (`vscode-webview://<id>/index.html`) hosts the
 * extension's page (`fake.html`, the `#active-frame`). The shell sometimes
 * throws while frames swap (`hookupOnLoadHandlers`: "Found unexpected null").
 * That is VS Code's error, not the plugin's: drop it when the top stack frame
 * is the shell. Errors from the extension's page still count.
 */
function thrownByWebviewShell(error: Error): boolean {
  const top = error.stack?.split('\n').find((line) => line.trim().startsWith('at '));
  return top !== undefined && /vscode-webview:\/\/[^/]+\/index\.html\?/.test(top);
}

async function launchVSCode(): Promise<VSCode> {
  const state = readState();
  // A fresh profile per launch (a retry gets a new worker, so a new launch).
  const userDataDir = mkdtempSync(path.join(state.root, USER_DATA_DIR_PREFIX));
  mkdirSync(path.join(userDataDir, 'User'), { recursive: true });
  writeFileSync(
    path.join(userDataDir, 'User', 'settings.json'),
    JSON.stringify(USER_SETTINGS, null, 2)
  );

  const args = [
    `--user-data-dir=${userDataDir}`,
    `--extensions-dir=${state.extensionsDir}`,
    '--disable-workspace-trust',
    '--skip-welcome',
    '--skip-release-notes',
    '--disable-updates',
    '--disable-telemetry',
    '--disable-gpu',
    '--new-window',
    // Loaded from source, next to the installed extensions.
    `--extensionDevelopmentPath=${PAYLOAD_CALLER_DIR}`,
  ];
  // GitHub's Linux runners have no usable setuid sandbox, and a tiny /dev/shm.
  if (process.platform === 'linux') {
    args.push('--no-sandbox', '--disable-dev-shm-usage');
  }
  args.push(state.workspaceDir);

  const app = await electron.launch({
    executablePath: state.executablePath,
    args,
    env: cleanEnv(),
    timeout: 60_000,
  });
  try {
    const window = await app.firstWindow();
    const errors = collectErrors(window);
    await app.evaluate(({ BrowserWindow }) => {
      // Wide enough that the editor title buttons are not folded into "...".
      BrowserWindow.getAllWindows()[0]?.setSize(1500, 950);
    });
    await window.locator('.monaco-workbench').waitFor();
    await window.bringToFront();
    return { app, window, workspaceDir: state.workspaceDir, errors };
  } catch (error) {
    // The worker fixture's try/finally has not started yet: close VS Code here.
    await app.close().catch(() => undefined);
    throw error;
  }
}

export const test = base.extend<{ cleanSlate: void }, { vscode: VSCode }>({
  // One VS Code per worker, and there is one worker.
  vscode: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      const vscode = await launchVSCode();
      try {
        await vscode.app.context().tracing.start({ screenshots: true, snapshots: true });
        await use(vscode);
      } finally {
        // Close VS Code even when a test failed, so no window is left behind.
        await vscode.app.close();
      }
    },
    { scope: 'worker', timeout: 120_000 },
  ],

  // Around each test: trace it, then fail it on a webview error, keep a
  // screenshot and trace of a failure, and close all editors so the next test
  // starts from an empty workbench.
  cleanSlate: [
    async ({ vscode }, use, testInfo) => {
      const tracing = vscode.app.context().tracing;
      const errorsBefore = vscode.errors.length;
      await tracing.startChunk({ title: testInfo.title });
      let threw = true; // cleared once the gate passed
      try {
        await use();
        // Error gate: the test body ran, but the webview may have logged an error.
        expect(vscode.errors.slice(errorsBefore), 'webview or page errors').toEqual([]);
        threw = false;
      } finally {
        const failed = threw || testInfo.status !== testInfo.expectedStatus;
        const trace = testInfo.outputPath('trace.zip');
        await tracing.stopChunk(failed ? { path: trace } : undefined);
        if (failed) {
          await testInfo.attach('trace', { path: trace, contentType: 'application/zip' });
          await testInfo.attach('window', {
            body: await vscode.window.screenshot(),
            contentType: 'image/png',
          });
        }
        // Best effort. If this throws inside `finally`, it would replace the
        // test's own failure (or the error gate above) with a cleanup error.
        try {
          await closeAllEditors(vscode.window);
          // Why: the old webview can still log after its editor closed; the next test's error baseline must start after teardown.
          await waitForWebviewsGone(vscode.window);
        } catch (error) {
          console.warn(`[vscode-e2e] could not close editors after "${testInfo.title}": ${error}`);
        }
      }
    },
    { auto: true },
  ],
});
