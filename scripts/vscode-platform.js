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
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { getScriptDir } from './script-utils.js';

const __dirname = getScriptDir(import.meta.url);

const PROJECT_ROOT = path.resolve(__dirname, '..');
const PLATFORM = 'vscode'; // For now, only VS Code

// Constants for GitHub repo and extension
const GITHUB_REPO = 'forcedotcom/salesforce-metadata-visualizer';
const EXTENSION_ID = 'salesforce.salesforcedx-metadata-visualizer-vscode';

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
 * Parse command-line flags from process.argv
 * @returns {{ local: boolean }} Parsed flags
 */
function parseFlags() {
  const args = process.argv.slice(3); // Skip node, script, command
  return {
    local: args.includes('--local')
  };
}

/**
 * Clean VSIX packages and installed extension for a fresh E2E run
 */
async function cleanE2EArtifacts() {
  console.log('🧹 Cleaning E2E artifacts for fresh run...');

  // Remove all VSIX files from packages directory
  if (fs.existsSync(PATHS.PACKAGES)) {
    const vsixFiles = fs.readdirSync(PATHS.PACKAGES).filter(f => f.endsWith('.vsix'));
    for (const vsix of vsixFiles) {
      const vsixPath = path.join(PATHS.PACKAGES, vsix);
      console.log(`   🗑️  Removing VSIX: ${vsix}`);
      fs.unlinkSync(vsixPath);
    }
  }

  // Remove installed extension directory (the metadata-visualizer extension only)
  if (fs.existsSync(PATHS.INSTALLATION)) {
    const extensionDirs = fs.readdirSync(PATHS.INSTALLATION).filter(dir =>
      dir.startsWith(EXTENSION_ID)
    );
    for (const dir of extensionDirs) {
      const dirPath = path.join(PATHS.INSTALLATION, dir);
      console.log(`   🗑️  Removing installed extension: ${dir}`);
      fs.rmSync(dirPath, { recursive: true, force: true });
    }

    // Remove cached extension metadata from extensions.json
    const extensionsJsonPath = path.join(PATHS.INSTALLATION, 'extensions.json');
    if (fs.existsSync(extensionsJsonPath)) {
      console.log(`   🗑️  Cleaning extensions.json cache...`);
      try {
        const extensionsData = JSON.parse(fs.readFileSync(extensionsJsonPath, 'utf8'));
        const filteredExtensions = extensionsData.filter(ext =>
          !ext.identifier.id.includes('salesforcedx-metadata-visualizer-vscode')
        );
        if (filteredExtensions.length !== extensionsData.length) {
          fs.writeFileSync(extensionsJsonPath, JSON.stringify(filteredExtensions, null, 2));
          console.log(`   ✅ Removed cached metadata-visualizer entry from extensions.json`);
        }
      } catch (error) {
        // If parsing fails, just delete the file and let VS Code rebuild it
        console.log(`   ⚠️  Couldn't parse extensions.json, removing it entirely...`);
        fs.unlinkSync(extensionsJsonPath);
      }
    }
  }

  // Remove VS Code state/cache that might prevent reinstallation
  const userDataDir = path.join(PATHS.INSTALLATION, '../user-data');
  if (fs.existsSync(userDataDir)) {
    console.log(`   🗑️  Removing VS Code user data cache...`);
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }

  // Remove vsix-extracted directory if it exists from previous failed run
  const extractDir = path.join(PATHS.PACKAGES, 'vsix-extracted');
  if (fs.existsSync(extractDir)) {
    console.log(`   🗑️  Removing vsix-extracted directory...`);
    fs.rmSync(extractDir, { recursive: true, force: true });
  }

  console.log('✅ E2E artifacts cleaned');
}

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
    dir.startsWith(EXTENSION_ID)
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
  // Note: extest install-vsix already uses --force internally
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
    dir.startsWith(EXTENSION_ID)
  );
  if (!extensionDir) {
    throw new Error(
      '❌ Extension was not found after install. Run: npm run vs:platform clean && npm run vs:platform setup'
    );
  }
  return path.join(PATHS.INSTALLATION, extensionDir);
}

/**
 * Download VSIX from GitHub Releases using gh CLI
 * Uses gh CLI which handles authentication automatically
 */
