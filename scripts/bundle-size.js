#!/usr/bin/env node

/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Plugin bundle size report.
 *
 * Reports size of ui/index.html and ui/assets/* per plugin (what gets packaged
 * into the extension). Shows each file with its size.
 *
 * Usage:
 *   npm run bundle-size [plugin1] [plugin2] ...
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const PROJECT_ROOT = path.resolve(__dirname, '..');
const PLUGINS_DIST = path.join(PROJECT_ROOT, 'dist/plugins');

const REACT_UI_DIR_NAME = 'ui';
const ASSETS_DIR_NAME = 'assets';

/**
 * List files under dir (flat), each as { relativePath, size }.
 */
function listFileSizes(dirPath, basePath = dirPath) {
  const files = [];
  if (!fs.existsSync(dirPath)) return files;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    const relativePath = path.relative(basePath, fullPath);
    if (entry.isDirectory()) {
      files.push(...listFileSizes(fullPath, basePath));
    } else {
      files.push({ relativePath, size: fs.statSync(fullPath).size });
    }
  }
  return files;
}

/**
 * Get packaged files for a plugin: ui/index.html + ui/assets/* only.
 * Returns [{ relativePath, size }, ...] (paths relative to plugin ui/).
 */
function getPackagedFiles(pluginUiPath) {
  const files = [];
  const indexHtml = path.join(pluginUiPath, 'index.html');
  if (fs.existsSync(indexHtml)) {
    files.push({ relativePath: 'index.html', size: fs.statSync(indexHtml).size });
  }
  const assetsPath = path.join(pluginUiPath, ASSETS_DIR_NAME);
  if (fs.existsSync(assetsPath)) {
    for (const f of listFileSizes(assetsPath, assetsPath)) {
      files.push({ relativePath: path.join(ASSETS_DIR_NAME, f.relativePath), size: f.size });
    }
  }
  return files;
}

/**
 * Format bytes as human-readable size.
 * @param {number} bytes
 * @returns {string}
 */
function formatSize(bytes) {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = (bytes / Math.pow(1024, i)).toFixed(2);
  return `${value} ${units[i]}`;
}

/**
 * Pad string to fixed width for table alignment.
 * @param {string} str
 * @param {number} width
 * @returns {string}
 */
function padEnd(str, width) {
  return str.length >= width ? str : str + ' '.repeat(width - str.length);
}

function main() {
  const requestedPlugins = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));

  if (!fs.existsSync(PLUGINS_DIST)) {
    console.error('❌ Plugins build output not found.');
    console.error(`   Path: ${PLUGINS_DIST}`);
    console.error('   Run: npm run build');
    process.exit(1);
  }

  const allPluginIds = fs.readdirSync(PLUGINS_DIST).filter((name) => {
    const fullPath = path.join(PLUGINS_DIST, name);
    return fs.statSync(fullPath).isDirectory();
  });

  const pluginIds =
    requestedPlugins.length > 0
      ? requestedPlugins.filter((id) => allPluginIds.includes(id))
      : allPluginIds;

  if (requestedPlugins.length > 0 && pluginIds.length === 0) {
    console.error('❌ No matching plugins found.');
    console.error(`   Requested: ${requestedPlugins.join(', ')}`);
    console.error(`   Available: ${allPluginIds.join(', ')}`);
    process.exit(1);
  }

  if (requestedPlugins.length > 0 && pluginIds.length < requestedPlugins.length) {
    const missing = requestedPlugins.filter((id) => !allPluginIds.includes(id));
    console.error(`⚠️  Skipping unknown plugin(s): ${missing.join(', ')}`);
  }

  const sizeWidth = 12;
  let grandTotal = 0;

  console.log('\n📦 Plugin bundle size (ui/index.html + ui/assets only)');
  console.log(`   Output: ${path.relative(PROJECT_ROOT, PLUGINS_DIST)}`);
  console.log('');

  for (const pluginId of pluginIds) {
    const uiPath = path.join(PLUGINS_DIST, pluginId, REACT_UI_DIR_NAME);
    const files = getPackagedFiles(uiPath);
    const pluginTotal = files.reduce((sum, f) => sum + f.size, 0);
    grandTotal += pluginTotal;

    console.log(`   ${pluginId}/`);
    for (const { relativePath, size } of files.sort((a, b) =>
      (a.relativePath === 'index.html' ? '' : a.relativePath).localeCompare(b.relativePath === 'index.html' ? '' : b.relativePath)
    )) {
      console.log(`      ${padEnd(relativePath, 50)}  ${padEnd(formatSize(size), sizeWidth)}  ${size}`);
    }
    console.log(`      ${padEnd('(subtotal)', 50)}  ${padEnd(formatSize(pluginTotal), sizeWidth)}  ${pluginTotal}`);
    console.log('');
  }

  console.log(`   ${padEnd('Total', 52)}  ${padEnd(formatSize(grandTotal), sizeWidth)}  ${grandTotal}`);
  console.log('');
}

main();
