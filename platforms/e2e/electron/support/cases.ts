/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * The plugins the VS Code lane renders, from the same per-plugin tables the web
 * lane uses. Add a plugin there and here in the same PR.
 */
import type { Page } from '@playwright/test';
import { expectAgentRendered } from '../../shared/assertions/agent.js';
import { expectFlexipageRendered } from '../../shared/assertions/flexipage.js';
import { expectFlowRendered } from '../../shared/assertions/flow.js';
import { expectKeyValueTableRendered } from '../../shared/assertions/keyvaluetable.js';
import { expectPermissionsetRendered } from '../../shared/assertions/permissionset.js';
import { expectValidationRuleRendered } from '../../shared/assertions/validationrule.js';
import { validationRuleCase } from '../../shared/cases/validationrule.js';
import type { Root } from '../../shared/assertions/root.js';
import { expectSchemaRendered } from '../../shared/assertions/schema.js';
import { agentCase } from '../../shared/cases/agent.js';
import { flexipageCase } from '../../shared/cases/flexipage.js';
import { flowCase } from '../../shared/cases/flow.js';
import { keyValueTableCase } from '../../shared/cases/keyvaluetable.js';
import { permissionsetCase } from '../../shared/cases/permissionset.js';
import { schemaCase } from '../../shared/cases/schema.js';
import { fixtureRelativePath } from '../../shared/test-data/fixtures.js';
import type { RenderCase } from '../../shared/cases/types.js';
import { clickVisualize, expect, openFile, pluginFrame, visualizeFromPalette } from './vscode.js';

export const RENDER_CASES: readonly RenderCase[] = [
  agentCase,
  flexipageCase,
  flowCase,
  keyValueTableCase,
  permissionsetCase,
  schemaCase,
  validationRuleCase,
];

/** How the user starts the visualization: the editor title button, or the command palette. */
export type VisualizeVia = 'button' | 'palette';

/** Path from the workspace root of a committed fixture (the workspace is a copy of the fixture project). */
export function fixturePath(pluginId: string, relativeToPlugin: string): string {
  return fixtureRelativePath(pluginId, relativeToPlugin);
}

/** Open a workspace file and start the visualization for it. Does not wait for the render. */
export async function visualizeFile(
  window: Page,
  relativePath: string,
  via: VisualizeVia = 'button'
): Promise<void> {
  await openFile(window, relativePath);
  if (via === 'palette') {
    await visualizeFromPalette(window);
  } else {
    await clickVisualize(window);
  }
}

/** Per plugin: the shared component assertions the web lane runs on the same fixture. */
export const EXPECT_RENDERED: Record<RenderCase['id'], (root: Root) => Promise<void>> = {
  agent: expectAgentRendered,
  flexipage: expectFlexipageRendered,
  flow: expectFlowRendered,
  keyvaluetable: expectKeyValueTableRendered,
  permissionset: expectPermissionsetRendered,
  schema: expectSchemaRendered,
  validationrule: expectValidationRuleRendered,
};

/** Open the plugin's primary fixture, visualize it, and wait for the plugin's own output. */
export async function openVisualization(
  window: Page,
  plugin: RenderCase,
  via: VisualizeVia = 'button'
): Promise<void> {
  await visualizeFile(window, fixturePath(plugin.id, plugin.fixture), via);
  await expect(pluginFrame(window).locator(plugin.success).first()).toBeVisible();
}
