/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Which VS Code, core extension and services extension versions to run. All are
 * optional pins from the environment. An empty value counts as unset (a workflow input that was
 * not given reaches the step as `''`).
 */

/** `E2E_VSCODE_VERSION`, else `stable`. */
export function requestedVSCodeVersion(): string {
  return process.env.E2E_VSCODE_VERSION?.trim() || 'stable';
}

/** `E2E_CORE_EXT_VERSION`, else `undefined` (the marketplace's latest). */
export function requestedCoreExtVersion(): string | undefined {
  return process.env.E2E_CORE_EXT_VERSION?.trim() || undefined;
}

/**
 * `E2E_SERVICES_EXT_VERSION`, else `undefined`. The core extension depends on
 * `salesforce.salesforcedx-vscode-services` and installs its latest, so a core
 * pin alone is not reproducible.
 */
export function requestedServicesExtVersion(): string | undefined {
  return process.env.E2E_SERVICES_EXT_VERSION?.trim() || undefined;
}

/** What to pass to `--install-extension`: `<id>@<version>` when pinned, else the bare id. */
function withVersion(id: string, version: string | undefined): string {
  return version ? `${id}@${version}` : id;
}

export function coreExtensionSpec(id: string): string {
  return withVersion(id, requestedCoreExtVersion());
}

export function servicesExtensionSpec(id: string): string {
  return withVersion(id, requestedServicesExtVersion());
}
