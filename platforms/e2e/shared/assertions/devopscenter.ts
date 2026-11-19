/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/** DevOps Center: the work item board drawn for `payloads/devopscenter.valid.json` (it has no file fixture). */
import { expect } from '@playwright/test';
import { expectNoErrorBlock, find, type Root } from './root.js';

export const DEVOPSCENTER_ROOT_CLASS = 'devopscenter-app';
export const DEVOPSCENTER_SUCCESS = '.devopscenter-board .devopscenter-card';

export async function expectDevopscenterRendered(root: Root): Promise<void> {
  // 8 work items: 7 on the board, the Merge Conflict one only in the note.
  await expect(find(root, DEVOPSCENTER_SUCCESS)).toHaveCount(7);
  await expect(find(root, DEVOPSCENTER_SUCCESS, { hasText: 'WI-000108' })).toHaveCount(1);
  await expect(find(root, DEVOPSCENTER_SUCCESS, { hasText: 'WI-000105' })).toHaveCount(0);
  await expectNoErrorBlock(root, DEVOPSCENTER_ROOT_CLASS);
}
