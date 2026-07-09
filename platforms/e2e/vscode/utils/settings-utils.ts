/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  enableBooleanSetting,
  disableBooleanSetting,
} from '@salesforce/salesforcedx-vscode-test-tools/lib/src/system-operations/settings.js';

/**
 * VS Code settings management utilities for E2E testing
 * Uses salesforcedx-vscode-test-tools which internally uses VS Code workspace configuration API
 */
export class SettingsUtils {
  // Known application settings
  private static readonly AUTOLOAD_VISUALIZATION_SETTING =
    'salesforce.metadataVisualizer.autoLoadVisualization';

  /**
   * Generic method to toggle any boolean setting by name
   * Uses VS Code workspace configuration API via salesforcedx-vscode-test-tools
   *
   * @param settingName - Full setting name with namespace (e.g., 'editor.formatOnSave')
   * @param value - Boolean value to set
   * @param settingsType - Whether to modify user or workspace settings (defaults to user)
   *
   * @example
   * ```typescript
   * // Toggle any boolean setting
   * await SettingsUtils.toggleSetting('editor.formatOnSave', true);
   * await SettingsUtils.toggleSetting('files.autoSave', false, 'workspace');
   * ```
   */
  static async toggleSetting(
    settingName: string,
    value: boolean,
    settingsType: 'user' | 'workspace' = 'user'
  ): Promise<void> {
    if (!settingName) {
      throw new Error('Setting name must be provided');
    }

    console.log(`Setting "${settingName}" to ${value} (${settingsType} level)`);

    const success = value
      ? await enableBooleanSetting(settingName, settingsType)
      : await disableBooleanSetting(settingName, settingsType);

    if (!success) {
      throw new Error(`Failed to set "${settingName}" to ${value}`);
    }

    console.log(`Successfully set "${settingName}" to ${value}`);
  }

  /**
   * Toggle the autoload visualization setting
   * Convenience method with the setting name already known
   *
   * @param enabled - True to enable autoload, false to disable
   *
   * @example
   * ```typescript
   * // Disable autoload visualization (common in beforeEach)
   * await SettingsUtils.toggleAutoLoadVisualizationSetting(false);
   *
   * // Enable autoload visualization for a specific test
   * await SettingsUtils.toggleAutoLoadVisualizationSetting(true);
   * ```
   */
  static async toggleAutoLoadVisualizationSetting(enabled: boolean): Promise<void> {
    await this.toggleSetting(this.AUTOLOAD_VISUALIZATION_SETTING, enabled, 'user');
  }
}
