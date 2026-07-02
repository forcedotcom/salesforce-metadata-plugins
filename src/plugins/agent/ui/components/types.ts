/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

export interface InlineCtx {
  actionNames: Set<string>;
  labelByName: Map<string, string>;
  onSelectAction: (name: string) => void;
  /** Declared `variables:` types — used to pick a per-type chip icon. */
  variableTypes: Record<string, string>;
  /** Per-action target strings keyed by action name — drives the `@action.X` chip icon. */
  actionTargets: Record<string, string>;
}
