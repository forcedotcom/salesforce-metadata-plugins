/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { VSBrowser } from 'vscode-extension-tester';
import {
  Duration,
  pause,
  openFile,
} from '@salesforce/salesforcedx-vscode-test-tools/lib/src/core/index.js';
import { getWorkbench } from '@salesforce/salesforcedx-vscode-test-tools/lib/src/ui-interaction/index.js';
import { DEFAULT_TIMEOUTS, FRAMEWORK_COMMANDS } from './constants.js';
import { WaitUtils } from './wait-utils.js';

/**
 * Clean editor utilities for E2E testing
 * Handles VS Code editor operations only - no content assumptions
 * All application-specific names must be passed as parameters
 */
export class EditorUtils {
  /**
   * Open a file and wait for the editor tab to appear
   *
   * @param filePath - Absolute path to the file to open
   * @param timeout - Timeout in milliseconds
   *
   * @example
   * ```typescript
   * await EditorUtils.openFileAndWaitForEditor('/path/to/TestObject.object-meta.xml');
   * ```
   */
  static async openFileAndWaitForEditor(
    filePath: string,
    timeout: number = DEFAULT_TIMEOUTS.EDITOR_OPEN
  ): Promise<void> {
    // Extract filename from path
    const fileName = filePath.split('/').pop() || filePath.split('\\').pop() || filePath;

    // Open the file using Salesforce test tools
    await openFile(filePath);

    // Wait for editor to open and settle
    const driver = VSBrowser.instance.driver;
    await driver.wait(
      async () => {
        try {
          const workbench = getWorkbench();
          const editorView = workbench.getEditorView();
          const titles = await editorView.getOpenEditorTitles();
          return titles.includes(fileName);
        } catch {
          return false;
        }
      },
      timeout,
      `Editor for ${fileName} did not open in time`
    );

    // Verify file is open
    const workbench = getWorkbench();
    const editorView = workbench.getEditorView();
    const titles = await editorView.getOpenEditorTitles();

    if (!titles.includes(fileName)) {
      throw new Error(`File ${fileName} is not open in editor`);
    }

    // Allow editor to settle
    await pause(Duration.seconds(2));
  }

  /**
   * Wait for a specific editor tab to appear by name
   *
   * @example
   * ```typescript
   * await EditorUtils.waitForEditorTab('Visualization', 15000);
   * ```
   */
  static async waitForEditorTab(
    tabName: string,
    timeout: number = DEFAULT_TIMEOUTS.TAB_APPEAR
  ): Promise<void> {
    await WaitUtils.waitForCondition(
      async () => {
        try {
          const workbench = getWorkbench();
          const editorView = workbench.getEditorView();
          const tabs = await editorView.getOpenEditorTitles();
          return tabs.includes(tabName);
        } catch {
          return false;
        }
      },
      timeout,
      `Tab "${tabName}" did not appear in time`
    );
  }

  /**
   * Click an action button in the editor title area
   * @param actionName - Exact name of the action (required - no assumptions)
   * @param timeout - Timeout in milliseconds
   */
  static async clickEditorTitleAction(
    actionName: string,
    timeout: number = DEFAULT_TIMEOUTS.ACTION_CLICK
  ): Promise<void> {
    if (!actionName) {
      throw new Error('Action name must be provided - utils cannot assume action names');
    }

    const driver = VSBrowser.instance.driver;
    let action: any;

    // Wait for the action button to appear
    await driver.wait(
      async () => {
        try {
          const editorView = getWorkbench().getEditorView();
          action = await editorView.getAction(actionName);
          return action !== undefined;
        } catch {
          return false;
        }
      },
      timeout,
      `Could not find "${actionName}" action button in editor title`
    );

    if (!action) {
      throw new Error(`Action "${actionName}" not found`);
    }

    await action.click();

    // Allow VS Code command to dispatch and begin execution
    // This prevents race conditions where polling starts before the command handler runs
    await pause(Duration.milliseconds(200));
  }

  /**
   * Get all currently open editor tabs
   *
   * @example
   * ```typescript
   * const tabs = await EditorUtils.getOpenEditorTabs();
   * console.log('Open tabs:', tabs);
   * ```
   */
  static async getOpenEditorTabs(): Promise<string[]> {
    const workbench = getWorkbench();
    const editorView = workbench.getEditorView();
    return await editorView.getOpenEditorTitles();
  }

  /**
   * Check if a specific tab is currently open
   *
   * @example
   * ```typescript
   * const isOpen = await EditorUtils.isTabOpen('TestObject.object-meta.xml');
   * ```
   */
  static async isTabOpen(tabName: string): Promise<boolean> {
    const openTabs = await this.getOpenEditorTabs();
    return openTabs.includes(tabName);
  }

