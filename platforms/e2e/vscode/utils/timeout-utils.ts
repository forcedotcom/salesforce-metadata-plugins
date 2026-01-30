/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Timeout configuration utilities for E2E tests.
 * Provides a centralized way to manage test timeouts with sensible defaults
 * and the ability for test authors to override when needed.
 */

/**
 * Default timeout values for different types of E2E operations (in milliseconds)
 */
export const DEFAULT_TIMEOUTS = {
  /** Default timeout for most E2E tests (60 seconds) */
  DEFAULT: 60000,
  /** Timeout for quick operations like tab checks (15 seconds) */
  QUICK: 15000,
  /** Timeout for standard operations like file opening (30 seconds) */
  STANDARD: 30000,
  /** Timeout for complex operations like webview loading (60 seconds) */
  EXTENDED: 60000,
  /** Timeout for very slow operations like large file processing (120 seconds) */
  LONG: 120000,
} as const;

/**
 * Configuration options for test timeouts
 */
export interface TimeoutConfig {
  /** Timeout for the entire test suite (describe block) */
  suite?: number;
  /** Timeout for individual tests (it blocks) */
  test?: number;
}

/**
 * Apply timeout configuration to a Mocha suite or test context.
 *
 * @example
 * // In a describe block - applies to all tests in the suite
 * describe('My Tests', function () {
 *   applyTimeout(this, { suite: DEFAULT_TIMEOUTS.EXTENDED });
 *
 *   it('test 1', async () => { ... });
 *   it('test 2', async () => { ... });
 * });
 *
 * @example
 * // In an individual test - overrides suite timeout
 * it('slow test', async function () {
 *   applyTimeout(this, { test: DEFAULT_TIMEOUTS.LONG });
 *   // ... test implementation
 * });
 *
 * @param context - The Mocha context (this) from describe or it block
 * @param config - Timeout configuration
 */
export function applyTimeout(context: Mocha.Context | Mocha.Suite, config: TimeoutConfig): void {
  if (config.suite !== undefined) {
    context.timeout(config.suite);
  }
  if (config.test !== undefined) {
    context.timeout(config.test);
  }
}

/**
 * Helper function to set timeout for a test suite.
 * Use this in describe blocks to set the default timeout for all tests.
 *
 * @example
 * describe('My Tests', function () {
 *   setSuiteTimeout(this, DEFAULT_TIMEOUTS.EXTENDED);
 *   // All tests inherit this timeout unless overridden
 * });
 *
 * @param context - The Mocha suite context (this)
 * @param timeout - Timeout in milliseconds
 */
export function setSuiteTimeout(
  context: Mocha.Suite,
  timeout: number = DEFAULT_TIMEOUTS.DEFAULT
): void {
  context.timeout(timeout);
}

/**
 * Helper function to set timeout for an individual test.
 * Use this in it blocks to override the suite timeout.
 *
 * @example
 * it('slow operation', async function () {
 *   setTestTimeout(this, DEFAULT_TIMEOUTS.LONG);
 *   // ... test implementation
 * });
 *
 * @param context - The Mocha test context (this)
 * @param timeout - Timeout in milliseconds
 */
export function setTestTimeout(context: Mocha.Context, timeout: number): void {
  context.timeout(timeout);
}

/**
 * Decorator-style helper for common timeout scenarios.
 * Returns a function that can be used to configure timeouts.
 *
 * @example
 * describe('My Tests', function () {
 *   withTimeout(this).extended(); // 60s for all tests
 *
 *   it('test 1', async () => { ... });
 *
 *   it('slow test', async function () {
 *     withTimeout(this).long(); // Override to 120s for this test
 *     // ... test implementation
 *   });
 * });
 */
export function withTimeout(context: Mocha.Context | Mocha.Suite) {
  return {
    /** Set quick timeout (15 seconds) */
    quick: () => context.timeout(DEFAULT_TIMEOUTS.QUICK),
    /** Set standard timeout (30 seconds) */
    standard: () => context.timeout(DEFAULT_TIMEOUTS.STANDARD),
    /** Set extended timeout (60 seconds) - default for E2E */
    extended: () => context.timeout(DEFAULT_TIMEOUTS.EXTENDED),
    /** Set long timeout (120 seconds) */
    long: () => context.timeout(DEFAULT_TIMEOUTS.LONG),
    /** Set custom timeout */
    custom: (ms: number) => context.timeout(ms),
  };
}
