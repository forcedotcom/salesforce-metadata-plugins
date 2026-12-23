/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * What a plugin's web spec and the VS Code (Electron) spec agree on: which
 * plugin, which committed fixture, and how to tell it rendered. Plain data, no
 * Playwright import: both lanes import it, and a `*.e2e.ts` file must never be
 * imported from another spec (that would register its tests twice).
 */
export interface RenderCase {
  /** Plugin id: `src/plugins/<id>`, served from `dist/plugins/<id>/ui`. */
  readonly id:
    | 'schema'
    | 'flexipage'
    | 'agent'
    | 'flow'
    | 'permissionset'
    | 'keyvaluetable'
    | 'validationrule';
  /** The bootstrap's `rootClass` — wraps the error block only, never the success render. */
  readonly rootClass: string;
  /** The plugin's own rendered output (absent on every error path). */
  readonly success: string;
  /** Primary fixture, relative to the plugin's folder in `shared/test-data/sfdx-project` (`test-data/fixtures.ts`). */
  readonly fixture: string;
}
