#!/usr/bin/env node
/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync } from 'fs';
import { rm } from 'fs/promises';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');

/**
 * VS Code Platform Cleanup Script
 *
 * Removes all generated folders and artifacts specific to VS Code platform testing:
 * - platforms/e2e/vscode/specs-compiled (compiled E2E tests)
 * - platforms/user-dir/vscode (VS Code test instance)
 * - platforms/user-dir/test-resources (E2E test artifacts)
 * - platforms/user-dir/user-data (VS Code user data directory)
 */

const foldersToClean = [
  'platforms/e2e/vscode/specs-compiled',
  'platforms/user-dir/vscode',
  'platforms/user-dir/test-resources',
  'platforms/user-dir/user-data'
];

async function cleanupFolder(folderPath) {
  const fullPath = join(projectRoot, folderPath);

  if (existsSync(fullPath)) {
    try {
      await rm(fullPath, { recursive: true, force: true });
      console.log(`🗑️  Cleaned: ${folderPath}`);
    } catch (error) {
      console.warn(`⚠️  Warning: Could not clean ${folderPath}: ${error.message}`);
    }
  } else {
    console.log(`✅ Already clean: ${folderPath}`);
  }
}

async function main() {
  console.log('🧹 Cleaning VS Code platform artifacts...\n');

  for (const folder of foldersToClean) {
    await cleanupFolder(folder);
  }

  console.log('\n✨ VS Code platform cleanup complete!');
}

main().catch((error) => {
  console.error('❌ Cleanup failed:', error);
  process.exit(1);
});
