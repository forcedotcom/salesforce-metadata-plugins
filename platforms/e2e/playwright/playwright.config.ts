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
 * file://), specs load a plugin's `index.html`, and a mock host from
 * `platforms/e2e/<seam>/mock-host/` feeds it data over the postMessage contract. The shared
 * suites run on the vscode seam; each seam adds its own few tests. Run: `npm run test:e2e:web` (after a build).
 */
import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PORT) || 8974;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './specs',
  testMatch: '**/*.e2e.ts',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // list = live per-test console output; html = browsable report artifact.
  reporter: [['list'], ['html', { open: 'never', outputFolder: './playwright-report' }]],
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node serve.mjs',
    url: `${baseURL}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
