/**
 * Copyright (c) 2025, Salesforce, Inc.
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
 * import { EditorUtils, WebviewUtils, CommandUtils } from '../utils';
 *
 * // Open file and execute command (names provided by test)
 * await EditorUtils.openFileAndWaitForEditor('/path/to/file.xml', 'file.xml');
 * await CommandUtils.executeCommandAndWaitForTab('MyApp: Show Visualization', 'My Tab');
 *
 * // Access webview document and find elements (selectors provided by test)
 * const myElements = await WebviewUtils.findElementsInWebview('.my-app-selector');
 * await WebviewUtils.clickElementInWebview('.my-button');
 * ```
 */

// Import and re-export framework utilities
import { EditorUtils } from './editor-utils.js';
import { WebviewUtils } from './webview-utils.js';
import { CommandUtils } from './command-utils.js';
import { WaitUtils } from './wait-utils.js';
import path from 'path';

export { EditorUtils, WebviewUtils, CommandUtils, WaitUtils };

// Framework-level constants only (no content assumptions)
export {
  DEFAULT_TIMEOUTS,
  FRAMEWORK_SELECTORS,
  FRAMEWORK_COMMANDS,
  KEYBOARD_KEYS,
  RETRY_CONFIG,
} from './constants.js';

/**
 * Helper function to get test asset paths for VS Code platform
 * Returns paths to standard test files (content-agnostic)
 */
export function getTestAssetPaths(currentDir: string): {
  flow: string;
  object: string;
  permissionSet: string;
  flexiPage: string;
} {
  // Platform-independent test data location
  const assetsPath = path.resolve(
    currentDir,
    '../../../test-data/sfdc-proj/force-app/main/default'
  );

  return {
    flow: path.join(assetsPath, 'flow', 'TestFlow.flow-meta.xml'),
    object: path.join(assetsPath, 'objects', 'TestObject.object-meta.xml'),
    permissionSet: path.join(
      assetsPath,
      'permissionsets',
      'TestPermissionSet.permissionset-meta.xml'
    ),
    flexiPage: path.join(assetsPath, 'flexipages', 'TestFlexiPage.flexipage-meta.xml'),
  };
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
