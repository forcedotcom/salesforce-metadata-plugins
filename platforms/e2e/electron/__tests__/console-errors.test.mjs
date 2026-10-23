/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

// Tests for the VS Code lane's console error gate. Run with `npm run test:scripts`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyConsoleError, countsAsError } from '../support/console-errors.ts';

const WORKBENCH =
  'vscode-file://vscode-app/Applications/Visual%20Studio%20Code.app/Contents/Resources/app/out/vs/workbench/workbench.desktop.main.js';
const BUNDLE =
  'https://file+.vscode-resource.vscode-cdn.net/ext/dist/plugins/flow/ui/assets/index.js';

test('non-error messages never count', () => {
  for (const type of ['log', 'warning', 'info', 'debug']) {
    assert.equal(countsAsError({ type, url: BUNDLE, text: 'x' }), false);
    assert.equal(countsAsError({ type, url: '', text: 'x' }), false);
  }
});

test('VS Code workbench errors do not count', () => {
  assert.equal(classifyConsoleError({ type: 'error', url: WORKBENCH, text: 'ERR x' }), 'skip');
});

test('errors from the webview bundle count', () => {
  assert.equal(countsAsError({ type: 'error', url: BUNDLE, text: 'boom' }), true);
});

test('errors from other URLs count (failed resource)', () => {
  const url = 'https://file+.vscode-resource.vscode-cdn.net/ext/missing.js';
  assert.equal(countsAsError({ type: 'error', url, text: 'Failed to load resource' }), true);
});

test('empty-URL errors are not counted, but reported as ignored so the caller logs them', () => {
  for (const text of [
    'Executing inline script violates the following Content Security Policy',
    'plugin console.error',
  ]) {
    assert.equal(classifyConsoleError({ type: 'error', url: '', text }), 'ignored-empty-url');
    assert.equal(countsAsError({ type: 'error', url: '', text }), false);
  }
});

test('non-error messages with an empty URL are skipped, not reported as ignored', () => {
  assert.equal(classifyConsoleError({ type: 'warning', url: '', text: 'x' }), 'skip');
});
