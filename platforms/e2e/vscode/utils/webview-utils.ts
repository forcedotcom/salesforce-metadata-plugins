/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { VSBrowser, WebElement, WebView } from 'vscode-extension-tester';
import { DEFAULT_TIMEOUTS, FRAMEWORK_SELECTORS } from './constants.js';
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
   * Access the webview document body element
   * This provides access to the root of the webview content
   */
  static async accessWebviewDocument(): Promise<WebElement> {
    return this.withWebviewFrame(async () => {
      await WaitUtils.waitForElementVisible(
        FRAMEWORK_SELECTORS.WEBVIEW_DOCUMENT_BODY,
        DEFAULT_TIMEOUTS.CONTENT_LOAD
      );

      const driver = VSBrowser.instance.driver;
      return await driver.findElement({ css: FRAMEWORK_SELECTORS.WEBVIEW_DOCUMENT_BODY });
    });
  }

  /**
   * Find an element within the webview by selector (content-agnostic)
   * @param selector - CSS selector (required - no assumptions about content)
   * @param timeout - Timeout in milliseconds
   */
  static async findElementInWebview(
    selector: string,
    timeout: number = DEFAULT_TIMEOUTS.ELEMENT_APPEAR
  ): Promise<WebElement> {
    if (!selector) {
      throw new Error('Selector must be provided - utils cannot assume content selectors');
    }

    return this.withWebviewFrame(async () => {
      await WaitUtils.waitForElementVisible(selector, timeout);
      const driver = VSBrowser.instance.driver;
      return await driver.findElement({ css: selector });
    });
  }

  /**
   * Find multiple elements within the webview by selector (content-agnostic)
   * @param selector - CSS selector (required - no assumptions about content)
   * @param timeout - Timeout in milliseconds
   */
  static async findElementsInWebview(
    selector: string,
    timeout: number = DEFAULT_TIMEOUTS.ELEMENT_APPEAR
  ): Promise<WebElement[]> {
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
      return await driver.findElements({ css: selector });
    });
  }

  /**
   * Wait for elements matching specific selectors to appear in the webview
   * @param selectors - Array of CSS selectors (required - no default selectors)
   * @param timeout - Timeout in milliseconds
   */
  static async waitForElements(
    selectors: string[],
    timeout: number = DEFAULT_TIMEOUTS.ELEMENT_APPEAR
  ): Promise<WebElement[]> {
    if (!selectors || selectors.length === 0) {
      throw new Error(
        'Selectors array must be provided and non-empty - utils cannot assume content selectors'
      );
    }

    return this.withWebviewFrame(async () => {
      return await WaitUtils.waitForElements(selectors, timeout);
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

  /**
   * Get all elements in the webview document (for debugging)
   * Returns basic element information without content assumptions
   */
  static async debugWebviewContent(): Promise<any[]> {
    return this.withWebviewFrame(async () => {
      return await this.executeScript(`
        const elements = [];
        const walker = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_ELEMENT,
          null,
          false
        );

        let node;
        while (node = walker.nextNode()) {
          if (node.tagName) {
            elements.push({
              tag: node.tagName.toLowerCase(),
              id: node.id || '',
              classes: node.className || '',
              attributes: Array.from(node.attributes || []).map(attr => ({
                name: attr.name,
                value: attr.value
              }))
            });
          }
        }
        return elements;
      `);
    });
  }
}