  /**
   * Close all editors with comprehensive cleanup
   * Uses the standard VS Code command for reliability
   */
  static async closeAllEditorsWithCleanup(): Promise<void> {
    try {
      // Dismiss any dialogs that might be blocking
      await WaitUtils.dismissDialogs(3, DEFAULT_TIMEOUTS.DIALOG_DISMISS);

      // Use VS Code command for reliability
      const { executeQuickPick } =
        await import('@salesforce/salesforcedx-vscode-test-tools/lib/src/ui-interaction/index.js');
      await executeQuickPick(
        FRAMEWORK_COMMANDS.CLOSE_ALL_EDITORS,
        Duration.milliseconds(DEFAULT_TIMEOUTS.COMMAND_EXECUTION)
      );

      // Wait for cleanup to complete
      await pause(Duration.seconds(DEFAULT_TIMEOUTS.CLEANUP / 1000));
    } catch (error) {
      console.log('Cleanup warning (non-fatal):', error);
      // Don't throw - cleanup failures should not fail tests
    }
  }

  /**
   * Close a specific editor tab by name
   *
   * @example
   * ```typescript
   * await EditorUtils.closeEditorTab('Visualization');
   * ```
   */
  static async closeEditorTab(tabName: string): Promise<void> {
    const workbench = getWorkbench();
    const editorView = workbench.getEditorView();

    // Check if tab is open first
    const isOpen = await this.isTabOpen(tabName);
    if (!isOpen) {
      return; // Tab not open, nothing to do
    }

    // Close the specific tab
    await editorView.closeEditor(tabName);
  }

  /**
   * Switch to a specific editor tab
   *
   * @example
   * ```typescript
   * await EditorUtils.switchToTab('TestObject.object-meta.xml');
   * ```
   */
  static async switchToTab(tabName: string): Promise<void> {
    const workbench = getWorkbench();
    const editorView = workbench.getEditorView();

    // Verify tab exists first
    await this.waitForEditorTab(tabName, DEFAULT_TIMEOUTS.TAB_APPEAR);

    // Switch to the tab
    await editorView.openEditor(tabName);
  }

  /**
   * Get the currently active editor tab name
   *
   * @example
   * ```typescript
   * const activeTab = await EditorUtils.getActiveTab();
   * ```
   */
  static async getActiveTab(): Promise<string | undefined> {
    try {
      const workbench = getWorkbench();
      const editorView = workbench.getEditorView();
      const activeEditor = await editorView.getActiveTab();
      return activeEditor ? await activeEditor.getTitle() : undefined;
    } catch {
      return undefined;
    }
  }

  /**
   * Wait for the editor to be in a ready state (file loaded and settled)
   *
   * @example
   * ```typescript
   * await EditorUtils.waitForEditorReady('TestObject.object-meta.xml');
   * ```
   */
  static async waitForEditorReady(
    fileName: string,
    timeout: number = DEFAULT_TIMEOUTS.EDITOR_OPEN
  ): Promise<void> {
    // Wait for tab to appear
    await this.waitForEditorTab(fileName, timeout);

    // Allow editor content to load and settle
    await pause(Duration.seconds(2));

    // Verify tab is still open (sometimes tabs can close due to errors)
    const isOpen = await this.isTabOpen(fileName);
    if (!isOpen) {
      throw new Error(`Editor tab for ${fileName} closed unexpectedly`);
    }
  }

  /**
   * Open a file by filename using Quick Open (Ctrl+P / Cmd+P)
   *
   * @example
   * ```typescript
   * await EditorUtils.openFileViaQuickOpen('TestObject.object-meta.xml');
   * ```
   */
  static async openFileViaQuickOpen(fileName: string): Promise<void> {
    const driver = VSBrowser.instance.driver;

    // Open Quick Open (Ctrl+P on Windows/Linux, Cmd+P on Mac)
    const isMac = process.platform === 'darwin';
    const openKey = isMac ? '\uE03D' : '\uE009'; // Meta/Cmd vs Ctrl

    await driver.actions().keyDown(openKey).sendKeys('p').keyUp(openKey).perform();

    // Wait a moment for Quick Open to appear
    await pause(Duration.milliseconds(500));

    // Type the filename
    await driver.actions().sendKeys(fileName).perform();

    // Wait for results and press Enter
    await pause(Duration.seconds(1));
    await driver.actions().sendKeys('\uE007').perform(); // Enter key

    // Wait for file to open
    await this.waitForEditorReady(fileName);
  }
}
