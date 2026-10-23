/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/** FlowIntent: the diagram drawn for `payloads/flowintent.valid.json` (it has no file fixture). */
import { expect } from '@playwright/test';
import { expectNoErrorBlock, find, type Root } from './root.js';

export const FLOWINTENT_ROOT_CLASS = 'flow-intent-app';
// The plugin renders an aria-hidden measurement layer (`.node-card--measurement`)
// to size nodes before layout; target the real, visible canvas nodes only.
export const FLOWINTENT_SUCCESS = '.flow-intent-app .node-card:not(.node-card--measurement)';

export async function expectFlowintentRendered(root: Root): Promise<void> {
  // One visible node card per payload node, labelled from the payload...
  await expect(find(root, FLOWINTENT_SUCCESS)).toHaveCount(4);
  await expect(find(root, FLOWINTENT_SUCCESS, { hasText: 'Start here' })).toHaveCount(1);
  await expect(find(root, FLOWINTENT_SUCCESS, { hasText: 'Done' })).toHaveCount(1);
  await expectNoErrorBlock(root, FLOWINTENT_ROOT_CLASS);
}
