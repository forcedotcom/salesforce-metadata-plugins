/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/** FlexiPage: the region tree drawn for `Account_Record_Page.flexipage-meta.xml` (the primary fixture). */
import { expect } from '@playwright/test';
import { flexipageCase } from '../cases/flexipage.js';
import { expectNoErrorBlock, find, type Root } from './root.js';

/** A tree row by its accessible name, e.g. `item(root, 'main', 'region')`. */
export const item = (root: Root, label: string, type: 'block' | 'region' | 'field') =>
  find(root, `${flexipageCase.success}[aria-label="${label} (${type})"]`);

export async function expectFlexipageRendered(root: Root): Promise<void> {
  // The parsed region/component tree draws one treeitem per node...
  await expect(find(root, flexipageCase.success)).toHaveCount(9);
  // ...including the real page regions parsed from the metadata.
  await expect(item(root, 'header', 'region')).toHaveCount(1);
  await expect(item(root, 'main', 'region')).toHaveCount(1);
  await expectNoErrorBlock(root, flexipageCase.rootClass);
}
