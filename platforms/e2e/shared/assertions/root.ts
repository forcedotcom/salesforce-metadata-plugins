/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Shared per-plugin component assertions: what a plugin's page must show for its
 * primary fixture. Both lanes call them, so the VS Code lane checks the same
 * components as the web lane:
 *   - web lane:     `expectXRendered(frame)`, the iframe of the real web adapter
 *   - VS Code lane: `expectXRendered(pluginFrame(window))`, the real webview
 *
 * A helper takes a `Root` (a Frame, FrameLocator, Locator or Page) and asserts on
 * what is drawn. It never loads a payload, opens a file or starts a host: that
 * is host setup, and stays in the spec. It does not check the host's console or
 * outbox either: that is host specific too.
 */
import { expect, type Frame, type FrameLocator, type Locator, type Page } from '@playwright/test';

/** Anything that can find elements by selector: the plugin's page in either lane. */
export type Root = Frame | FrameLocator | Locator | Page;

/** `root.locator(selector)`. A union of the four types cannot be called directly. */
export function find(root: Root, selector: string, options?: { hasText?: string | RegExp }) {
  return (root as Pick<Frame, 'locator'>).locator(selector, options);
}

/**
 * The bootstrap's error block is absent: no "Invalid Data", "No data provided",
 * "Failed to load data" or "Unsupported visualization source" (a host payload
 * that does not match the plugin's contract, e.g. a missing `context.kind`).
 * Also not blank: the caller asserts the plugin's own output next to it.
 */
export async function expectNoErrorBlock(root: Root, rootClass: string): Promise<void> {
  await expect(find(root, `.${rootClass} .error-message`)).toHaveCount(0);
  await expect(find(root, '.error-message')).toHaveCount(0);
}
