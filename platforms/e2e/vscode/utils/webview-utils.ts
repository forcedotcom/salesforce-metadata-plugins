/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { VSBrowser, WebElement, WebView } from 'vscode-extension-tester';
import { pause, Duration } from '@salesforce/salesforcedx-vscode-test-tools/lib/src/core/index.js';
import { DEFAULT_TIMEOUTS } from './constants.js';
import { WaitUtils } from './wait-utils.js';
import { EditorUtils } from './editor-utils.js';

/**
 * Clean webview interaction utilities for E2E testing
 * Handles only VS Code webview iframe access - stops at document level
 * All content-specific selectors must be passed as parameters
 */
export class WebviewUtils {
  /**
   * Execute a function within the webview iframe context
   * Automatically handles frame switching and cleanup
   * This is the core method that provides access to the webview document
   */
  static async withWebviewFrame<T>(callback: () => Promise<T>): Promise<T> {
    const webview = new WebView();
    await webview.switchToFrame();

    try {
      return await callback();
    } finally {
      await webview.switchBack();
    }
  }

  /**
   * Wait for a specific webview tab to appear in VS Code
   * @param tabName - Name of the tab to wait for (must be provided)
   * @param timeout - Timeout in milliseconds
   */
  static async waitForWebviewTab(
    tabName: string,
    timeout: number = DEFAULT_TIMEOUTS.WEBVIEW_LOAD
  ): Promise<void> {
    if (!tabName) {
      throw new Error('Tab name must be provided - utils cannot assume tab names');
    }
    await EditorUtils.waitForEditorTab(tabName, timeout);

    // Allow webview iframe to initialize after tab creation
    // This prevents race conditions where frame switching fails before iframe is ready
    await pause(Duration.milliseconds(300));
  }

  /**
   * Verify that webview content has loaded by checking for a specific element
   * @param contentSelector - CSS selector to check for (required)
   * @param timeout - Timeout in milliseconds
   */
  static async verifyWebviewContent(
    contentSelector: string,
    timeout: number = DEFAULT_TIMEOUTS.CONTENT_LOAD
  ): Promise<void> {
    if (!contentSelector) {
      throw new Error('Content selector must be provided - utils cannot assume selectors');
    }

    const webview = new WebView();
    await webview.switchToFrame();

    try {
      await WaitUtils.waitForCondition(
        async () => {
          try {
            const driver = VSBrowser.instance.driver;
            const element = await driver.findElement({ css: contentSelector });
            return await element.isDisplayed();
          } catch {
            return false;
          }
        },
        timeout,
        `Webview content with selector "${contentSelector}" did not load`
      );
    } finally {
      await webview.switchBack();
    }
  }

  /**
   * Validate a condition within the webview content
   * Executes a custom validation function inside the webview frame context and returns the result
   *
   * @param validator - Function that receives the WebDriver and performs validation, returning boolean
   * @param timeout - Optional timeout for the validation (not used for simple validation, but available for retry logic)
   * @returns Promise<boolean> - Result of the validation
   *
   * @example
   * ```typescript
   * // Check if body is displayed
   * const isBodyVisible = await WebviewUtils.validateWebviewCondition(
   *   async (driver) => {
   *     const body = await driver.findElement({ css: 'body' });
   *     return await body.isDisplayed();
   *   }
   * );
   * expect(isBodyVisible).to.equal(true);
   *
   * // Check if specific element exists
   * const hasVisualization = await WebviewUtils.validateWebviewCondition(
   *   async (driver) => {
   *     const elements = await driver.findElements({ css: '.visualization' });
   *     return elements.length > 0;
   *   }
   * );
   * ```
   */
  static async validateWebviewCondition(
    validator: (driver: any) => Promise<boolean>
  ): Promise<boolean> {
    return this.withWebviewFrame(async () => {
      const driver = VSBrowser.instance.driver;
      try {
        return await validator(driver);
      } catch {
        return false;
      }
    });
  }

  /**
   * Check if an element exists and is displayed in the webview
   *
   * @param selector - CSS selector (required)
   * @param timeout - Timeout in milliseconds
   * @returns Promise<boolean> - True if element exists and is displayed, false otherwise
   *
   * @example
   * ```typescript
   * const isVisible = await WebviewUtils.isElementVisibleInWebview('body');
   * expect(isVisible).to.equal(true);
   * ```
   */
  static async isElementVisibleInWebview(selector: string): Promise<boolean> {
    if (!selector) {
      return false;
    }

    return this.withWebviewFrame(async () => {
      try {
        const driver = VSBrowser.instance.driver;
        const element = await driver.findElement({ css: selector });
        return await element.isDisplayed();
      } catch {
        return false;
      }
    });
  }

