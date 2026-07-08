/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Clean E2E Testing Utilities for VS Code Platform
 *
 * These utilities are framework-level only and stop at the webview iframe document.
 * They make NO assumptions about the content inside the webview (React app, etc.).
 * All content-specific selectors and names must be passed as parameters.
 *
 * @example Framework-level usage:
 * ```typescript
 * import { EditorUtils, WebviewUtils, CommandUtils, getTestAssetPath } from '../utils';
 *
 * // Get test file path
 * const filePath = getTestAssetPath('objects', 'TestObject.object-meta.xml');
 *
 * // Open file and execute command (names provided by test)
 * await EditorUtils.openFileAndWaitForEditor(filePath);
 * await CommandUtils.executeCommandAndWaitForTab('MyApp: Show Visualization', 'My Tab');
 *
 * // Validate webview content (selectors provided by test)
 * const isVisible = await WebviewUtils.isElementVisibleInWebview('.my-app-selector');
 * await WebviewUtils.clickElementInWebview('.my-button');
 * ```
 */

// Import and re-export framework utilities
import { EditorUtils } from './editor-utils.js';
import { WebviewUtils } from './webview-utils.js';
import { CommandUtils } from './command-utils.js';
import { WaitUtils } from './wait-utils.js';
import { SettingsUtils } from './settings-utils.js';
import path from 'path';

export { EditorUtils, WebviewUtils, CommandUtils, WaitUtils, SettingsUtils };

// Export timeout utilities
export {
  DEFAULT_TIMEOUTS as TEST_TIMEOUTS,
  applyTimeout,
  setSuiteTimeout,
  setTestTimeout,
  withTimeout,
  type TimeoutConfig,
} from './timeout-utils.js';

// Framework-level constants only (no content assumptions)
export {
  DEFAULT_TIMEOUTS,
  FRAMEWORK_SELECTORS,
  FRAMEWORK_COMMANDS,
  KEYBOARD_KEYS,
  RETRY_CONFIG,
} from './constants.js';

/**
 * Helper function to get test asset file path
 * Constructs path to test metadata files in the standard test data location
 *
 * @param metadataFolder - The metadata folder name (e.g., 'objects', 'flow', 'flexipages')
 * @param filename - The metadata file name (e.g., 'TestObject.object-meta.xml')
 * @returns Absolute path to the test file
 *
 * @example
 * ```typescript
 * const objectPath = getTestAssetPath('objects', 'TestObject.object-meta.xml');
 * const flowPath = getTestAssetPath('flow', 'TestFlow.flow-meta.xml');
 * ```
 */
export function getTestAssetPath(metadataFolder: string, filename: string): string {
  // Base path to test data - relative to specs directory
  const baseTestDataPath = path.resolve(
    __dirname,
    '../../../test-data/sfdc-proj/force-app/main/default'
  );

  return path.join(baseTestDataPath, metadataFolder, filename);
}

/**
 * Complete cleanup utility for test teardown
 * Framework-level cleanup only
 */
export async function cleanupAfterTest(): Promise<void> {
  try {
    await WaitUtils.dismissDialogs(3);
    await EditorUtils.closeAllEditorsWithCleanup();
  } catch (error) {
    console.log('Cleanup warning (non-fatal):', error);
  }
}

/**
 * Version and compatibility information
 */
export const VERSION = '2.0.0'; // Clean version
export const PLATFORM = 'vscode';
export const COMPATIBILITY = {
  vscodeExtensionTester: '^8.0.0',
  salesforceTestTools: '^1.0.0',
};
