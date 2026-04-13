#!/usr/bin/env node

/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * VS Code Platform Management Script
 *
 * Handles development and E2E workflows for VS Code platform.
 * Provides unified interface for VS Code extension development and testing.
 */

import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const PROJECT_ROOT = path.resolve(__dirname, '..');
const PLATFORM = 'vscode'; // For now, only VS Code

const PATHS = {
  DEV_CONFIG: path.join(PROJECT_ROOT, 'platforms/dev', PLATFORM),
  E2E_CONFIG: path.join(PROJECT_ROOT, 'platforms/e2e', PLATFORM),
  INSTALLATION: path.join(PROJECT_ROOT, 'platforms/user-dir', PLATFORM),
  PACKAGES: path.join(PROJECT_ROOT, 'platforms/user-dir/packages'),
  TEST_DATA: path.join(PROJECT_ROOT, 'platforms/e2e/test-data'),
  TEST_RESOURCES: path.join(PROJECT_ROOT, 'platforms/user-dir/test-resources'),
  DIST: path.join(PROJECT_ROOT, 'dist/plugins')
};

/**
 * Ensure VS Code extension is installed
 */
async function ensureInstallation() {
  console.log('📦 Ensuring VS Code extension is installed...');

  // Ensure installation directory exists
  if (!fs.existsSync(PATHS.INSTALLATION)) {
    fs.mkdirSync(PATHS.INSTALLATION, { recursive: true });
  }

  // Check if extension is already installed
  const extensionPath = fs.readdirSync(PATHS.INSTALLATION).find(dir =>
    dir.startsWith('salesforce.salesforcedx-metadata-visualizer-vscode')
  );

  if (extensionPath) {
    console.log(`✅ Extension found: ${extensionPath}`);
    return path.join(PATHS.INSTALLATION, extensionPath);
  }

  // Need to install - check for VSIX
  if (!fs.existsSync(PATHS.PACKAGES)) {
    throw new Error('❌ No VSIX packages found. Run: npm run vs:platform setup');
  }

  const vsixFiles = fs.readdirSync(PATHS.PACKAGES).filter(file => file.endsWith('.vsix'));

  if (vsixFiles.length === 0) {
    throw new Error('❌ No VSIX found. Run: npm run vs:platform setup');
  }

  const vsixPath = path.join(PATHS.PACKAGES, vsixFiles[0]);
  console.log(`📥 Installing VSIX: ${vsixFiles[0]}`);

  // Install using extest (use same storage as get-vscode so it finds the VS Code binary)
  const result = spawn('npx', [
    'extest', 'install-vsix',
    '-s', PATHS.TEST_RESOURCES,
    '-f', vsixPath,
    '-e', PATHS.INSTALLATION
  ], {
    stdio: 'inherit',
    cwd: PROJECT_ROOT
  });

  await new Promise((resolve, reject) => {
    result.on('close', (code) => {
      if (code === 0) {
        console.log('✅ Extension installed successfully');
        resolve();
      } else {
        reject(new Error(`❌ Extension installation failed with code ${code}`));
      }
    });
  });

  const extensionDir = fs.readdirSync(PATHS.INSTALLATION).find(dir =>
    dir.startsWith('salesforce.salesforcedx-metadata-visualizer-vscode')
  );
  if (!extensionDir) {
    throw new Error(
      '❌ Extension was not found after install. Run: npm run vs:platform clean && npm run vs:platform setup'
    );
  }
  return path.join(PATHS.INSTALLATION, extensionDir);
}

/**
 * Prompt user to choose a download source with a timeout
 * @returns {Promise<'github' | 'openvsx'>}
 */
function promptDownloadSource() {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

    console.log('\n📦 Choose VSIX download source:');
    console.log('  [1] GitHub  — latest release version (default, requires gh auth)');
    console.log('  [2] OpenVSX — latest published version (public, no auth needed)\n');

    const timeout = setTimeout(() => {
      console.log('⏱️  No selection — defaulting to GitHub');
      rl.close();
      resolve('github');
    }, 5000);

    rl.question('Select [1/2] (auto-selects GitHub in 5s): ', (answer) => {
      clearTimeout(timeout);
      rl.close();
      resolve(answer.trim() === '2' ? 'openvsx' : 'github');
    });
  });
}

