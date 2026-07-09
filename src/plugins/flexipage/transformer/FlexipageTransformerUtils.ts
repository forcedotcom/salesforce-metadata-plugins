/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  FlexiPageRegion,
  VisibilityRule,
  ComponentInstanceProperty,
} from '../types/FlexipageMetadata.js';

/**
 * Transform <visibilityRule> to VisibilityRule
 */
export function transformVisibilityRule(raw: VisibilityRule): VisibilityRule {
  return {
    booleanFilter: raw.booleanFilter,
    criteria: raw.criteria.map((c) => ({
      leftValue: String(c.leftValue),
      operator: String(c.operator),
      rightValue: String(c.rightValue),
    })),
  };
}

/**
 * Resolve a single <componentInstanceProperties> entry to a value
 */
export function resolvePropertyValue(
  prop: ComponentInstanceProperty
): string | string[] | undefined {
  if (prop.valueList !== undefined) {
    // <valueList> → string[] (flatten all valueListItems)
    const items = ensureArray(prop.valueList.valueListItems);
    return items.flatMap((item) => ensureArray(item.value));
  }
  return prop.value !== undefined ? String(prop.value) : undefined;
}

/**
 * Build map of Facet region name → region object
 * Facets can be embedded as nested children when referenced by component properties
 */
export function buildFacetIndex(regions: FlexiPageRegion[]): Map<string, FlexiPageRegion> {
  const map = new Map<string, FlexiPageRegion>();
  for (const region of regions) {
    if (region.type?.toLowerCase() === 'facet') {
      map.set(region.name, region);
    }
  }
  return map;
}

/**
 * Denormalize FQN: "flexipage:recentItems" → "flexipage/recentItems"
 */
export function denormalizeFqn(definition: string): string {
  if (!definition) {
    return definition;
  }
  return definition.replace(/:/g, '/');
}

/**
 * Ensure value is an array (for consistent handling of single vs multiple elements)
 */
export function ensureArray<T>(value: T | T[]): T[] {
  return Array.isArray(value) ? value : [value];
}

/**
 * Extract API name from file path
 * Example: "/path/to/MyPage.flexipage-meta.xml" → "MyPage"
 */
export function extractApiName(filePath: string): string | undefined {
  if (!filePath) {
    return undefined;
  }
  const filename = filePath.split('/').pop() || filePath.split('\\').pop();
  if (!filename) {
    return undefined;
  }
  // Remove .flexipage-meta.xml or .flexipage extension
  return filename.replace(/\.flexipage(-meta)?\.xml$/i, '');
}
