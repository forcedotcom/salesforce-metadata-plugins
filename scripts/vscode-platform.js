#!/usr/bin/env node

/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * VS Code Platform Management Script
 *
 * Handles the development workflow for the VS Code platform: install the
 * extension, sync built plugins into it, and launch VS Code.
 *
 * E2E tests are not here. They run with Playwright: `npm run test:e2e:vscode`
 * (see platforms/e2e/electron).
 */

import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { getScriptDir } from './script-utils.js';

const __dirname = getScriptDir(import.meta.url);

const PROJECT_ROOT = path.resolve(__dirname, '..');
const PLATFORM = 'vscode'; // For now, only VS Code

/**
 * Spawn a process with proper error handling
 * @param {string} command - Command to execute
 * @param {string[]} args - Command arguments
 * @param {object} options - Spawn options
 * @returns {Promise<string>} Resolves with stdout (if stdio: 'pipe'), rejects on error or non-zero exit
 */
function spawnAsync(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, options);
    let stdout = '';
    if (child.stdout) {
      child.stdout.on('data', (data) => { stdout += data.toString(); });
    }
    child.on('error', (err) => reject(new Error(`Failed to execute ${command}: ${err.message}`)));
    child.on('close', (code) => {
      if (code === 0) resolve(stdout);
      else reject(new Error(`${command} exited with code ${code}`));
    });
  });
}

const IS_WIN = process.platform === 'win32';

/**
 * Build the spawn call for the VS Code CLI. On Windows `code` is `code.cmd`,
 * which needs a shell, so the args are quoted into one command string. Elsewhere
 * it runs directly.
 * @param {string[]} args - Arguments for `code`
 * @returns {{ command: string, args: string[], shell: boolean }}
 */
function codeCall(args) {
  if (!IS_WIN) return { command: 'code', args, shell: false };
  const quote = (arg) => (/\s/.test(arg) ? `"${arg}"` : arg);
  return { command: ['code', ...args.map(quote)].join(' '), args: [], shell: true };
}

/**
 * Fail early, with a fix, when the `code` CLI is not runnable. With a shell
 * (Windows) a missing command is a non-zero exit, not ENOENT, so check both.
 */
function ensureCodeCli() {
  const call = codeCall(['--version']);
  const result = spawnSync(call.command, call.args, { shell: call.shell, stdio: 'pipe' });
  if (result.error || result.status !== 0) {
    const reason = result.error ? result.error.message : `exit code ${result.status}`;
    throw new Error(
      `❌ The VS Code \`code\` command is not available (${reason}). ` +
      `Install it: in VS Code, Command Palette -> "Shell Command: Install 'code' command in PATH". ` +
      'Or add the VS Code "bin" folder to your PATH. Then open a new terminal and retry.'
    );
  }
}

// Constants for the extension
const EXTENSION_ID = 'salesforce.salesforcedx-metadata-visualizer-vscode';

const PATHS = {
  DEV_CONFIG: path.join(PROJECT_ROOT, 'platforms/dev', PLATFORM),
  INSTALLATION: path.join(PROJECT_ROOT, 'platforms/user-dir', PLATFORM),
  PACKAGES: path.join(PROJECT_ROOT, 'platforms/user-dir/packages'),
  DIST: path.join(PROJECT_ROOT, 'dist/plugins')
};

/**
 * Installed extension version dirs (EXTENSION_ID*) with their mtimes
 * @returns {Map<string, number>} dir name -> mtimeMs
 */
function listExtensionDirs() {
  const dirs = new Map();
  for (const name of fs.readdirSync(PATHS.INSTALLATION)) {
    if (!name.startsWith(EXTENSION_ID)) continue;
    const stat = fs.statSync(path.join(PATHS.INSTALLATION, name));
    if (stat.isDirectory()) dirs.set(name, stat.mtimeMs);
  }
  return dirs;
}

/**
 * Pick the dir an install just produced: a new name, else a dir touched by an
 * in-place reinstall of the same version, else the newest one.
 * @param {Map<string, number>} before - Snapshot taken before the install
 * @param {Map<string, number>} after - Dirs after the install
 * @returns {string|undefined}
 */
function pickFreshDir(before, after) {
  const names = [...after.keys()];
  let candidates = names.filter(name => !before.has(name));
  if (candidates.length === 0) candidates = names.filter(name => after.get(name) !== before.get(name));
  if (candidates.length === 0) candidates = names;
  return candidates.sort((a, b) => after.get(b) - after.get(a))[0];
}

/**
 * Ensure VS Code extension is installed
 * @param {object} [options]
 * @param {boolean} [options.force] - Reinstall even if an extension is present
 * @param {string} [options.vsixPath] - Install from this VSIX instead of the first one in packages/
 */
