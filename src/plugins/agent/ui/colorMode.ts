/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { ColorMode } from '@xyflow/react';

/**
 * Picks React Flow's `colorMode` from the active host theme instead of the OS
 * (`"system"`), which can disagree with the theme sheet the host inlined.
 *
 * Order: the root's computed `color-scheme` (set by the core-sdk light/dark
 * theme sheets), then VS Code's `vscode-light` body classes (the VS Code
 * webview sets no `color-scheme`), then `'dark'` — the plugin's default look.
 */
export function resolveColorMode(): Exclude<ColorMode, 'system'> {
  if (typeof document === 'undefined') return 'dark';
  const scheme = getComputedStyle(document.documentElement).getPropertyValue('color-scheme');
  const light = /\blight\b/.test(scheme);
  const dark = /\bdark\b/.test(scheme);
  if (light !== dark) return light ? 'light' : 'dark';
  const body = document.body?.classList;
  return body?.contains('vscode-light') || body?.contains('vscode-high-contrast-light')
    ? 'light'
    : 'dark';
}
