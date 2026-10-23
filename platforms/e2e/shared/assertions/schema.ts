/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/** Schema: the ERD drawn for `SchemaTestA__c` (the primary fixture). */
import { expect } from '@playwright/test';
import { schemaCase } from '../cases/schema.js';
import { expectNoErrorBlock, find, type Root } from './root.js';

export async function expectSchemaRendered(root: Root): Promise<void> {
  // A class box per parsed object, each carrying its real API name...
  await expect(find(root, schemaCase.success)).toHaveCount(2);
  await expect(find(root, schemaCase.success, { hasText: 'SchemaTestA__c' })).toHaveCount(1);
  await expect(find(root, schemaCase.success, { hasText: 'SchemaTestB__c' })).toHaveCount(1);
  // ...with the parsed fields drawn inside the boxes, not just empty shells.
  await expect(find(root, '.schema-visualization .field-row').first()).toBeVisible();
  await expectNoErrorBlock(root, schemaCase.rootClass);
}
