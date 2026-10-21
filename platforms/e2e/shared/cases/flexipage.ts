/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { RenderCase } from './types.js';

export const flexipageCase = {
  id: 'flexipage',
  rootClass: 'flexipage-app',
  success: '.uem-visualizer [role="treeitem"]',
  fixture: 'Account_Record_Page.flexipage-meta.xml',
} as const satisfies RenderCase;
