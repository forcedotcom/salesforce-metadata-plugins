/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/** Key/value list: the overview card and Values table drawn for `customMetadata/Tax_Rate.US_CA.md-meta.xml` (the primary fixture). */
import { expect } from '@playwright/test';
import { keyValueTableCase, type KEY_VALUE_TABLE_FIXTURES } from '../cases/keyvaluetable.js';
import { expectNoErrorBlock, find, type Root } from './root.js';

export async function expectKeyValueTableRendered(root: Root): Promise<void> {
  await expect(find(root, '.keyvaluetable-app h1')).toHaveText('US California');
  await expect(find(root, '.keyvaluetable-app', { hasText: 'Custom Metadata' })).toHaveCount(1);
  // The repeated `values` elements become one table, a row each.
  await expect(find(root, '[role="region"]:has-text("Values") tbody tr')).toHaveCount(2);
  await expect(find(root, keyValueTableCase.success, { hasText: 'Rate__c' })).toHaveCount(1);
  await expectNoErrorBlock(root, keyValueTableCase.rootClass);
}

/** Any key/value fixture: its title, type label and every section heading, and no error block. */
export async function expectKeyValueFixtureRendered(
  root: Root,
  fixture: (typeof KEY_VALUE_TABLE_FIXTURES)[number]
): Promise<void> {
  await expect(find(root, '.keyvaluetable-app h1')).toHaveText(fixture.title);
  await expect(find(root, '.keyvaluetable-app', { hasText: fixture.label })).toHaveCount(1);
  for (const section of fixture.sections) {
    await expect(find(root, '.keyvaluetable-app h2', { hasText: section }).first()).toBeVisible();
  }
  await expectNoErrorBlock(root, keyValueTableCase.rootClass);
}
