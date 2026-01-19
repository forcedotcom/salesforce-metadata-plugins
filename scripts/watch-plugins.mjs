#!/usr/bin/env node

/**
 * Watch Plugin Changes
 *
 * Simple watcher that syncs plugins when dist/ changes
 */

import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROJECT_ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(PROJECT_ROOT, 'dist/plugins');

let debounceTimeout;

console.log('👀 Watching for plugin changes...');
console.log(`📁 Watching: ${DIST_DIR}\n`);

// Watch for changes
if (fs.existsSync(DIST_DIR)) {
  // Try chokidar first, fallback to basic fs.watch
  let watcher;

  try {
    const chokidar = await import('chokidar');
    watcher = chokidar.watch(DIST_DIR, {
      ignored: /node_modules/,
      persistent: true,
      ignoreInitial: true
    });

    watcher.on('all', (event, filePath) => {
      const pluginId = path.relative(DIST_DIR, filePath).split(path.sep)[0];
      if (pluginId) {
        handleChange(pluginId, event);
      }
    });

    console.log('✅ Advanced file watcher started (chokidar)');
  } catch {
    // Fallback to basic fs.watch
    fs.watch(DIST_DIR, { recursive: true }, (eventType, filename) => {
      if (filename) {
        const pluginId = filename.split(path.sep)[0];
        if (pluginId) {
          handleChange(pluginId, eventType);
        }
      }
    });

    console.log('✅ Basic file watcher started');
  }

  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log('\n🛑 Stopping plugin watcher...');
    if (watcher && typeof watcher.close === 'function') {
      watcher.close();
    }
    process.exit(0);
  });

  // Keep process alive
  process.stdin.resume();
} else {
  console.log('⚠️  Dist directory not found. Build plugins first: npm run build');
}

function handleChange(pluginId, eventType) {
  clearTimeout(debounceTimeout);
  debounceTimeout = setTimeout(async () => {
    const timestamp = new Date().toLocaleTimeString();
    console.log(`\n📝 [${timestamp}] Change detected in ${pluginId} (${eventType})`);
    console.log(`🔄 Triggering plugin sync...`);

    // Sync only the changed plugin
    const sync = spawn('node', [path.join(__dirname, 'vscode-platform.mjs'), 'sync-plugin', pluginId], {
      stdio: 'pipe',
      cwd: PROJECT_ROOT
    });

    let output = '';
    let errorOutput = '';

    sync.stdout.on('data', (data) => {
      output += data.toString();
    });

    sync.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });

    sync.on('close', (code) => {
      if (code === 0) {
        console.log(`✅ [${new Date().toLocaleTimeString()}] Plugin sync completed for ${pluginId}`);

        // Show detailed sync output
        const syncLines = output.split('\n').filter(line =>
          line.includes('✅') && line.includes('synced') ||
          line.includes('📂') ||
          line.includes('🔄 Syncing')
        );
        syncLines.forEach(line => {
          if (line.trim()) console.log(`   ${line.trim()}`);
        });
      } else {
        console.log(`❌ [${new Date().toLocaleTimeString()}] Sync failed (code ${code})`);
        if (errorOutput) {
          console.log(`   Error: ${errorOutput.trim()}`);
        }
      }
    });
  }, 300);
}