async function downloadVSIXWithGhCLI() {
  console.log('📥 Downloading from GitHub Releases via gh CLI...');

  // Download latest release VSIX using gh CLI
  const downloadResult = spawn('gh', [
    'release', 'download',
    '--repo', GITHUB_REPO,
    '--pattern', '*.vsix',
    '--dir', PATHS.PACKAGES
  ], {
    stdio: 'inherit'
  });

  await new Promise((resolve, reject) => {
    downloadResult.on('close', (code) => {
      if (code === 0) {
        // Find the downloaded VSIX to report success
        const vsixFiles = fs.readdirSync(PATHS.PACKAGES).filter(f => f.endsWith('.vsix'));
        if (vsixFiles.length > 0) {
          const vsixPath = path.join(PATHS.PACKAGES, vsixFiles[0]);
          const sizeKB = (fs.statSync(vsixPath).size / 1024).toFixed(0);
          console.log(`   ✅ Downloaded: ${vsixFiles[0]} (${sizeKB} KB)`);
          resolve();
        } else {
          reject(new Error('gh download succeeded but no VSIX file found'));
        }
      } else {
        reject(new Error(`gh release download failed with code ${code}`));
      }
    });
  });
}

/**
 * Get GitHub token for API authentication
 * Tries multiple sources in order: env var, gh CLI, none
 */
async function getGitHubToken() {
  // 1. Check GH_TOKEN or GITHUB_TOKEN env vars (gh CLI uses GH_TOKEN as primary)
  if (process.env.GH_TOKEN || process.env.GITHUB_TOKEN) {
    return process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  }

  // 2. Try to get token from gh CLI
  try {
    const ghAuthResult = spawn('gh', ['auth', 'token'], { stdio: 'pipe' });
    let token = '';
    ghAuthResult.stdout.on('data', (data) => {
      token += data.toString().trim();
    });

    await new Promise((resolve) => {
      ghAuthResult.on('close', resolve);
    });

    if (token && token.length > 0) {
      return token;
    }
  } catch {
    // gh auth token failed, continue without token
  }

  return null;
}

/**
 * Download VSIX from GitHub Releases using API + curl
 * Fallback method when gh CLI is not available
 */
async function downloadVSIXWithAPI() {
  console.log('📥 Downloading from GitHub Releases via API...');

  const GITHUB_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;

  // Get auth token
  const token = await getGitHubToken();
  const curlHeaders = token
    ? ['-H', `Authorization: token ${token}`]
    : [];

  if (token) {
    console.log('   🔑 Using authenticated GitHub API request');
  } else {
    console.log('   ⚠️  Using unauthenticated API request (subject to rate limits)');
  }

  // Fetch latest release metadata
  console.log(`   🔍 Fetching latest release info from GitHub API...`);
  const releaseResult = spawn('curl', ['-s', ...curlHeaders, GITHUB_API], {
    stdio: 'pipe'
  });

  let releaseData = '';
  releaseResult.stdout.on('data', (data) => {
    releaseData += data.toString();
  });

  await new Promise((resolve) => {
    releaseResult.on('close', resolve);
  });

  // Parse release metadata
  let parsedData;
  try {
    parsedData = JSON.parse(releaseData);
  } catch (error) {
    throw new Error(`Failed to parse GitHub API response: ${error.message}`);
  }

  // Check for API errors
  if (parsedData.message) {
    if (parsedData.message.includes('rate limit')) {
      throw new Error('GitHub API rate limit exceeded. Try: gh auth login OR set GITHUB_TOKEN env var');
    }
    throw new Error(`GitHub API error: ${parsedData.message}`);
  }

  // Find VSIX asset
  if (!parsedData.assets || parsedData.assets.length === 0) {
    throw new Error('No assets found in latest release');
  }

  const vsixAsset = parsedData.assets.find(asset => asset.name.endsWith('.vsix'));
  if (!vsixAsset) {
    throw new Error('No VSIX file found in latest release assets');
  }

  const vsixUrl = vsixAsset.browser_download_url;
  const vsixName = vsixAsset.name;
  const vsixPath = path.join(PATHS.PACKAGES, vsixName);

  console.log(`   📥 Downloading: ${vsixName} from ${parsedData.tag_name}`);
  console.log(`   🔗 URL: ${vsixUrl}`);

  // Download VSIX
  const downloadResult = spawn('curl', ['-L', '-o', vsixPath, vsixUrl], {
    stdio: 'inherit'
  });

  await new Promise((resolve, reject) => {
    downloadResult.on('close', (code) => {
      if (code === 0 && fs.existsSync(vsixPath) && fs.statSync(vsixPath).size > 0) {
        const sizeKB = (fs.statSync(vsixPath).size / 1024).toFixed(0);
        console.log(`   ✅ Downloaded: ${vsixPath} (${sizeKB} KB)`);
        resolve();
      } else {
        reject(new Error('Download failed or resulted in empty file'));
      }
    });
  });
}


/**
 * Download VSIX from OpenVSIX registry
 */
