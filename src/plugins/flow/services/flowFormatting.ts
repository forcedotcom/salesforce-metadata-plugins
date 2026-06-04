/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * ============================================================================
 * THIRD-PARTY SOURCE NOTICE — REQUIRED ACKNOWLEDGEMENT
 * ============================================================================
 *
 * This file contains source code derived from Google's "flow-lens" project:
 *   https://github.com/google/flow-lens
 *
 * The flow-lens project is licensed under the Apache License, Version 2.0:
 *   https://www.apache.org/licenses/LICENSE-2.0
 *   Copyright Google LLC.
 *
 * This file MUST NOT be used, copied, modified, redistributed, or otherwise
 * relied upon in its current state without explicit acknowledgement that it
 * incorporates source code from the flow-lens project, and without complying
 * with the terms of the Apache License 2.0 (including retaining this notice
 * and the upstream copyright/attribution). Downstream use is conditioned on
 * that acknowledgement.
 * ============================================================================
 */

/**
 * Flow Formatting Utilities
 *
 * Pure, stateless string helpers shared across the Flow visualization pipeline
 * (parser, diagram service, and UI). No React or core-sdk dependency.
 *
 * NOTE: `valueToString` mirrors flow-lens' value `toString` logic (Apache 2.0).
 * See the THIRD-PARTY SOURCE NOTICE above.
 */

const HTML_ENTITIES: Record<string, string> = {
  '&lt;': '<',
  '&gt;': '>',
  '&amp;': '&',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&#x2F;': '/',
  '&#x27;': "'",
  '&#x60;': '`',
  '&nbsp;': ' ',
};

/**
 * Decode the HTML entities Salesforce escapes into Flow XML text content.
 */
export function decodeHtmlEntities(text: string): string {
  if (!text || typeof text !== 'string') {
    return text;
  }

  return text.replace(/&[a-z]+;|&#[0-9]+;|&#x[0-9a-f]+;/gi, (match) => {
    return HTML_ENTITIES[match] || match;
  });
}

/**
 * Convert a `FlowElementReferenceOrValue` to a display string.
 *
 * Mirrors flow-lens' `toString` precedence: string-like values are decoded and
 * returned first, then dates, then numeric/boolean scalars.
 */
export function valueToString(element: any): string {
  if (!element) {
    return '';
  }
  if (
    element.apexValue ||
    element.elementReference ||
    element.formulaExpression ||
    element.setupReference ||
    element.sobjectValue ||
    element.stringValue ||
    element.transformValueReference ||
    element.formulaDataType
  ) {
    const value =
      element.stringValue ??
      element.sobjectValue ??
      element.apexValue ??
      element.elementReference ??
      element.formulaExpression ??
      element.setupReference ??
      element.transformValueReference ??
      element.formulaDataType ??
      '';
    return decodeHtmlEntities(value);
  }
  if (element.dateTimeValue) {
    return new Date(element.dateTimeValue).toLocaleDateString();
  }
  if (element.dateValue) {
    return new Date(element.dateValue).toLocaleDateString();
  }
  if (element.numberValue) {
    return element.numberValue;
  }
  if (element.booleanValue !== undefined) {
    return element.booleanValue;
  }
  return '';
}
