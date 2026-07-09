#!/usr/bin/env node

/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Watch React Apps for Plugins
 *
 * Discovers plugins with React apps and starts Vite in watch mode
 * for each plugin, building changes incrementally to dist/ directory.
 */

import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import {
  getScriptDir,
  getPluginsDir,
  getDistDir,
  REACT_UI_DIR_NAME,
  isReactApp,
  discoverPlugins,
} from './script-utils.js';

const __dirname = getScriptDir(import.meta.url);
const PLUGINS_DIR = getPluginsDir(__dirname);
const DIST_DIR = getDistDir(__dirname);

/**
 * Start watching a React app for a plugin
 */
function startWatchingReactApp(pluginId, pluginDir) {
  console.log(`\n📦 Starting React watch for plugin: ${pluginId}`);

  if (!isReactApp(pluginDir)) {
    console.log(`   ⏭️  Skipping ${pluginId} - not a React app`);
    return null;
  }

  try {
    const rootDir = path.resolve(__dirname, '..');
    const uiDir = path.join(pluginDir, REACT_UI_DIR_NAME);
    const relativeUiDir = path.relative(rootDir, uiDir);

    // Ensure target directory exists
    const targetDir = path.join(DIST_DIR, pluginId, REACT_UI_DIR_NAME);
    if (!fs.existsSync(path.dirname(targetDir))) {
      fs.mkdirSync(path.dirname(targetDir), { recursive: true });
    }

    console.log(`   👀 Watching: ${relativeUiDir}`);
    console.log(`   📤 Output to: ${path.relative(rootDir, targetDir)}`);

    // Start Vite in watch mode
    const viteBuild = spawn('npx', ['vite', 'build', '--config', 'vite.config.ts', '--watch'], {
      cwd: rootDir,
      env: {
        ...process.env,
        NODE_ENV: 'development', // Use development mode for faster builds
        UI_DIR: relativeUiDir,
        PLUGIN_ID: pluginId,
      },
      stdio: ['pipe', 'pipe', 'pipe'] // Capture output
    });

    // Prefix output with plugin name for clarity
    viteBuild.stdout.on('data', (data) => {
      const output = data.toString().trim();
      if (output) {
        console.log(`[${pluginId}] ${output}`);
      }
    });

    viteBuild.stderr.on('data', (data) => {
      const output = data.toString().trim();
      if (output) {
        console.error(`[${pluginId}] ❌ ${output}`);
      }
    });

    viteBuild.on('close', (code) => {
      if (code !== 0) {
        console.error(`[${pluginId}] ❌ Vite process exited with code ${code}`);
      } else {
        console.log(`[${pluginId}] ✅ Vite watch stopped`);
      }
    });

    viteBuild.on('error', (error) => {
      console.error(`[${pluginId}] ❌ Failed to start Vite:`, error.message);
    });

    return {
      pluginId,
      process: viteBuild
    };

  } catch (error) {
    console.error(`   ❌ Failed to start watching ${pluginId}:`, error.message);
    return null;
  }
}

/**
 * Main function
 */
function main() {
  console.log('👀 Starting React app watching for plugins...\n');

  // Discover plugins dynamically
  if (!fs.existsSync(PLUGINS_DIR)) {
    console.error(`❌ Plugins directory not found: ${PLUGINS_DIR}`);
    process.exit(1);
  }

  const plugins = discoverPlugins(PLUGINS_DIR);

  if (plugins.length === 0) {
    console.log('⚠️  No plugins found');
    return;
  }

  console.log(`Found ${plugins.length} plugin(s)`);

  const watchers = [];

  // Start watching React apps for each plugin
  for (const pluginId of plugins) {
    const pluginDir = path.join(PLUGINS_DIR, pluginId);
    const watcher = startWatchingReactApp(pluginId, pluginDir);
    if (watcher) {
      watchers.push(watcher);
    }
  }

  if (watchers.length === 0) {
    console.log('\n⚠️  No React apps found to watch');
    return;
  }

  console.log(`\n👀 Watching ${watchers.length} React app(s):`);
  watchers.forEach(w => console.log(`   - ${w.pluginId}`));
  console.log('\n✨ Watching started! Press Ctrl+C to stop.\n');

  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log('\n🛑 Stopping watchers...');
    watchers.forEach(w => {
      if (w.process && !w.process.killed) {
        w.process.kill('SIGTERM');
      }
    });
    process.exit(0);
  });

  // Keep process alive
  process.stdin.resume();
}

// Run if executed directly
if (import.meta.url.startsWith('file:') &&
    process.argv[1] &&
    fileURLToPath(import.meta.url) === process.argv[1]) {
  main();
}

export { startWatchingReactApp };