async function downloadVSIXFromOpenVSIX() {
  console.log('📥 Attempting OpenVSIX download...');

  const OPENVSX_API = `https://open-vsx.org/api/${EXTENSION_ID.replace('.', '/')}`;

  // Get extension metadata
  console.log('   🔍 Fetching extension metadata...');
  const metadataResult = spawn('curl', ['-s', OPENVSX_API], {
    stdio: 'pipe'
  });

  let metadata = '';
  metadataResult.stdout.on('data', (data) => {
    metadata += data.toString();
  });

  await new Promise((resolve) => {
    metadataResult.on('close', resolve);
  });

  const parsedMetadata = JSON.parse(metadata);
  if (!parsedMetadata.files || !parsedMetadata.files.download) {
    throw new Error('OpenVSIX download URL not found');
  }

  const vsixUrl = parsedMetadata.files.download;
  const vsixName = `${EXTENSION_ID}-${parsedMetadata.version}.vsix`;
  const vsixPath = path.join(PATHS.PACKAGES, vsixName);

  console.log(`   📥 Downloading: ${vsixName}`);

  const downloadResult = spawn('curl', ['-L', '-o', vsixPath, vsixUrl], {
    stdio: 'inherit'
  });

  await new Promise((resolve, reject) => {
    downloadResult.on('close', (code) => {
      if (code === 0 && fs.existsSync(vsixPath) && fs.statSync(vsixPath).size > 0) {
        console.log(`   ✅ Downloaded from OpenVSIX: ${vsixPath}`);
        resolve();
      } else {
        reject(new Error('Download failed'));
      }
    });
  });
}

/**
 * Check if a command is available
 */
