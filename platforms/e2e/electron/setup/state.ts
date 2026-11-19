/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * What global setup hands to the worker. Setup runs once in the main process
 * and sets `E2E_VSCODE_STATE` (a JSON string); the worker reads it back.
 */
import { fileURLToPath } from 'node:url';

export const STATE_ENV = 'E2E_VSCODE_STATE';

/** The extension under test, and the real extension it depends on. */
export const VISUALIZER_EXTENSION_ID = 'salesforce.salesforcedx-metadata-visualizer-vscode';
export const CORE_EXTENSION_ID = 'salesforce.salesforcedx-vscode-core';
/** Installed by the core extension as a dependency, at its latest unless we install a pin first. */
export const SERVICES_EXTENSION_ID = 'salesforce.salesforcedx-vscode-services';

export interface VSCodeState {
  /** The Electron binary inside the downloaded VS Code. */
  executablePath: string;
  /** Isolated extensions dir with the VSIX and the core extension installed. */
  extensionsDir: string;
  /** Temp workspace: a copy of the fixture SFDX project `shared/test-data/sfdx-project`. */
  workspaceDir: string;
  /** Temp root holding everything above (and each launch's user-data dir). */
  root: string;
}

export function readState(): VSCodeState {
  const raw = process.env[STATE_ENV];
  if (!raw) {
    throw new Error(`${STATE_ENV} is not set: global setup did not run.`);
  }
  return JSON.parse(raw) as VSCodeState;
}

/**
 * The environment for VS Code and its CLI. Drops what a parent VS Code (or
 * Electron-as-node) leaks in: `ELECTRON_RUN_AS_NODE` turns the Electron binary
 * into a plain node, and stale `VSCODE_*` variables point at the parent's IPC.
 */
export function cleanEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && key !== 'ELECTRON_RUN_AS_NODE' && !key.startsWith('VSCODE_')) {
      env[key] = value;
    }
  }
  return env;
}

/**
 * Settings that keep the window quiet and deterministic: no welcome tab,
 * trust prompt, update or extension-update checks, telemetry, or AI panel. All
 * five file plugins are on (flexipage is off by default), and so is the
 * payload-only flowintent and devopscenter (payload plugins are off unless allowlisted).
 */
export const USER_SETTINGS = {
  'workbench.startupEditor': 'none',
  'workbench.editor.enablePreview': false,
  'workbench.tips.enabled': false,
  'workbench.enableExperiments': false,
  'window.restoreWindows': 'none',
  'window.confirmBeforeClose': 'never',
  'security.workspace.trust.enabled': false,
  'telemetry.telemetryLevel': 'off',
  'update.mode': 'none',
  'extensions.autoUpdate': false,
  'extensions.autoCheckUpdates': false,
  'chat.disableAIFeatures': true,
  'files.autoSave': 'off',
  'salesforce.metadataVisualizer.enabledPlugins': {
    'Agent Script': true,
    'Data Model': true,
    'Flexipages (Beta)': true,
    Flow: true,
    'Permission Set': true,
  },
  'salesforce.metadataVisualizer.advanced': { payloadPlugins: ['flowintent', 'devopscenter'] },
};

/** The test-only extension that pushes payloads to the payload-only plugins (see its `extension.cjs`). */
export const PAYLOAD_CALLER_DIR = fileURLToPath(new URL('../payload-caller', import.meta.url));
