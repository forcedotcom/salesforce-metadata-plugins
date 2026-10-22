/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Which console messages the VS Code lane's error gate counts. Pure, so a
 * node:test can import it (support/vscode.ts pulls in Playwright).
 *
 * What the source URL of a console error tells (measured on VS Code 1.143 with
 * core extension 68.4.0, in the real lane and in a probe extension):
 *   - `vscode-file://...`  VS Code's own workbench scripts: noise, not counted.
 *   - `''` (empty)         Not counted, but logged by the caller. Known
 *                          trade-off: inline webview scripts and CSP violations
 *                          from inline code also have an empty URL, so this gate
 *                          does not catch them. The plugin UI bundle loads as an
 *                          external script, so its own errors carry a URL, and
 *                          uncaught exceptions arrive as `pageerror` and still
 *                          count.
 *   - anything else        The webview's own bundle (`...vscode-resource...`),
 *                          a failed resource, a CSP violation from a script.
 *                          Counted.
 */

export interface ConsoleErrorInfo {
  /** Playwright `message.type()`: `error`, `warning`, `log`, ... */
  type: string;
  /** Playwright `message.location().url`: `''` when the message has no source URL. */
  url: string;
  text: string;
}

export type ConsoleVerdict =
  /** Counts: fails the test. */
  | 'count'
  /** Not an error, or VS Code's own: dropped silently. */
  | 'skip'
  /** An error with no source URL: not counted, but logged by the caller. */
  | 'ignored-empty-url';

export function classifyConsoleError({ type, url }: ConsoleErrorInfo): ConsoleVerdict {
  if (type !== 'error' || url.startsWith('vscode-file://')) {
    return 'skip';
  }
  if (url === '') {
    return 'ignored-empty-url';
  }
  return 'count';
}

/** True when the console message fails the test. */
export function countsAsError(info: ConsoleErrorInfo): boolean {
  return classifyConsoleError(info) === 'count';
}
