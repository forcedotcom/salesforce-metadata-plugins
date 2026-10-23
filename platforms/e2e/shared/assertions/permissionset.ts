/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/** Permission set: the grants drawn for `Sales_Manager.permissionset-meta.xml` (the primary fixture). */
import { expect } from '@playwright/test';
import { permissionsetCase } from '../cases/permissionset.js';
import { expectNoErrorBlock, find, type Root } from './root.js';

export async function expectPermissionsetRendered(root: Root): Promise<void> {
  // The page view is headed by the parsed permission-set name...
  await expect(find(root, '.permissionset-app h1[data-mv-id]')).toHaveText('Sales Manager');
  // ...and lists every parsed grant, each labelled from the metadata.
  await expect(find(root, permissionsetCase.success)).toHaveCount(6);
  await expect(find(root, permissionsetCase.success, { hasText: 'AccountService' })).toHaveCount(1);
  await expectNoErrorBlock(root, permissionsetCase.rootClass);
}