async function ensureInstallation({ force = false, vsixPath: givenVsixPath } = {}) {
  console.log('📦 Ensuring VS Code extension is installed...');

  // Ensure installation directory exists
  if (!fs.existsSync(PATHS.INSTALLATION)) {
    fs.mkdirSync(PATHS.INSTALLATION, { recursive: true });
  }

  // Check if extension is already installed (newest wins if old version dirs remain)
  const before = listExtensionDirs();
  const extensionPath = [...before.keys()].sort((a, b) => before.get(b) - before.get(a))[0];

  if (extensionPath && !force) {
    console.log(`✅ Extension found: ${extensionPath}`);
    return path.join(PATHS.INSTALLATION, extensionPath);
  }

  let vsixPath = givenVsixPath;
  if (!vsixPath) {
    // Need to install - read the VSIX from packages/
    if (!fs.existsSync(PATHS.PACKAGES)) {
      throw new Error('❌ No VSIX packages found. Run: npm run vs:platform setup <file.vsix>');
    }

    const vsixFiles = fs.readdirSync(PATHS.PACKAGES).filter(file => file.endsWith('.vsix'));

    if (vsixFiles.length === 0) {
      throw new Error('❌ No VSIX found. Run: npm run vs:platform setup <file.vsix>');
    }

    if (vsixFiles.length > 1) {
      console.warn(`   ⚠️  Multiple VSIX files found: ${vsixFiles.join(', ')}. Using: ${vsixFiles[0]}`);
    }

    vsixPath = path.join(PATHS.PACKAGES, vsixFiles[0]);
  }
  console.log(`📥 Installing VSIX: ${path.basename(vsixPath)}`);

  // Install with the VS Code CLI (`code`, the same one launchVSCode needs).
  // --force replaces an older copy of the extension. Old version dirs are only
  // pruned after this succeeds, so a failed install leaves the old one usable.
  ensureCodeCli();
  const install = codeCall([
    '--install-extension', vsixPath,
    '--extensions-dir', PATHS.INSTALLATION,
    '--force'
  ]);
  try {
    await spawnAsync(install.command, install.args, {
      stdio: 'inherit',
      cwd: PROJECT_ROOT,
      shell: install.shell
    });
  } catch (error) {
    throw new Error(
      '❌ VSIX install failed. The previously installed extension (if any) is still in place ' +
      'and will be used by `dev`/launch until setup succeeds. Fix the cause and rerun: ' +
      'npm run vs:platform setup <file.vsix>',
      { cause: error }
    );
  }
  console.log('✅ Extension installed successfully');

  const after = listExtensionDirs();
  const extensionDir = pickFreshDir(before, after);
  if (!extensionDir) {
    throw new Error(
      '❌ Extension was not found after install. Run: npm run vs:platform clean && npm run vs:platform setup <file.vsix>'
    );
  }
  // --force can leave the old version folder behind. Drop it so nothing picks it up.
  for (const dir of after.keys()) {
    if (dir !== extensionDir) {
      console.log(`   🗑️  Removing old version: ${dir}`);
      fs.rmSync(path.join(PATHS.INSTALLATION, dir), { recursive: true, force: true });
    }
  }
  return path.join(PATHS.INSTALLATION, extensionDir);
}

/**
 * Sync plugins to installed extension
 * @param {string[]} specificPlugins - Optional array of specific plugins to sync
 */
