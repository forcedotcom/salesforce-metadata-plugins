#!/usr/bin/env node

/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Shared Script Utilities
 *
 * Common constants, helper functions, and utilities used across build scripts.
 * Consolidates duplicated logic for better maintainability.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

/**
 * Get the directory path of a script from its import.meta.url
 *
 * Replaces the common ESM __dirname polyfill pattern:
 * ```js
 * const __filename = fileURLToPath(import.meta.url);
 * const __dirname = dirname(__filename);
 * ```
 *
 * Usage:
 * ```js
 * const __dirname = getScriptDir(import.meta.url);
 * ```
 *
 * @param {string} importMetaUrl - The import.meta.url of the calling script
 * @returns {string} The directory path of the script
 */
export function getScriptDir(importMetaUrl) {
  return dirname(fileURLToPath(importMetaUrl));
}

/**
 * React UI directory name
 *
 * Single source of truth - matches REACT_UI_DIR_NAME from @salesforce/metadata-core-sdk
 * This is a JavaScript file, so we can't import the constant directly from the TypeScript SDK,
 * but we maintain the same value here to ensure consistency.
 *
 * @see {@link https://github.com/salesforce/metadata-visualizer/blob/main/packages/core-sdk/src/sdk/constants.ts}
 */
export const REACT_UI_DIR_NAME = 'ui';

/**
 * Get the plugins source directory path
 * @param {string} scriptDir - The script's directory (from getScriptDir)
 * @returns {string} Absolute path to src/plugins
 */
export function getPluginsDir(scriptDir) {
  return path.resolve(scriptDir, '../src/plugins');
}

/**
 * Get the plugins distribution directory path
 * @param {string} scriptDir - The script's directory (from getScriptDir)
 * @returns {string} Absolute path to dist/plugins
 */
export function getDistDir(scriptDir) {
  return path.resolve(scriptDir, '../dist/plugins');
}

/**
 * Check if a directory contains a React app
 * React apps are detected by the presence of ui/ directory with index.html inside it
 *
 * @param {string} pluginDir - Path to the plugin directory
 * @returns {boolean} True if the plugin has a React app
 */
export function isReactApp(pluginDir) {
  const uiDir = path.join(pluginDir, REACT_UI_DIR_NAME);
  const indexHtml = path.join(uiDir, 'index.html');
  return fs.existsSync(uiDir) && fs.existsSync(indexHtml);
}

/**
 * Discover all plugin directories in a given directory
 *
 * @param {string} pluginsDir - Path to the plugins directory
 * @returns {string[]} Array of plugin IDs (directory names)
 */
export function discoverPlugins(pluginsDir) {
  if (!fs.existsSync(pluginsDir)) {
    return [];
  }

  return fs.readdirSync(pluginsDir).filter((item) => {
    const pluginPath = path.join(pluginsDir, item);
    return fs.statSync(pluginPath).isDirectory();
  });
}
