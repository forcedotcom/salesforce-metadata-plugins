/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

export type ValidationRuleData = {
  readonly ruleName: string;
  readonly objectName?: string;
  readonly active?: boolean;
  readonly description?: string;
  readonly errorConditionFormula?: string;
  readonly errorMessage?: string;
  readonly errorDisplayField?: string;
};