  /**
   * Check if an element with specific text exists in the webview
   *
   * @param selector - CSS selector (required)
   * @param expectedText - Expected text content
   * @param timeout - Timeout in milliseconds
   * @returns Promise<boolean> - True if element exists with matching text, false otherwise
   *
   * @example
   * ```typescript
   * const hasTitle = await WebviewUtils.hasElementWithText('h1', 'My Title');
   * expect(hasTitle).to.equal(true);
   * ```
   */
  static async hasElementWithText(selector: string, expectedText: string): Promise<boolean> {
    if (!selector) {
      throw new Error('Selector must be provided - utils cannot assume content selectors');
    }

    return this.withWebviewFrame(async () => {
      try {
        const driver = VSBrowser.instance.driver;
        const element = await driver.findElement({ css: selector });
        const text = await element.getText();
        return text === expectedText;
      } catch {
        return false;
      }
    });
  }

  /**
   * Check if elements matching a selector exist in the webview
   *
   * @param selector - CSS selector (required)
   * @param minCount - Minimum number of elements expected (default: 1)
   * @returns Promise<boolean> - True if at least minCount elements exist, false otherwise
   *
   * @example
   * ```typescript
   * const hasItems = await WebviewUtils.hasElementsInWebview('.list-item', 3);
   * expect(hasItems).to.equal(true);
   * ```
   */
  static async hasElementsInWebview(selector: string, minCount: number = 1): Promise<boolean> {
    if (!selector) {
      throw new Error('Selector must be provided - utils cannot assume content selectors');
    }

    return this.withWebviewFrame(async () => {
      try {
        const driver = VSBrowser.instance.driver;
        const elements = await driver.findElements({ css: selector });
        return elements.length >= minCount;
      } catch {
        return false;
      }
    });
  }

  /**
   * Execute operations on a single element within the webview
   * Finds the element and passes it to a callback for custom operations
   * The element becomes stale after this method returns, so all operations must be done in the callback
   *
   * @param selector - CSS selector (required)
   * @param callback - Function that receives the WebElement and performs operations
   * @param timeout - Timeout in milliseconds
   * @returns Result from the callback
   *
   * @example
   * ```typescript
   * // Get element text
   * const text = await WebviewUtils.withElement('.title', async (element) => {
   *   return await element.getText();
   * });
   *
   * // Check multiple properties
   * const isValid = await WebviewUtils.withElement('.button', async (element) => {
   *   const isEnabled = await element.isEnabled();
   *   const isVisible = await element.isDisplayed();
   *   return isEnabled && isVisible;
   * });
   *
   * // Get attribute value
   * const dataId = await WebviewUtils.withElement('.entity', async (element) => {
   *   return await element.getAttribute('data-id');
   * });
   * ```
   */
  static async withElement<T>(
    selector: string,
    callback: (element: WebElement) => Promise<T>,
    timeout: number = DEFAULT_TIMEOUTS.ELEMENT_APPEAR
  ): Promise<T> {
    if (!selector) {
      throw new Error('Selector must be provided - utils cannot assume content selectors');
    }

    return this.withWebviewFrame(async () => {
      await WaitUtils.waitForElementVisible(selector, timeout);
      const driver = VSBrowser.instance.driver;
      const element = await driver.findElement({ css: selector });
      return await callback(element);
    });
  }

  /**
   * Execute operations on multiple elements within the webview
   * Finds all matching elements and passes them to a callback for custom operations
   * The elements become stale after this method returns, so all operations must be done in the callback
   *
   * @param selector - CSS selector (required)
   * @param callback - Function that receives the WebElement array and performs operations
   * @param timeout - Timeout in milliseconds
   * @returns Result from the callback
   *
   * @example
   * ```typescript
   * // Get count of elements
   * const count = await WebviewUtils.withElements('.item', async (elements) => {
   *   return elements.length;
   * });
   *
   * // Get all text values
   * const texts = await WebviewUtils.withElements('.item', async (elements) => {
   *   return await Promise.all(elements.map(el => el.getText()));
   * });
   *
   * // Check if all elements are visible
   * const allVisible = await WebviewUtils.withElements('.item', async (elements) => {
   *   const visibilities = await Promise.all(elements.map(el => el.isDisplayed()));
   *   return visibilities.every(v => v);
   * });
   * ```
   */
  static async withElements<T>(
    selector: string,
    callback: (elements: WebElement[]) => Promise<T>,
    timeout: number = DEFAULT_TIMEOUTS.ELEMENT_APPEAR
  ): Promise<T> {
    if (!selector) {
      throw new Error('Selector must be provided - utils cannot assume content selectors');
    }

    return this.withWebviewFrame(async () => {
      await WaitUtils.waitForCondition(
        async () => {
          const driver = VSBrowser.instance.driver;
          const elements = await driver.findElements({ css: selector });
          return elements.length > 0;
        },
        timeout,
        `No elements found for selector: ${selector}`
      );

      const driver = VSBrowser.instance.driver;
      const elements = await driver.findElements({ css: selector });
      return await callback(elements);
    });
  }

