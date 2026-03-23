#!/usr/bin/env node

/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Build React Apps for Plugins
 *
 * Discovers plugins with React apps (ui/ directory with index.html),
 * builds each React app, and outputs to dist/plugins/{pluginId}/ui/
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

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
 * Plugins to build React apps for.
 * Only these plugins are exposed in the extension.
 */
const ENABLED_PLUGINS = ['flexipage', 'schema'];

/**
 * Check if a directory contains a React app
 * React apps are detected by the presence of ui/ directory with index.html inside it
 */
function isReactApp(pluginDir) {
  const uiDir = path.join(pluginDir, REACT_UI_DIR_NAME);
  const indexHtml = path.join(uiDir, 'index.html');
  // Check for React app structure: ui/ directory with index.html inside
  return fs.existsSync(uiDir) && fs.existsSync(indexHtml);
}

/**
 * Build React app for a plugin
 */
function buildReactApp(pluginId, pluginDir) {
  console.log(`\n📦 Building React app for plugin: ${pluginId}`);

  // Check if React app exists
  if (!isReactApp(pluginDir)) {
    console.log(
      `   ⏭️  Skipping ${pluginId} - not a React app (no ${REACT_UI_DIR_NAME}/ directory with index.html)`
    );
    return false;
  }

  try {
    const rootDir = path.resolve(__dirname, '..');
    const uiDir = path.join(pluginDir, REACT_UI_DIR_NAME);
    // Get relative path from root to ui directory for env var
    const relativeUiDir = path.relative(rootDir, uiDir);

    // Ensure target directory exists
    const targetDir = path.join(DIST_DIR, pluginId, REACT_UI_DIR_NAME);
    if (!fs.existsSync(path.dirname(targetDir))) {
      fs.mkdirSync(path.dirname(targetDir), { recursive: true });
    }

    // Build React app using shared vite config from root directory
    // Pass ui directory and plugin ID via environment variables
    // Vite will build directly to dist/plugins/{pluginId}/ui/
    console.log(`   🔨 Building React app...`);
    execSync(`npx vite build --config vite.config.ts`, {
      cwd: rootDir, // Run from root to use root node_modules
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_ENV: 'production',
        UI_DIR: relativeUiDir, // Pass ui dir to vite config
        PLUGIN_ID: pluginId, // Pass plugin ID to vite config
      },
    });

    // Verify build output exists (Vite builds directly to target directory)
    const indexPath = path.join(targetDir, 'index.html');
    if (!fs.existsSync(indexPath)) {
      throw new Error(`React build index.html not found: ${indexPath}`);
    }

    console.log(`   ✅ Successfully built React app for ${pluginId}`);
    return true;
  } catch (error) {
    console.error(`   ❌ Failed to build React app for ${pluginId}:`, error.message);
    throw error;
  }
}

/**
 * Main function
 */
function main() {
  console.log('🚀 Building React apps for plugins...\n');

  // Ensure dist directory exists
  if (!fs.existsSync(DIST_DIR)) {
    fs.mkdirSync(DIST_DIR, { recursive: true });
  }

  // Discover plugins
  if (!fs.existsSync(PLUGINS_DIR)) {
    console.error(`❌ Plugins directory not found: ${PLUGINS_DIR}`);
    process.exit(1);
  }

  const allPlugins = fs.readdirSync(PLUGINS_DIR).filter((item) => {
    const pluginPath = path.join(PLUGINS_DIR, item);
    return fs.statSync(pluginPath).isDirectory();
  });

  if (allPlugins.length === 0) {
    console.log('⚠️  No plugins found');
    return;
  }

  const plugins = allPlugins.filter((pluginId) => ENABLED_PLUGINS.includes(pluginId));
  const disabledPlugins = allPlugins.filter((pluginId) => !ENABLED_PLUGINS.includes(pluginId));

  console.log(`Found ${allPlugins.length} plugin(s), ${plugins.length} enabled\n`);

  const results = {
    success: [],
    skipped: [],
    failed: [],
  };

  // Add disabled plugins to skipped list
  for (const pluginId of disabledPlugins) {
    console.log(`\n⏭️  Skipping ${pluginId} - not in enabled plugins list`);
    results.skipped.push(pluginId);
  }

  // Build React apps for each enabled plugin
  for (const pluginId of plugins) {
    const pluginDir = path.join(PLUGINS_DIR, pluginId);

    try {
      const built = buildReactApp(pluginId, pluginDir);
      if (built) {
        results.success.push(pluginId);
      } else {
        results.skipped.push(pluginId);
      }
    } catch (error) {
      results.failed.push({ pluginId, error: error.message });
    }
  }

  // Print summary
  console.log('\n📊 Build Summary:');
  console.log(`   ✅ Success: ${results.success.length}`);
  console.log(`   ⏭️  Skipped: ${results.skipped.length}`);
  console.log(`   ❌ Failed: ${results.failed.length}`);

  if (results.success.length > 0) {
    console.log(`\n   Successfully built: ${results.success.join(', ')}`);
  }

  if (results.skipped.length > 0) {
    console.log(`\n   Skipped: ${results.skipped.join(', ')}`);
  }

  if (results.failed.length > 0) {
    console.log(`\n   Failed:`);
    results.failed.forEach(({ pluginId, error }) => {
      console.log(`      - ${pluginId}: ${error}`);
    });
    process.exit(1);
  }

  console.log('\n✨ React app build complete!\n');
}

// Run if executed directly
// In ES modules, check if this file is the main module being executed
if (
  import.meta.url.startsWith('file:') &&
  process.argv[1] &&
  fileURLToPath(import.meta.url) === process.argv[1]
) {
  main();
}

export { buildReactApp, isReactApp };
