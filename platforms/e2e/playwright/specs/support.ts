/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — shared spec helpers.
 *
 * Not a test file (no `.e2e.ts` suffix, so Playwright's testMatch skips it).
 * Every per-plugin spec drives the same three moves through here: serve a
 * payload, open the built UI, and assert the bootstrap's invalid-data block.
 * Keeping them in one place means the mock-host contract has a single caller
 * shape to review when it changes.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';
import { installMockHost, type MockContext, type MockResponse } from '../host/mock-host';

const PAYLOADS_ROOT = path.resolve(fileURLToPath(new URL('../fixtures/payloads', import.meta.url)));

/** Read a committed static payload (`<name>.json`) as parsed JSON. */
export async function loadPayload(fileName: string): Promise<unknown> {
  return JSON.parse(await readFile(path.join(PAYLOADS_ROOT, fileName), 'utf8'));
}

/** A `'file'` source context. The path only matters on the success render path. */
export function fileContext(pluginId: string, ext: string): MockContext {
  return { kind: 'file', filePath: `/workspace/${pluginId}${ext}`, fileName: `${pluginId}${ext}` };
}

/** A `'payload'` source context (flowintent, the payload-only plugin). */
export function payloadContext(pluginId: string): MockContext {
  return { kind: 'payload', pluginId };
}

/**
 * Install the host with `response`, open the plugin's built UI, and return the
 * array of browser console errors seen so far (used to assert the bundle booted
 * inside a trusted frame — no "Not running inside a frame").
 */
export async function openPlugin(
  page: Page,
  pluginId: string,
  response: MockResponse
): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  await installMockHost(page, response);
  await page.goto(`/plugins/${pluginId}/ui/index.html`);
  return errors;
}

/** Assert the bootstrap rendered its invalid-data error block in the plugin root. */
export async function expectInvalidDataError(page: Page, rootClass: string): Promise<void> {
  await expect(page.locator(`.${rootClass} .error-message h2`)).toHaveText('Error: Invalid Data');
}

/** The bundle logs this when it boots without a trusted host frame. */
export const FRAME_ERROR = 'Not running inside a frame';
