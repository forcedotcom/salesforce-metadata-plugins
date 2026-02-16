/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { SalesforceObject } from '../../types/SalesforceObjectMetadata.js';
import { DiagramGeneratorService } from '../../services/DiagramGeneratorService.js';

/**
 * Create a lookup map for objects with multiple key variations
 * for flexible object name matching
 */
export function createObjectDataMap(
  allObjects: SalesforceObject[],
  diagramGenerator: DiagramGeneratorService
): { [key: string]: SalesforceObject } {
  const map: { [key: string]: SalesforceObject } = {};
  allObjects.forEach((obj) => {
    const sanitized = diagramGenerator.sanitizeForMermaid(obj.name);
    // Store with sanitized name (primary key)
    map[sanitized] = obj;
    // Also store with original name if different
    if (sanitized !== obj.name) {
      map[obj.name] = obj;
    }
    // Store without __c suffix for standard objects or alternate matching
    const withoutSuffix = obj.name.replace(/__c$/, '');
    if (withoutSuffix !== sanitized && withoutSuffix !== obj.name) {
      map[withoutSuffix] = obj;
    }
    // Store lowercase variants for case-insensitive matching
    map[sanitized.toLowerCase()] = obj;
    map[obj.name.toLowerCase()] = obj;
  });
  return map;
}