async function syncPlugins(specificPlugins = null) {
  const syncType = specificPlugins ? `${specificPlugins.length} specific plugin(s)` : 'all plugins';
  console.log(`🔄 Syncing ${syncType} to extension...`);

  if (!fs.existsSync(PATHS.DIST)) {
    console.log('⚠️  No plugins built. Run: npm run build');
    return;
  }

  const extensionPath = await ensureInstallation();
  const targetPluginsPath = path.join(extensionPath, 'dist/plugins');

  // Get all built plugins
  const allPlugins = fs.readdirSync(PATHS.DIST).filter(item => {
    return fs.statSync(path.join(PATHS.DIST, item)).isDirectory();
  });

  // Filter to specific plugins if requested
  let plugins;
  if (specificPlugins) {
    plugins = allPlugins.filter(plugin => specificPlugins.includes(plugin));

    // Validate that requested plugins exist
    const missingPlugins = specificPlugins.filter(plugin => !allPlugins.includes(plugin));
    if (missingPlugins.length > 0) {
      console.log(`⚠️  Requested plugins not found: ${missingPlugins.join(', ')}`);
    }
  } else {
    plugins = allPlugins;
  }

  if (plugins.length === 0) {
    const message = specificPlugins
      ? `⚠️  No matching plugins found to sync (requested: ${specificPlugins.join(', ')})`
      : '⚠️  No plugins found to sync';
    console.log(message);
    return;
  }

  console.log(`🔄 Syncing ${plugins.length} plugin(s)...`);
  console.log(`📂 From: ${PATHS.DIST}`);
  console.log(`📂 To: ${targetPluginsPath}`);

  // Copy each plugin
  for (const plugin of plugins) {
    const srcPath = path.join(PATHS.DIST, plugin);
    const destPath = path.join(targetPluginsPath, plugin);

    console.log(`   🔄 Syncing ${plugin}...`);
    console.log(`      📤 Source: ${srcPath}`);
    console.log(`      📥 Target: ${destPath}`);

    // Remove existing
    if (fs.existsSync(destPath)) {
      console.log(`      🗑️  Removing existing: ${destPath}`);
      fs.rmSync(destPath, { recursive: true, force: true });
    }

    // Copy new
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    await copyDirectory(srcPath, destPath);

    // Verify copy
    if (fs.existsSync(destPath)) {
      const files = fs.readdirSync(destPath);
      console.log(`      ✅ ${plugin} synced (${files.length} files)`);
    } else {
      console.log(`      ❌ ${plugin} sync failed - directory doesn't exist`);
    }
  }

  console.log(`✅ Sync complete! Synced: ${plugins.join(', ')}`);
}

/**
 * Copy directory recursively
 */
async function copyDirectory(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }

  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      await copyDirectory(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

/**
 * Start watchers for development
 */
function startWatchers() {
  console.log('👀 Starting watchers...');

  const watchers = [
    // TypeScript watcher
    spawn('npm', ['run', 'watch'], { stdio: 'inherit', cwd: PROJECT_ROOT }),

    // React watcher
    spawn('npm', ['run', 'watch:react'], { stdio: 'inherit', cwd: PROJECT_ROOT }),

    // Plugin sync watcher
    spawn('node', [path.join(__dirname, 'watch-plugins.js')], { stdio: 'inherit', cwd: PROJECT_ROOT })
  ];

  // Add error handlers to each watcher
  watchers.forEach((watcher, index) => {
    const names = ['TypeScript', 'React', 'Plugin sync'];
    watcher.on('error', (err) => console.error(`⚠️  ${names[index]} watcher failed: ${err.message}`));
  });

  // Handle cleanup
  process.on('SIGINT', () => {
    console.log('\n🛑 Stopping watchers...');
    watchers.forEach(watcher => {
      if (!watcher.killed) {
        watcher.kill('SIGTERM');
      }
    });
    process.exit(0);
  });

  return watchers;
}

/**
 * Launch VS Code for development
 */
async function launchVSCode(workspace = '.') {
  const extensionPath = await ensureInstallation();
  const userDataDir = path.join(PATHS.INSTALLATION, '../user-data');

  console.log('🚀 Launching VS Code for development...');
  console.log(`📁 Workspace: ${workspace}`);
  console.log(`🔌 Extension: ${extensionPath}`);

  // Ensure workspace exists
  const workspacePath = path.resolve(workspace);
  if (!fs.existsSync(workspacePath)) {
    throw new Error(`❌ Workspace not found: ${workspacePath}`);
  }

  // Create user data directory
  fs.mkdirSync(userDataDir, { recursive: true });

  // Launch VS Code
  ensureCodeCli();
  const launch = codeCall([
    `--extensionDevelopmentPath=${extensionPath}`,
    `--user-data-dir=${userDataDir}`,
    workspacePath
  ]);
  spawn(launch.command, launch.args, {
    stdio: 'inherit',
    detached: true,
    shell: launch.shell
  });

  console.log('✅ VS Code launched!');
  console.log('💡 Tip: Changes will sync automatically if watchers are running');
}

/**
 * Clean all platform installations
 */
async function cleanAll() {
  console.log('🧹 Cleaning all platform installations...');

  const pathsToClean = [
    PATHS.PACKAGES,
    PATHS.INSTALLATION,
    path.join(PATHS.INSTALLATION, '../user-data')
  ];

  for (const cleanPath of pathsToClean) {
    if (fs.existsSync(cleanPath)) {
      console.log(`   🗑️  Removing: ${path.relative(PROJECT_ROOT, cleanPath)}`);
      fs.rmSync(cleanPath, { recursive: true, force: true });
    }
  }

  console.log('✅ Cleanup complete!');
}

/**
 * True when both paths point at the same file (resolves symlinks and case)
 */
function isSamePath(a, b) {
  const real = (p) => {
    try {
      return fs.realpathSync.native(p);
    } catch {
      return path.resolve(p);
    }
  };
  return real(a) === real(b);
}

/**
 * Resolve the VSIX argument with path.resolve: a relative path is taken from
 * process.cwd(), an absolute path passes through. It must be an existing
 * file that ends with .vsix.
 */
function resolveVsixArg(vsixArg) {
  const resolved = path.resolve(vsixArg);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile() || !resolved.endsWith('.vsix')) {
    throw new Error(
      `Not a .vsix file: ${resolved} (from "${vsixArg}", relative to ${process.cwd()})`
    );
  }
  return resolved;
}

