#!/usr/bin/env node

/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Copy Webview Assets
 *
 * Copies webview assets (Handlebars templates, CSS, JS) to dist/plugins/{pluginId}/webview/
 * Skips React apps (they are handled by build-react-apps.mjs)
 */

const fs = require('fs');
const path = require('path');

const PLUGINS_DIR = path.resolve(__dirname, '../src/plugins');
const DIST_DIR = path.resolve(__dirname, '../dist/plugins');

/**
 * React UI directory name
 *
 * Single source of truth - matches REACT_UI_DIR_NAME from @salesforce/metadata-core-sdk
 * This is a JavaScript file, so we can't import the constant directly, but we maintain
 * the same value here to ensure consistency.
 *
 * @see {@link https://github.com/salesforce/metadata-visualizer/blob/main/packages/core-sdk/src/sdk/constants.ts}
 */
const REACT_UI_DIR_NAME = 'ui';

/**
 * Check if a plugin directory contains a React app
 * React apps are detected by the presence of ui/ directory with index.html inside it
 */
function isReactApp(pluginDir) {
  const uiDir = path.join(pluginDir, REACT_UI_DIR_NAME);
  const indexHtml = path.join(uiDir, 'index.html');
  // Check for React app structure: ui/ directory with index.html inside
  return fs.existsSync(uiDir) && fs.existsSync(indexHtml);
}

/**
 * Copy directory recursively
 */
function copyDirectory(source, target) {
  if (!fs.existsSync(target)) {
    fs.mkdirSync(target, { recursive: true });
  }

  const files = fs.readdirSync(source);

  for (const file of files) {
    const sourcePath = path.join(source, file);
    const targetPath = path.join(target, file);

    const stat = fs.statSync(sourcePath);
    if (stat.isDirectory()) {
      copyDirectory(sourcePath, targetPath);
    } else {
      fs.copyFileSync(sourcePath, targetPath);
    }
  }
}

/**
 * Main function
 */
function main() {
  console.log('📋 Copying webview assets...\n');

  // Ensure dist directory exists
  if (!fs.existsSync(DIST_DIR)) {
    fs.mkdirSync(DIST_DIR, { recursive: true });
  }

  // Discover plugins
  if (!fs.existsSync(PLUGINS_DIR)) {
    console.error(`❌ Plugins directory not found: ${PLUGINS_DIR}`);
    process.exit(1);
  }

  const plugins = fs.readdirSync(PLUGINS_DIR).filter((item) => {
    const pluginPath = path.join(PLUGINS_DIR, item);
    return fs.statSync(pluginPath).isDirectory();
  });

  let copied = 0;
  let skipped = 0;

  // Copy webview assets for each plugin
  for (const pluginId of plugins) {
    const pluginDir = path.join(PLUGINS_DIR, pluginId);
    const webviewDir = path.join(pluginDir, 'webview');

    // Skip React apps (handled by build-react-apps.mjs)
    // React apps have ui/ directory, non-React apps have webview/ directory
    if (isReactApp(pluginDir)) {
      console.log(`   ⏭️  Skipping ${pluginId} - React app (will be built separately)`);
      skipped++;
      continue;
    }

    // Only copy if webview directory exists (for non-React plugins)
    if (!fs.existsSync(webviewDir)) {
      // No webview directory, skip
      continue;
    }

    // Copy webview assets (Handlebars templates, CSS, JS)
    const targetDir = path.join(DIST_DIR, pluginId, 'webview');
    console.log(`   📋 Copying ${pluginId} webview assets...`);

    copyDirectory(webviewDir, targetDir);
    copied++;
  }

  console.log(`\n✅ Copied ${copied} webview asset(s), skipped ${skipped} React app(s)\n`);
}

// Run if executed directly
if (require.main === module) {
  main();
}

module.exports = { copyDirectory, isReactApp };