/**
 * Download VSIX from GitHub or OpenVSX
 */
async function downloadVSIX() {
  console.log('📥 Downloading latest VSIX...');

  // Ensure packages directory exists
  if (!fs.existsSync(PATHS.PACKAGES)) {
    fs.mkdirSync(PATHS.PACKAGES, { recursive: true });
  }

  const source = await promptDownloadSource();

  if (source === 'openvsx') {
    await downloadFromOpenVSX();
  } else {
    try {
      await downloadFromGitHub();
    } catch (ghError) {
      console.log(`⚠️  GitHub download failed: ${ghError.message}`);
      console.log('📥 Falling back to OpenVSX...');
      await downloadFromOpenVSX();
    }
  }

  // Verify VSIX was downloaded
  const vsixFiles = fs.readdirSync(PATHS.PACKAGES).filter(file => file.endsWith('.vsix'));

  if (vsixFiles.length === 0) {
    throw new Error('❌ No VSIX downloaded from GitHub or OpenVSX');
  }

  console.log(`✅ Downloaded: ${vsixFiles[0]}`);
}

/**
 * Download VSIX from GitHub releases using gh CLI
 */
async function downloadFromGitHub() {
  const GITHUB_REPO = "forcedotcom/salesforce-metadata-visualizer";

  // Check for gh CLI
  try {
    await new Promise((resolve, reject) => {
      const check = spawn('which', ['gh'], { stdio: 'pipe' });
      check.on('close', (code) => code === 0 ? resolve() : reject());
    });
  } catch {
    throw new Error('gh CLI not found');
  }

  console.log(`🔍 Downloading latest release from GitHub (${GITHUB_REPO})...`);

  const downloadResult = spawn('gh', [
    'release', 'download',
    '--repo', GITHUB_REPO,
    '--pattern', '*.vsix',
    '--dir', PATHS.PACKAGES,
    '--clobber'
  ], { stdio: 'inherit' });

  await new Promise((resolve, reject) => {
    downloadResult.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error('gh release download failed. For private repo access, run: gh auth login'));
      }
    });
  });
}

/**
 * Download VSIX from OpenVSX (public, no auth required)
 */
async function downloadFromOpenVSX() {
  const OPENVSX_NAMESPACE = 'salesforce';
  const OPENVSX_EXTENSION = 'salesforcedx-metadata-visualizer-vscode';
  const OPENVSX_API = `https://open-vsx.org/api/${OPENVSX_NAMESPACE}/${OPENVSX_EXTENSION}`;

  console.log(`🔍 Fetching latest version from OpenVSX...`);

  // Fetch extension metadata to get the download URL
  const response = await fetch(`${OPENVSX_API}/latest`);

  if (!response.ok) {
    throw new Error(`❌ OpenVSX API request failed: ${response.status} ${response.statusText}`);
  }

  const metadata = await response.json();
  const downloadUrl = metadata.files?.download;

  if (!downloadUrl) {
    throw new Error('❌ No download URL found in OpenVSX response');
  }

  const vsixName = `${OPENVSX_NAMESPACE}.${OPENVSX_EXTENSION}-${metadata.version}.vsix`;
  const vsixPath = path.join(PATHS.PACKAGES, vsixName);

  console.log(`📥 Downloading ${OPENVSX_EXTENSION} v${metadata.version} from OpenVSX...`);

  // Download the VSIX file
  const vsixResponse = await fetch(downloadUrl);

  if (!vsixResponse.ok) {
    throw new Error(`❌ OpenVSX download failed: ${vsixResponse.status} ${vsixResponse.statusText}`);
  }

  const buffer = Buffer.from(await vsixResponse.arrayBuffer());
  fs.writeFileSync(vsixPath, buffer);

  if (fs.statSync(vsixPath).size === 0) {
    fs.unlinkSync(vsixPath);
    throw new Error('❌ Downloaded file is empty');
  }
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
  const settingsPath = path.join(PATHS.DEV_CONFIG, 'settings.json');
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
  const vscode = spawn('code', [
    `--extensionDevelopmentPath=${extensionPath}`,
    `--user-data-dir=${userDataDir}`,
    workspacePath
  ], {
    stdio: 'inherit',
    detached: true
  });

  console.log('✅ VS Code launched!');
  console.log('💡 Tip: Changes will sync automatically if watchers are running');
}

