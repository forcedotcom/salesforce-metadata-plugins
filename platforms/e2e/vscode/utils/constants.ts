/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Default timeout configurations for E2E testing utilities
 * These can be overridden when calling utility functions
 */
export const DEFAULT_TIMEOUTS = {
  // Editor operations
  EDITOR_OPEN: 30000,
  TAB_APPEAR: 15000,
  ACTION_CLICK: 30000,

  // Webview operations
  WEBVIEW_LOAD: 15000,
  CONTENT_LOAD: 10000,
  FRAME_SWITCH: 5000,

  // Command execution
  COMMAND_EXECUTION: 10000,
  QUICK_PICK: 10000,

  // UI interactions
  BUTTON_CLICK: 30000,
  ELEMENT_APPEAR: 10000,
  ELEMENT_CLICKABLE: 15000,

  // Cleanup operations
  CLEANUP: 2000,
  DIALOG_DISMISS: 200,

  // General waits
  SHORT: 1000,
  MEDIUM: 5000,
  LONG: 30000,
} as const;

/**
 * Basic framework-level selectors only
 * These are limited to VS Code UI and webview iframe structure
 */
export const FRAMEWORK_SELECTORS = {
  // VS Code Editor elements only
  EDITOR_TAB: '[role="tab"]',
  EDITOR_ACTION: '[aria-label*="action"]',

  // Webview iframe elements only (stops at document level)
  WEBVIEW_IFRAME: 'iframe',
  WEBVIEW_DOCUMENT_BODY: 'body',
} as const;

/**
 * VS Code framework commands only
 * Application-specific commands should be passed as parameters
 */
export const FRAMEWORK_COMMANDS = {
  CLOSE_ALL_EDITORS: 'View: Close All Editors',
  OPEN_FILE: 'File: Open File',
  COMMAND_PALETTE: 'View: Show Command Palette',
  QUICK_OPEN: 'Go to File',
} as const;

export const KEYBOARD_KEYS = {
  ESCAPE: '\uE00C',
} as const;

export const RETRY_CONFIG = {
  DEFAULT_INTERVAL: 500,
  MAX_RETRIES: 10,
  EXPONENTIAL_BACKOFF: false,
} as const;
