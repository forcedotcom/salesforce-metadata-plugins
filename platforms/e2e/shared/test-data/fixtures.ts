/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Where the committed metadata fixtures live: one SFDX project,
 * `platforms/e2e/shared/test-data/sfdx-project/`, read by both lanes. The web lane roots
 * its engine at it; the VS Code lane copies it as is into a temp workspace.
 * Plain data and path helpers, no Playwright import (both lanes import it).
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Absolute path of the fixture SFDX project (holds `sfdx-project.json`). */
export const SFDX_PROJECT_ROOT = path.resolve(
  fileURLToPath(new URL('./sfdx-project', import.meta.url))
);

/** The default package directory, relative to the project root (`sfdx-project.json` `packageDirectories`). */
export const PACKAGE_DIR = 'force-app/main/default';

/**
 * Where a plugin's fixtures sit in the package directory. `schema` and
 * `keyvaluetable` have no single folder (their fixture names start with the SFDX folder, such as
 * `objects/` or `customMetadata/`), so their fixtures are relative to the package directory itself.
 */
function pluginFolder(pluginId: string, fixture: string): string {
  switch (pluginId) {
    case 'flexipage':
      return 'flexipages';
    case 'flow':
      return 'flows';
    case 'permissionset':
      return 'permissionsets';
    // An agent authoring bundle is a folder named after the agent.
    case 'agent':
      return `aiAuthoringBundles/${path.posix.basename(fixture, '.agent')}`;
    // Fixtures are paths relative to the package directory (`objects/<Name>/...`, `customMetadata/...`).
    case 'schema':
    case 'keyvaluetable':
    case 'validationrule':
      return '';
    default:
      throw new Error(`no fixture folder for plugin "${pluginId}"`);
  }
}

/**
 * Path of a fixture relative to the project root, with forward slashes
 * (e.g. `force-app/main/default/flows/Route_Support_Case.flow-meta.xml`).
 * `fixture` is relative to the plugin's folder in the package directory:
 * `Route_Support_Case.flow-meta.xml`, or `objects/<Name>/<Name>.object-meta.xml`
 * for schema.
 */
export function fixtureRelativePath(pluginId: string, fixture: string): string {
  return path.posix.join(PACKAGE_DIR, pluginFolder(pluginId, fixture), fixture);
}

/** Absolute path of a fixture on disk (see {@link fixtureRelativePath}). */
export function fixtureAbsolutePath(pluginId: string, fixture: string): string {
  return path.join(SFDX_PROJECT_ROOT, ...fixtureRelativePath(pluginId, fixture).split('/'));
}