/**
 * Compile E2E test specifications
 */
async function compileE2ESpecs() {
  console.log('📦 Compiling E2E test specifications...');

  const tsconfigPath = 'platforms/e2e/vscode/tsconfig.json';
  const specsCompiledDir = path.join(PROJECT_ROOT, 'platforms/e2e/vscode/specs-compiled');

  await new Promise((resolve, reject) => {
    const compile = spawn('npx', ['tsc', '-p', tsconfigPath], {
      stdio: 'inherit',
      cwd: PROJECT_ROOT
    });
    compile.on('close', (code) => {
      if (code === 0) {
        console.log('✅ Test specifications compiled successfully!');
        resolve();
      } else {
        reject(new Error('Test compilation failed'));
      }
    });
  });

  // Ensure specs-compiled is treated as CommonJS so Mocha's require() works (repo has "type": "module")
  // Special case: Since we are using vscode-extension-tester, we need to ensure the specs-compiled directory is treated as CommonJS.
  fs.mkdirSync(specsCompiledDir, { recursive: true });
  fs.writeFileSync(
    path.join(specsCompiledDir, 'package.json'),
    JSON.stringify({ type: 'commonjs' }, null, 2)
  );
}

/**
 * Run VS Code E2E tests
 */
async function runE2ETests() {
  console.log('🧪 Running VS Code E2E tests...');

  const extensionPath = await ensureInstallation();
  const settingsPath = path.join(PATHS.E2E_CONFIG, 'settings.json');

  // Ensure E2E tools are installed
  console.log('🔧 Setting up E2E tools...');

  // Ensure test resources directory exists
  fs.mkdirSync(PATHS.TEST_RESOURCES, { recursive: true });

  await new Promise((resolve, reject) => {
    const setup = spawn('npx', ['extest', 'get-vscode', '--storage', PATHS.TEST_RESOURCES], {
      stdio: 'inherit',
      cwd: PROJECT_ROOT
    });
    setup.on('close', (code) => code === 0 ? resolve() : reject(new Error('E2E setup failed')));
  });

  await new Promise((resolve, reject) => {
    const setup = spawn('npx', ['extest', 'get-chromedriver', '--storage', PATHS.TEST_RESOURCES], {
      stdio: 'inherit',
      cwd: PROJECT_ROOT
    });
    setup.on('close', (code) => code === 0 ? resolve() : reject(new Error('ChromeDriver setup failed')));
  });

  // Compile test specs
  await compileE2ESpecs();

  // Run tests
  console.log('🧪 Running tests...');
  const testFiles = 'platforms/e2e/vscode/specs-compiled/specs/*.e2e.js';

  // Check if we're running in debug mode
  const isDebugMode = process.execArgv.some(arg => arg.startsWith('--inspect'));

  // Always use mocha config for timeout and other settings
  const mochaConfigPath = path.join(PATHS.E2E_CONFIG, '.mocharc.json');
  console.log(`⚙️  Using Mocha config: ${mochaConfigPath}`);

  // Open workspace that contains sfdx-project.json so the extension activates (workspaceContains:sfdx-project.json)
  // and the "Visualize" command appears in the command palette (when: sf.metadata.viz.ctx.showVisualizationButton).
  const e2eWorkspacePath = path.join(PATHS.TEST_DATA, 'sfdc-proj');

  const extestArgs = [
    'extest', 'run-tests',
    testFiles,
    '--storage', PATHS.TEST_RESOURCES,
    '-o', settingsPath,
    '-e', PATHS.INSTALLATION,
    '-m', mochaConfigPath,
    '-r', e2eWorkspacePath
  ];

  // Add debugging info if in debug mode
  if (isDebugMode) {
    console.log('🐛 Debug mode detected - configuring for debugging...');
  }

  await new Promise((resolve, reject) => {
    const spawnOptions = {
      stdio: 'inherit',
      cwd: PROJECT_ROOT
    };

    // Forward Node.js debug flags to ALL child processes
    if (isDebugMode) {
      spawnOptions.env = {
        ...process.env,
        NODE_OPTIONS: '--inspect=9229 --inspect-publish-uid=http'
      };
      console.log('🔍 Debug server will be available on port 9229');
      console.log('💡 In VS Code: Run "Debug E2E Tests" configuration to attach debugger');
      console.log('⚠️  Make sure to set breakpoints BEFORE attaching the debugger');
    }

    const tests = spawn('npx', extestArgs, spawnOptions);

    tests.on('close', (code) => {
      if (code === 0) {
        console.log('✅ E2E tests completed successfully!');
        resolve();
      } else {
        console.log(`❌ E2E tests failed with code ${code}`);
        reject(new Error('E2E tests failed'));
      }
    });
  });
}

