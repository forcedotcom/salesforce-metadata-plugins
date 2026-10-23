/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { RenderCase } from './types.js';

export const permissionsetCase = {
  id: 'permissionset',
  rootClass: 'permissionset-app',
  success: '.permissionset-app li[data-mv-id]',
  fixture: 'Sales_Manager.permissionset-meta.xml',
} as const satisfies RenderCase;