async function isCommandAvailable(command) {
  try {
    await new Promise((resolve, reject) => {
      const check = spawn('which', [command], { stdio: 'pipe' });
      check.on('close', (code) => code === 0 ? resolve() : reject());
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Download VSIX with multiple fallback strategies
 */
async function downloadVSIX() {
  console.log('📥 Downloading latest VSIX...');

  // Ensure packages directory exists
  if (!fs.existsSync(PATHS.PACKAGES)) {
    fs.mkdirSync(PATHS.PACKAGES, { recursive: true });
  }

  // Check available tools
  const hasGh = await isCommandAvailable('gh');
  const hasCurl = await isCommandAvailable('curl');

  console.log(`   🔍 Available tools: ${hasGh ? 'gh' : ''}${hasGh && hasCurl ? ', ' : ''}${hasCurl ? 'curl' : ''}`);

  if (!hasGh && !hasCurl) {
    throw new Error('Neither gh CLI nor curl is available. Please install one of them.');
  }

  // Define strategies based on available tools
  const strategies = [];

  if (hasGh) {
    strategies.push({ name: 'gh CLI', fn: downloadVSIXWithGhCLI });
  }

  if (hasCurl) {
    strategies.push({ name: 'GitHub API', fn: downloadVSIXWithAPI });
    strategies.push({ name: 'OpenVSIX Registry', fn: downloadVSIXFromOpenVSIX });
  }

  let lastError;
  for (const strategy of strategies) {
    try {
      await strategy.fn();
      console.log(`✅ Successfully downloaded VSIX using: ${strategy.name}`);
      return;
    } catch (error) {
      console.log(`⚠️  ${strategy.name} failed: ${error.message}`);
      lastError = error;
    }
  }

  // All strategies failed
  throw new Error(
    `❌ Failed to download VSIX using all methods.\n` +
    `Last error: ${lastError.message}\n\n` +
    `Troubleshooting:\n` +
    `1. Install gh CLI: https://cli.github.com/ and run 'gh auth login'\n` +
    `2. OR set GITHUB_TOKEN env var for API access\n` +
    `3. Check network connectivity\n` +
    `4. Manually download VSIX from https://github.com/forcedotcom/salesforce-metadata-visualizer/releases\n` +
    `   and place it in: ${PATHS.PACKAGES}/`
  );
}

/**
 * Repackage downloaded VSIX with local plugin dist/ assets overlaid
 */
async function repackageVSIXWithLocal() {
  console.log('📦 Repackaging VSIX with local plugin assets...');

  // Validate dist/plugins exists
  if (!fs.existsSync(PATHS.DIST)) {
    throw new Error('❌ dist/plugins/ not found. Run: npm run build');
  }

  // Find the downloaded VSIX
  const vsixFiles = fs.readdirSync(PATHS.PACKAGES).filter(f => f.endsWith('.vsix'));
  if (vsixFiles.length === 0) {
    throw new Error('❌ No VSIX found in packages directory');
  }

  const vsixName = vsixFiles[0];
  const vsixPath = path.join(PATHS.PACKAGES, vsixName);
  const extractDir = path.join(PATHS.PACKAGES, 'vsix-extracted');

  // Clean any previous extraction
  if (fs.existsSync(extractDir)) {
    fs.rmSync(extractDir, { recursive: true, force: true });
  }
  fs.mkdirSync(extractDir, { recursive: true });

  // Check for unzip dependency
  try {
    await new Promise((resolve, reject) => {
      const check = spawn('which', ['unzip'], { stdio: 'pipe' });
      check.on('close', (code) => code === 0 ? resolve() : reject());
    });
  } catch {
    throw new Error('❌ unzip is required for repackaging VSIX');
  }

  // Extract VSIX (it's a ZIP)
  console.log(`   📂 Extracting: ${vsixName}`);
  await new Promise((resolve, reject) => {
    const unzip = spawn('unzip', ['-o', vsixPath, '-d', extractDir], {
      stdio: 'inherit',
      cwd: PROJECT_ROOT
    });
    unzip.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`❌ VSIX extraction failed with code ${code}`));
    });
  });

  // Overlay local dist/plugins/* into extension/dist/plugins/
  const targetPluginsDir = path.join(extractDir, 'extension', 'dist', 'plugins');
  console.log(`   📂 Overlaying local plugins into VSIX...`);
  console.log(`      From: ${PATHS.DIST}`);
  console.log(`      To:   ${targetPluginsDir}`);

  // Ensure target plugins directory exists
  fs.mkdirSync(targetPluginsDir, { recursive: true });

  // Copy each local plugin
  const plugins = fs.readdirSync(PATHS.DIST).filter(item =>
    fs.statSync(path.join(PATHS.DIST, item)).isDirectory()
  );

  for (const plugin of plugins) {
    const srcPath = path.join(PATHS.DIST, plugin);
    const destPath = path.join(targetPluginsDir, plugin);

    // Remove existing plugin in extracted VSIX
    if (fs.existsSync(destPath)) {
      fs.rmSync(destPath, { recursive: true, force: true });
    }

    await copyDirectory(srcPath, destPath);
    console.log(`      ✅ Overlaid: ${plugin}`);
  }

  // Remove original VSIX and repackage
  fs.unlinkSync(vsixPath);

  // Check for zip dependency
  try {
    await new Promise((resolve, reject) => {
      const check = spawn('which', ['zip'], { stdio: 'pipe' });
      check.on('close', (code) => code === 0 ? resolve() : reject());
    });
  } catch {
    throw new Error('❌ zip is required for repackaging VSIX');
  }

  // Repackage as VSIX (ZIP from the extracted directory)
  // VSIX format requires files at root level (extension/, [Content_Types].xml, etc.)
  console.log(`   📦 Repackaging as: ${vsixName}`);
  await new Promise((resolve, reject) => {
    const zip = spawn('zip', ['-r', vsixPath, '.'], {
      stdio: 'inherit',
      cwd: extractDir
    });
    zip.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`❌ VSIX repackaging failed with code ${code}`));
    });
  });

  // Clean up extraction directory
  fs.rmSync(extractDir, { recursive: true, force: true });

  console.log(`✅ Repackaged VSIX with local plugins: ${vsixName}`);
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
    PATHS.PACKAGES,
    PATHS.INSTALLATION,
    PATHS.TEST_RESOURCES,
    path.join(PATHS.INSTALLATION, '../user-data'),
    path.join(PROJECT_ROOT, 'platforms/e2e/vscode/specs-compiled')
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

    // 5. Launch VS Code
    console.log('\n🚀 Launching VS Code...');
    await launchVSCode(workspace);
  },

  async e2e() {
    const flags = parseFlags();
    const mode = flags.local ? 'LOCAL' : 'RELEASE';
    console.log(`🧪 Starting E2E testing workflow [${mode} mode]...\n`);

    // 1. Always clean existing artifacts
    await cleanE2EArtifacts();

    // 2. Always download fresh VSIX
    console.log('\n📥 Downloading fresh VSIX...');
    await downloadVSIX();

    // 3. Local mode: build + repackage
    if (flags.local) {
      console.log('\n🔨 Building plugins for local overlay...');
      await new Promise((resolve, reject) => {
        const build = spawn('npm', ['run', 'build'], { stdio: 'inherit', cwd: PROJECT_ROOT });
        build.on('close', (code) => code === 0 ? resolve() : reject(new Error('Build failed')));
      });

      await repackageVSIXWithLocal();
    }

    // 4. Install the VSIX (fresh or repackaged)
    await ensureInstallation();

    // 5. Run tests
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

    // Clear existing VSIX files and download fresh
    const existingVsix = fs.readdirSync(PATHS.PACKAGES).filter(file => file.endsWith('.vsix'));
    for (const vsix of existingVsix) {
      console.log(`   🗑️  Removing old VSIX: ${vsix}`);
      fs.unlinkSync(path.join(PATHS.PACKAGES, vsix));
    }

    console.log('📥 Downloading latest VSIX from GitHub...');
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
    console.error('  npm run vs:e2e                            # E2E testing (latest release)');
    console.error('  npm run vs:e2e:local                      # E2E testing (local plugins overlaid)');
    console.error('  npm run vs:e2e -- --local                 # E2E testing (local plugins overlaid, alternative)');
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