/**
 * Clean all platform installations
 */
async function cleanAll() {
  console.log('🧹 Cleaning all platform installations...');

  const pathsToClean = [
    PATHS.INSTALLATION,
    PATHS.TEST_RESOURCES,
    path.join(PATHS.INSTALLATION, '../user-data'),
    path.join(PROJECT_ROOT, 'e2e/vscode/setup/specs-compiled')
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
    await new Promise((resolve, reject) => {
      const build = spawn('npm', ['run', 'build'], { stdio: 'inherit', cwd: PROJECT_ROOT });
      build.on('close', (code) => code === 0 ? resolve() : reject(new Error('Build failed')));
    });

    // 3. Sync plugins
    await syncPlugins();

    // 4. Start watchers in background
    console.log('\n👀 Starting watchers (TypeScript, React, Plugin sync)...');
    startWatchers();

    // Give watchers a moment to start
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 4. Launch VS Code
    console.log('\n🚀 Launching VS Code...');
    await launchVSCode(workspace);
  },

  async e2e() {
    console.log('🧪 Starting E2E testing workflow...\n');

    // 1. Ensure installation
    await ensureInstallation();

    // 2. Build plugins first
    console.log('🔨 Building plugins...');
    await new Promise((resolve, reject) => {
      const build = spawn('npm', ['run', 'build'], { stdio: 'inherit', cwd: PROJECT_ROOT });
      build.on('close', (code) => code === 0 ? resolve() : reject(new Error('Build failed')));
    });

    // 3. Sync plugins
    await syncPlugins();

    // 4. Run tests
    console.log('\n🧪 Running E2E tests...');
    await runE2ETests();
  },

  async 'e2e-compile'() {
    console.log('📦 Compiling E2E test specifications...\n');
    await compileE2ESpecs();
  },

  async setup() {
    console.log('📦 Setting up platform...\n');

    // Ensure directories exist
    fs.mkdirSync(PATHS.PACKAGES, { recursive: true });
    fs.mkdirSync(PATHS.INSTALLATION, { recursive: true });
    fs.mkdirSync(PATHS.TEST_RESOURCES, { recursive: true });

    // extest install-vsix needs a VS Code binary in storage; download it if not present
    console.log('🔧 Ensuring VS Code for extension install...');
    await new Promise((resolve, reject) => {
      const getCode = spawn('npx', ['extest', 'get-vscode', '--storage', PATHS.TEST_RESOURCES], {
        stdio: 'inherit',
        cwd: PROJECT_ROOT
      });
      getCode.on('close', (code) => (code === 0 ? resolve() : reject(new Error('VS Code download/setup failed'))));
    });

    // Download VSIX (prompt user for source)
    try {
      await downloadVSIX();
    } catch (error) {
      console.log('❌ Download failed. Please manually place a VSIX file in:');
      console.log(`   ${PATHS.PACKAGES}/`);
      console.log('   Then run: npm run vs:platform setup');
      throw error;
    }

    // Install extension
    await ensureInstallation();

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
    console.error('Commands: setup, sync, sync-plugin, clean, dev, e2e, e2e-compile');
    console.error('');
    console.error('Examples:');
    console.error('  npm run vs:dev                            # Development workflow');
    console.error('  npm run vs:e2e                            # E2E testing (full workflow)');
    console.error('  npm run vs:e2e:compile                    # Compile E2E test specs only');
    console.error('  npm run vs:platform setup                 # Setup VS Code extension');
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
