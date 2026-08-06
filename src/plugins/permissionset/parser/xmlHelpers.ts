/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { SalesforceXMLParser } from '@salesforce/metadata-core-sdk';

export const arr = SalesforceXMLParser.arrayify;

/** Coerce an XML scalar to a trimmed string, or undefined when empty. */
export function str(value: unknown): string | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  if (typeof value === 'string') {
    return value.trim() || undefined;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return undefined;
}

/** Coerce an XML scalar to a boolean (`<x>true</x>` → true). */
export function bool(value: unknown): boolean {
  return str(value)?.toLowerCase() === 'true';
}
