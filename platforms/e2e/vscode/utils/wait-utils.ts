/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { VSBrowser } from 'vscode-extension-tester';
import { Duration, pause } from '@salesforce/salesforcedx-vscode-test-tools/lib/src/core/index.js';
import { DEFAULT_TIMEOUTS, KEYBOARD_KEYS, RETRY_CONFIG } from './constants.js';

/**
 * Common wait and retry patterns for E2E tests
 * Provides consistent timeout handling and retry logic across all test utilities
 */
export class WaitUtils {
  /**
   * Generic wait utility with retry logic and custom error messages
   *
   * @example
   * ```typescript
   * const element = await WaitUtils.waitWithRetry(
   *   async () => driver.findElement({ css: '.my-element' }),
   *   10000,
   *   'Element not found',
   *   500
   * );
   * ```
   */
  static async waitWithRetry<T>(
    condition: () => Promise<T>,
    timeout: number = DEFAULT_TIMEOUTS.ELEMENT_APPEAR,
    errorMessage: string = 'Wait condition not met'
  ): Promise<T> {
    const driver = VSBrowser.instance.driver;

    return driver.wait(
      async () => {
        try {
          const result = await condition();
          return result || false;
        } catch {
          return false;
        }
      },
      timeout,
      errorMessage
    ) as Promise<T>;
  }

  /**
   * Wait for a condition to be true with boolean return
   *
   * @example
   * ```typescript
   * await WaitUtils.waitForCondition(
   *   async () => (await element.isDisplayed()),
   *   5000,
   *   'Element not visible'
   * );
   * ```
   */
  static async waitForCondition(
    condition: () => Promise<boolean>,
    timeout: number = DEFAULT_TIMEOUTS.ELEMENT_APPEAR,
    errorMessage: string = 'Condition not met'
  ): Promise<void> {
    await this.waitWithRetry(
      async () => {
        const result = await condition();
        return result ? true : false;
      },
      timeout,
      errorMessage
    );
  }

  /**
   * Dismiss dialogs by pressing Escape multiple times
   * Useful for cleanup to ensure no dialogs are blocking subsequent operations
   *
   * @example
   * ```typescript
   * await WaitUtils.dismissDialogs(3, 200);
   * ```
   */
  static async dismissDialogs(
    count: number = 3,
    interval: number = DEFAULT_TIMEOUTS.DIALOG_DISMISS
  ): Promise<void> {
    const driver = VSBrowser.instance.driver;

    for (let i = 0; i < count; i++) {
      await driver.actions().sendKeys(KEYBOARD_KEYS.ESCAPE).perform();
      await pause(Duration.milliseconds(interval));
    }
  }

  /**
   * Wait for an element to be present and visible
   *
   * @example
   * ```typescript
   * const element = await WaitUtils.waitForElementVisible('.my-selector', 10000);
   * ```
   */
  static async waitForElementVisible(
    selector: string,
    timeout: number = DEFAULT_TIMEOUTS.ELEMENT_APPEAR
  ): Promise<any> {
    const driver = VSBrowser.instance.driver;

    return this.waitWithRetry(
      async () => {
        const element = await driver.findElement({ css: selector });
        const isDisplayed = await element.isDisplayed();
        return isDisplayed ? element : false;
      },
      timeout,
      `Element with selector "${selector}" not visible`
    );
  }

  /**
   * Wait for multiple elements to be present
   *
   * @example
   * ```typescript
   * const elements = await WaitUtils.waitForElements(['.btn', '.panel'], 5000);
   * ```
   */
  static async waitForElements(
    selectors: string[],
    timeout: number = DEFAULT_TIMEOUTS.ELEMENT_APPEAR
  ): Promise<any[]> {
    const driver = VSBrowser.instance.driver;

    return this.waitWithRetry(
      async () => {
        const elements = [];
        for (const selector of selectors) {
          const found = await driver.findElements({ css: selector });
          if (found.length === 0) {
            throw new Error(`Selector ${selector} not found`);
          }
          elements.push(...found);
        }
        return elements as any[];
      },
      timeout,
      `Not all elements found for selectors: ${selectors.join(', ')}`
    );
  }

  /**
   * Wait for an element to be clickable (present, visible, and enabled)
   *
   * @example
   * ```typescript
   * const button = await WaitUtils.waitForElementClickable('.submit-btn');
   * await button.click();
   * ```
   */
  static async waitForElementClickable(
    selector: string,
    timeout: number = DEFAULT_TIMEOUTS.ELEMENT_CLICKABLE
  ): Promise<any> {
    const driver = VSBrowser.instance.driver;

    return this.waitWithRetry(
      async () => {
        const element = await driver.findElement({ css: selector });
        const isDisplayed = await element.isDisplayed();
        const isEnabled = await element.isEnabled();
        return isDisplayed && isEnabled ? element : false;
      },
      timeout,
      `Element with selector "${selector}" not clickable`
    );
  }

  /**
   * Simple pause utility with Duration support
   *
   * @example
   * ```typescript
   * await WaitUtils.sleep(2000); // 2 seconds
   * ```
   */
  static async sleep(milliseconds: number): Promise<void> {
    await pause(Duration.milliseconds(milliseconds));
  }

  /**
   * Wait for an element to disappear
   *
   * @example
   * ```typescript
   * await WaitUtils.waitForElementToDisappear('.loading-spinner', 10000);
   * ```
   */
  static async waitForElementToDisappear(
    selector: string,
    timeout: number = DEFAULT_TIMEOUTS.ELEMENT_APPEAR
  ): Promise<void> {
    const driver = VSBrowser.instance.driver;

    await this.waitForCondition(
      async () => {
        try {
          const elements = await driver.findElements({ css: selector });
          return elements.length === 0;
        } catch {
          return true; // Element not found means it disappeared
        }
      },
      timeout,
      `Element with selector "${selector}" did not disappear`
    );
  }

  /**
   * Retry an operation with exponential backoff
   *
   * @example
   * ```typescript
   * const result = await WaitUtils.retryWithBackoff(
   *   async () => await someFlakeyOperation(),
   *   3, // max retries
   *   1000 // initial delay
   * );
   * ```
   */
  static async retryWithBackoff<T>(
    operation: () => Promise<T>,
    maxRetries: number = RETRY_CONFIG.MAX_RETRIES,
    initialDelay: number = RETRY_CONFIG.DEFAULT_INTERVAL
  ): Promise<T> {
    let lastError: Error;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error as Error;

        if (attempt < maxRetries) {
          const delay = initialDelay * Math.pow(2, attempt);
          await this.sleep(delay);
        }
      }
    }

    throw lastError!;
  }
}
