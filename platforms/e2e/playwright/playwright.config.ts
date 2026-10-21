/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Playwright config for the per-plugin web e2e suite (render, guard, bootstrap,
 * live update, vibe-edit).
 *
 * Each plugin builds a self-booting UI to `dist/plugins/<id>/ui/index.html`.
 * `serve.mjs` serves `dist/` over HTTP (Chromium blocks ES modules over
 * file://). The host is the visualizer repo's web adapter, from the checkout
 * named by `E2E_HOST_DIR` (prepared with THIS checkout's plugins; see
 * `setup/host-dir.ts`, whose globalSetup fails with instructions when it is not).
 * Specs load the adapter's bundle for a plugin into a thin parent page
 * (`helpers/`) that feeds it data over the postMessage contract. A small mock seam
 * (`platforms/e2e/playwright/mock-seam/`) covers what the adapter cannot produce.
 * Run: `E2E_HOST_DIR=<host> npm run test:e2e:web` (after a build).
 *
 * Generated files stay out of the repo: results and the HTML report go to a
 * work dir under the OS temp dir, which the cleanup reporter removes on exit,
 * locally and in CI alike. `E2E_KEEP_ARTIFACTS=1` keeps it (`setup/workdir.ts`).
 */
import { defineConfig, devices } from '@playwright/test';
import { outputDir, reportDir } from './setup/workdir.js';

// Port: serve.mjs binds a free port, or the one you pick with
// `E2E_SERVE_PORT=9000 npm run test:e2e:web`, and prints it.
// webServer.wait captures it into E2E_PORT before workers start, so each
// worker's load of this config sees it. 127.0.0.1, not localhost: the server
// binds IPv4 loopback only, and localhost can resolve to ::1 first.
const baseURL = process.env.E2E_PORT ? `http://127.0.0.1:${process.env.E2E_PORT}` : undefined;

export default defineConfig({
  testDir: './specs',
  testMatch: '**/*.e2e.ts',
  // Fails fast unless E2E_HOST_DIR is a visualizer checkout built with THIS checkout's plugins.
  globalSetup: './setup/host-dir.ts',
  outputDir: outputDir(),
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // list = live per-test console output; html = browsable report artifact.
  // The cleanup reporter must stay last: it removes the work dir (report included) on exit.
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: reportDir() }],
    ['./setup/cleanup-reporter.ts'],
  ],
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node serve.mjs',
    wait: { stdout: /listening on port (?<e2e_port>\d+)/ },
    // WARNING: keep this false. Reusing a server already on the port (e.g. a
    // stale serve.mjs from another worktree) tests THAT checkout's dist/, not
    // this one: false passes or confusing failures. Each run starts its own
    // server on its own port, and Playwright stops it when the run ends.
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
