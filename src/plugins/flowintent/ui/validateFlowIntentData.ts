/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { isFlowIntentEmptyStateData, validateIntentFlow, type FlowIntentViewData } from '../types';

/**
 * Webview-side repeat of the parser's contract check. Returns an error message,
 * or null when the data can render. The empty state is valid.
 */
export function validateFlowIntentData(data: FlowIntentViewData): string | null {
  if (isFlowIntentEmptyStateData(data)) {
    return null;
  }
  if (!data?.nodes?.length) {
    return 'Flow Intent has no nodes';
  }
  const { valid, errors } = validateIntentFlow(data);
  return valid ? null : `Flow Intent is invalid: ${errors.map((e) => e.code).join(', ')}`;
}
