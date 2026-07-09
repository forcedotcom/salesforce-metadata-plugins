/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { executeQuickPick } from '@salesforce/salesforcedx-vscode-test-tools/lib/src/ui-interaction/index.js';
import { Duration } from '@salesforce/salesforcedx-vscode-test-tools/lib/src/core/index.js';
import { DEFAULT_TIMEOUTS } from './constants.js';

/**
 * VS Code command execution utilities
 * Framework-level only - no application-specific commands assumed
 */
export class CommandUtils {
  /**
   * Execute any VS Code command via command palette
   * @param commandName - Full command name (required - no assumptions)
   * @param timeout - Timeout in milliseconds
   */
  static async executeCommand(
    commandName: string,
    timeout: number = DEFAULT_TIMEOUTS.COMMAND_EXECUTION
  ): Promise<void> {
    if (!commandName) {
      throw new Error('Command name must be provided - utils cannot assume command names');
    }

    await executeQuickPick(commandName, Duration.milliseconds(timeout));
  }

  /**
   * Execute a command and wait for a specific tab to appear
   * @param commandName - Full command name (required)
   * @param expectedTabName - Name of tab to wait for (required)
   * @param commandTimeout - Timeout for command execution
   * @param tabTimeout - Timeout for tab appearance
   */
  static async executeCommandAndWaitForTab(
    commandName: string,
    expectedTabName: string,
    commandTimeout: number = DEFAULT_TIMEOUTS.COMMAND_EXECUTION,
    tabTimeout: number = DEFAULT_TIMEOUTS.TAB_APPEAR
  ): Promise<void> {
    if (!commandName || !expectedTabName) {
      throw new Error(
        'Both command name and expected tab name must be provided - utils cannot assume names'
      );
    }

    await this.executeCommand(commandName, commandTimeout);

    const { EditorUtils } = await import('./editor-utils.js');
    await EditorUtils.waitForEditorTab(expectedTabName, tabTimeout);
  }
}
