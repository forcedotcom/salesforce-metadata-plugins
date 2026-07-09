/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Pattern matching utility for file paths
 *
 * Provides consistent file pattern matching logic used across plugins, transformers,
 * and dependent path helpers. Supports simple wildcard patterns.
 */

/**
 * Check if a file path matches a pattern
 *
 * Supports simple wildcard patterns:
 * - `*.ext` matches files ending with `.ext`
 * - `prefix.*` matches files starting with `prefix.`
 * - `exact` matches exact filename or suffix
 *
 * @param filePath - The file path to check
 * @param pattern - The pattern to match (e.g., '*.flexipage-meta.xml', '.object-meta.xml')
 * @returns True if the file path matches the pattern
 *
 * @example
 * ```typescript
 * matchesFilePattern('MyPage.flexipage-meta.xml', '*.flexipage-meta.xml') // true
 * matchesFilePattern('/path/to/Account.object-meta.xml', '.object-meta.xml') // true
 * matchesFilePattern('config.json', 'config.*') // true
 * matchesFilePattern('test.txt', '*.xml') // false
 * ```
 */
export function matchesFilePattern(filePath: string, pattern: string): boolean {
  // Handle leading wildcard patterns (e.g., *.flexipage-meta.xml)
  if (pattern.startsWith('*')) {
    return filePath.endsWith(pattern.slice(1));
  }

  // Handle trailing wildcard patterns (e.g., config.*)
  if (pattern.endsWith('*')) {
    return filePath.startsWith(pattern.slice(0, -1));
  }

  // Handle exact match or suffix match (e.g., .object-meta.xml)
  return filePath === pattern || filePath.endsWith(pattern);
}
