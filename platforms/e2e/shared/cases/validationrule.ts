/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { RenderCase } from './types.js';

export const validationRuleCase = {
  id: 'validationrule',
  rootClass: 'validationrule-app',
  success: '.vr-page h1',
  fixture: 'objects/Opportunity/validationRules/Require_Approval.validationRule-meta.xml',
} as const satisfies RenderCase;