  /**
   * Click on an element within the webview by selector
   * @param selector - CSS selector (required)
   * @param timeout - Timeout in milliseconds
   */
  static async clickElementInWebview(
    selector: string,
    timeout: number = DEFAULT_TIMEOUTS.ELEMENT_CLICKABLE
  ): Promise<void> {
    if (!selector) {
      throw new Error('Selector must be provided - utils cannot assume content selectors');
    }

    await this.withWebviewFrame(async () => {
      const element = await WaitUtils.waitForElementClickable(selector, timeout);
      await element.click();
    });
  }

  /**
   * Get text content from an element within the webview
   * @param selector - CSS selector (required)
   * @param timeout - Timeout in milliseconds
   */
  static async getElementText(
    selector: string,
    timeout: number = DEFAULT_TIMEOUTS.ELEMENT_APPEAR
  ): Promise<string> {
    if (!selector) {
      throw new Error('Selector must be provided - utils cannot assume content selectors');
    }

    return this.withWebviewFrame(async () => {
      const element = await WaitUtils.waitForElementVisible(selector, timeout);
      return await element.getText();
    });
  }

  /**
   * Check if an element exists in the webview
   * @param selector - CSS selector (required)
   * @param timeout - Timeout in milliseconds
   */
  static async elementExists(
    selector: string,
    timeout: number = DEFAULT_TIMEOUTS.SHORT
  ): Promise<boolean> {
    if (!selector) {
      throw new Error('Selector must be provided - utils cannot assume content selectors');
    }

    return this.withWebviewFrame(async () => {
      try {
        const driver = VSBrowser.instance.driver;
        await driver.wait(async () => {
          const elements = await driver.findElements({ css: selector });
          return elements.length > 0;
        }, timeout);
        return true;
      } catch {
        return false;
      }
    });
  }

  /**
   * Wait for an element to have a specific CSS class
   * @param selector - CSS selector (required)
   * @param className - Class name to wait for (required)
   * @param timeout - Timeout in milliseconds
   */
  static async waitForElementClass(
    selector: string,
    className: string,
    timeout: number = DEFAULT_TIMEOUTS.ELEMENT_APPEAR
  ): Promise<void> {
    if (!selector || !className) {
      throw new Error(
        'Both selector and className must be provided - utils cannot assume content specifics'
      );
    }

    await this.withWebviewFrame(async () => {
      await WaitUtils.waitForCondition(
        async () => {
          try {
            const driver = VSBrowser.instance.driver;
            const element = await driver.findElement({ css: selector });
            const classes = await element.getAttribute('class');
            return !!(classes && classes.includes(className));
          } catch {
            return false;
          }
        },
        timeout,
        `Element "${selector}" did not get class "${className}"`
      );
    });
  }

  /**
   * Scroll to an element within the webview
   * @param selector - CSS selector (required)
   * @param behavior - Scroll behavior
   * @param block - Vertical alignment
   */
  static async scrollToElement(
    selector: string,
    behavior: 'auto' | 'smooth' = 'auto',
    block: 'start' | 'center' | 'end' | 'nearest' = 'start'
  ): Promise<void> {
    if (!selector) {
      throw new Error('Selector must be provided - utils cannot assume content selectors');
    }

    await this.withWebviewFrame(async () => {
      const driver = VSBrowser.instance.driver;
      const element = await driver.findElement({ css: selector });
      await driver.executeScript(
        `arguments[0].scrollIntoView({ behavior: '${behavior}', block: '${block}' });`,
        element
      );
    });
  }

  /**
   * Take a screenshot of the webview content
   */
  static async takeWebviewScreenshot(): Promise<string> {
    return this.withWebviewFrame(async () => {
      const driver = VSBrowser.instance.driver;
      return await driver.takeScreenshot();
    });
  }

  /**
   * Execute JavaScript within the webview context
   * @param script - JavaScript code to execute
   * @param args - Arguments to pass to the script
   * @returns Result of the script execution
   */
  static async executeScript<T>(script: string, ...args: any[]): Promise<T> {
    return this.withWebviewFrame(async () => {
      const driver = VSBrowser.instance.driver;
      return await driver.executeScript(script, ...args);
    });
  }
}
