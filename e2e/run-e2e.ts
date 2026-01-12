/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { E2ETestRunner, type E2ETestConfig } from '@salesforce/metadata-core-sdk';
import * as path from 'path';

/**
 * Main entry point for running E2E tests in the plugins repository
 */
async function runE2ETests() {
  console.log('🚀 Starting Salesforce Metadata Visualizer E2E Tests');
  console.log('');

  const config: E2ETestConfig = {
    // Required: Path to this plugin repository
    pluginRepoPath: process.cwd(),

    // Framework configuration - uses environment variables or defaults
    frameworkRepoUrl: process.env.FRAMEWORK_REPO_URL, // Auto-detects if not set
    frameworkRef: process.env.FRAMEWORK_REF || 'main',

    // Test execution configuration from environment or defaults
    useCachedBuild: process.env.E2E_USE_CACHE !== 'false', // Default: true
    testTimeout: parseInt(process.env.E2E_TIMEOUT || '60000'),
    headless: process.env.E2E_HEADLESS !== 'false', // Default: true

    // Optional: Additional VS Code extensions to install
    additionalExtensions: process.env.E2E_EXTENSIONS?.split(',').map((ext) => ext.trim()),

    // Environment variables for tests
    testEnvironment: {
      NODE_ENV: 'test',
      // Pass through any E2E_TEST_* environment variables
      ...Object.fromEntries(
        Object.entries(process.env)
          .filter(([key]) => key.startsWith('E2E_TEST_'))
          .map(([key, value]) => [key.replace('E2E_TEST_', ''), value])
      ),
    },
  };

  const testRunner = new E2ETestRunner(config);

  try {
    const result = await testRunner.runTests();

    // Print results
    console.log('');
    console.log('📊 Test Results:');
    console.log('================');
    console.log(`Total tests: ${result.totalTests}`);
    console.log(`Passed: ${result.passedTests} ✅`);
    console.log(`Failed: ${result.failedTests} ${result.failedTests > 0 ? '❌' : ''}`);
    console.log(`Skipped: ${result.skippedTests}`);
    console.log(`Duration: ${(result.duration / 1000).toFixed(2)}s`);
    console.log('');

    if (result.failures.length > 0) {
      console.log('💥 Test Failures:');
      console.log('=================');
      result.failures.forEach((failure, index) => {
        console.log(`${index + 1}. ${failure.testName}`);
        console.log(`   Error: ${failure.error}`);
        if (failure.stackTrace) {
          console.log(`   Stack: ${failure.stackTrace}`);
        }
        console.log('');
      });
    }

    // Exit with appropriate code
    process.exit(result.success ? 0 : 1);
  } catch (error) {
    console.error('💥 E2E Test execution failed:');
    console.error(error);
    process.exit(1);
  }
}

// Handle uncaught errors
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

// Run the tests
runE2ETests();
