/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/** Flow: the canvas drawn for `Route_Support_Case.flow-meta.xml` (the primary fixture). */
import { expect } from '@playwright/test';
import { flowCase } from '../cases/flow.js';
import { expectNoErrorBlock, find, type Root } from './root.js';

export async function expectFlowRendered(root: Root): Promise<void> {
  // Every parsed flow element gets an addressable node on the canvas...
  await expect(find(root, flowCase.success)).toHaveCount(7);
  // ...with the real start and decision elements labelled from the metadata.
  await expect(find(root, flowCase.success, { hasText: 'Route Support Case' })).toHaveCount(1);
  await expect(find(root, flowCase.success, { hasText: 'Route by Priority' })).toHaveCount(1);
  await expectNoErrorBlock(root, flowCase.rootClass);
}
