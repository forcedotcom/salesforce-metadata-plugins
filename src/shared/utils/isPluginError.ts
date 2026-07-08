/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { ErrorCategory } from '@salesforce/metadata-core-sdk';

const ERROR_CATEGORY_VALUES = new Set<string>(Object.values(ErrorCategory));

/**
 * Check if an error is a categorized PluginError (has a valid `category` field)
 */
export function isPluginError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'category' in error &&
    typeof (error as { category: unknown }).category === 'string' &&
    ERROR_CATEGORY_VALUES.has((error as { category: string }).category)
  );
}