/**
 * Main workflow handlers
 */
const workflows = {
  async dev() {
    const workspace = process.argv[3] || '.';

    console.log('🚀 Starting development workflow...\n');

    // 1. Ensure installation
    await ensureInstallation();

    // 2. Build plugins first
    console.log('🔨 Building plugins...');
    await spawnAsync('npm', ['run', 'build'], { stdio: 'inherit', cwd: PROJECT_ROOT });

    // 3. Sync plugins
    await syncPlugins();

    // 4. Start watchers in background
    console.log('\n👀 Starting watchers (TypeScript, React, Plugin sync)...');
    startWatchers();

    // Give watchers a moment to start
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 5. Launch VS Code
    console.log('\n🚀 Launching VS Code...');
    await launchVSCode(workspace);
  },

  async setup() {
    console.log('📦 Setting up platform...\n');

    fs.mkdirSync(PATHS.PACKAGES, { recursive: true });
    fs.mkdirSync(PATHS.INSTALLATION, { recursive: true });

    // Usage: npm run vs:platform setup [path/to/extension.vsix]
    // Without a path, a VSIX already in packages/ is used. Build one in the
    // visualizer repo (`npm run package:visualizer`) or download a release.
    const vsixArg = process.argv[3];
    if (vsixArg) {
      const source = resolveVsixArg(vsixArg);
      const dest = path.join(PATHS.PACKAGES, path.basename(source));
      // Install from the source first. A failed install throws here and leaves
      // packages/ and the old extension untouched, so packages/ always matches
      // what is installed.
      await ensureInstallation({ force: true, vsixPath: source });
      // Success: place the VSIX in packages/, then drop the other VSIX files
      // (the dev path reads the first one it finds), never the one just placed.
      if (!isSamePath(source, dest)) {
        fs.copyFileSync(source, dest);
      }
      for (const old of fs.readdirSync(PATHS.PACKAGES).filter(file => file.endsWith('.vsix'))) {
        const oldPath = path.join(PATHS.PACKAGES, old);
        if (!isSamePath(oldPath, dest)) {
          fs.rmSync(oldPath, { force: true });
        }
      }
    } else {
      await ensureInstallation();
    }

    console.log('\n✅ Platform setup complete!');
  },

  async sync() {
    console.log('🔄 Syncing plugins...\n');
    await syncPlugins();
  },

  async 'sync-plugin'() {
    const pluginNames = process.argv.slice(3); // Get plugin names from command line

    if (pluginNames.length === 0) {
      console.log('❌ Please specify plugin name(s) to sync');
      console.log('Usage: npm run vs:platform sync-plugin <plugin1> [plugin2] ...');
      console.log('Example: npm run vs:platform sync-plugin myplugin');
      return;
    }

    console.log(`🔄 Syncing specific plugins: ${pluginNames.join(', ')}...\n`);
    await syncPlugins(pluginNames);
  },

  async clean() {
    await cleanAll();
  }
};

/**
 * Main execution
 */
async function main() {
  const command = process.argv[2];

  if (!command || !workflows[command]) {
    console.error('❌ Invalid command');
    console.error('Usage: npm run vs:platform <command>');
    console.error('Commands: setup, sync, sync-plugin, clean, dev');
    console.error('');
    console.error('Examples:');
    console.error('  npm run vs:dev                            # Development workflow');
    console.error('  npm run vs:platform setup                 # Install the extension from packages/*.vsix');
    console.error('  npm run vs:platform setup <file.vsix>     # Install the extension from a VSIX');
    console.error('  npm run vs:sync                           # Sync all plugins');
    console.error('  npm run vs:sync-plugin <plugin1> [plugin2] # Sync specific plugins');
    console.error('  npm run vs:clean                          # Clean installations');
    process.exit(1);
  }

  try {
    await workflows[command]();
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  }
}

// Run if executed directly
if (import.meta.url.startsWith('file:') && process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main();
}
