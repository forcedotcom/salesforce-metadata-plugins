/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { expect } from '@playwright/test';
import { expectNoErrorBlock, find, type Root } from './root.js';

export async function expectValidationRuleRendered(root: Root): Promise<void> {
  await expect(find(root, '.vr-page h1')).toHaveText('Require Approval');
  await expect(find(root, '.vr-status')).toHaveText('Active');
  await expect(find(root, '.vr-overview-grid')).toContainText('When a record is saved');
  await expect(find(root, '.vr-overview-grid')).toContainText('Enter approval before saving.');
  await expect(find(root, '.vr-object svg')).toBeVisible();
  await expect(find(root, '.vr-settings tbody tr:last-child th')).toHaveText('Error Message');
  await expect(find(root, '.vr-settings tbody tr:last-child td')).toHaveText(
    'Enter approval before saving.'
  );
  await expect(find(root, '.vr-reference')).toHaveText('Approval__c');
  await expect(find(root, '.vr-expression code')).toHaveJSProperty(
    'textContent',
    'AND(Amount > 0,\n  ISBLANK(Approval__c)\n)'
  );
  await expectNoErrorBlock(root, 'validationrule-app');
}
