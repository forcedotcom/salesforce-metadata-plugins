/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { useEffect, useState } from 'react';
import type { ColorMode } from '@xyflow/react';

/**
 * Picks React Flow's `colorMode` from the active host theme instead of the OS
 * (`"system"`), which can disagree with the theme sheet the host inlined.
 *
 * Order: the root's computed `color-scheme` (set by the core-sdk light/dark
 * theme sheets), then VS Code's `vscode-light` body classes (the VS Code
 * webview sets no `color-scheme`), then its `vscode-dark` /
 * `vscode-high-contrast` body classes (checked after the light ones, since
 * high-contrast light carries both), then the OS `prefers-color-scheme`
 * (`'dark'` when it is unavailable).
 */
export function resolveColorMode(): Exclude<ColorMode, 'system'> {
  if (typeof document === 'undefined') return 'dark';
  const scheme = getComputedStyle(document.documentElement).getPropertyValue('color-scheme');
  const light = /\blight\b/.test(scheme);
  const dark = /\bdark\b/.test(scheme);
  if (light !== dark) return light ? 'light' : 'dark';
  const body = document.body?.classList;
  if (body?.contains('vscode-light') || body?.contains('vscode-high-contrast-light')) {
    return 'light';
  }
  if (body?.contains('vscode-dark') || body?.contains('vscode-high-contrast')) {
    return 'dark';
  }
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: light)').matches
    ? 'light'
    : 'dark';
}

/**
 * `resolveColorMode()` kept live: re-resolves when the host flips its theme
 * (body class or root style change) so React Flow does not keep a stale mode.
 */
export function useHostColorMode(): Exclude<ColorMode, 'system'> {
  const [mode, setMode] = useState(resolveColorMode);
  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    let current = mode;
    const update = () => {
      const next = resolveColorMode();
      if (next === current) return;
      current = next;
      setMode(next);
    };
    const observer = new MutationObserver(update);
    const options = { attributes: true, attributeFilter: ['class', 'style'] };
    observer.observe(document.documentElement, options);
    if (document.body) observer.observe(document.body, options);
    update();
    return () => observer.disconnect();
  }, []);
  return mode;
}
