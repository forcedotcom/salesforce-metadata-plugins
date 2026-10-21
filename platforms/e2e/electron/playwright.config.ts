/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Playwright config for the VS Code (Electron) lane.
 *
 * Real VS Code, the real Metadata Visualizer extension (a VSIX built with this
 * checkout's plugins, given by `E2E_VSIX`) and the real
 * `salesforce.salesforcedx-vscode-core`. `setup/global-setup.ts` prepares all
 * of that once; `support/vscode.ts` launches VS Code once per worker, and there
 * is one worker, so the whole run shares one window.
 * Run: `E2E_VSIX=<path to .vsix> npm run test:e2e:vscode`.
 *
 * Display: VS Code is a real window. Locally you see it. In CI it runs under
 * `xvfb-run -a` (a virtual display), so nothing shows. Only this config and
 * only the explicit `test:e2e:vscode` script start it: not `npm test`, not the
 * web lane's config, not a git hook. Profile and extensions live in a temp dir
 * that the cleanup reporter removes; the worker fixture closes VS Code on failure.
 *
 * Generated files stay out of the repo: results, report, the temp profile and
 * the VS Code download go to a work dir under the OS temp dir, which the
 * cleanup reporter removes on exit, locally and in CI alike (VS Code is
 * downloaded on every run). `E2E_KEEP_ARTIFACTS=1` keeps it (`setup/workdir.ts`).
 */
import { defineConfig } from '@playwright/test';
import { outputDir, reportDir } from './setup/workdir.js';

export default defineConfig({
  testDir: './specs',
  testMatch: '**/*.e2e.ts',
  outputDir: outputDir(),
  globalSetup: './setup/global-setup.ts',
  // One VS Code for the whole run: tests share the window and clean up after
  // themselves (support/vscode.ts), so they cannot run in parallel.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Opening an editor and activating the extension is slow on a cold runner.
  timeout: 90_000,
  expect: { timeout: 20_000 },
  // The cleanup reporter must stay last: it removes the work dir (report included) on exit.
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: reportDir() }],
    ['./setup/cleanup-reporter.ts'],
  ],
  projects: [{ name: 'vscode' }],
});
