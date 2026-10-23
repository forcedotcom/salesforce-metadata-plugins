/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { RenderCase } from './types.js';

export const schemaCase = {
  id: 'schema',
  rootClass: 'schema-app',
  success: '.schema-visualization .object-card__title',
  fixture: 'objects/SchemaTestA__c/SchemaTestA__c.object-meta.xml',
} as const satisfies RenderCase;
