/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { createContext, useContext } from 'react';

/**
 * Derived lookup maps for a subagent's actions, computed once at the detail-
 * panel level and distributed to descendants. Lifting these here avoids
 * rebuilding identical maps in three or four sibling cards every render.
 *
 * `actionTargets` merges top-level `actions:` with optional `reasoning.actions:`
 * entries (top-level wins on conflict) so any inline `@actions.X` reference
 * decorates with the correct icon regardless of which list declared it.
 */
export interface SubagentActionsMaps {
  /** Names declared in the subagent's top-level `actions:` block. */
  actionNames: Set<string>;
  /** name → display label (top-level entries only). */
  labelByName: Map<string, string>;
  /** name → `target` string, seeded with reasoning.actions, then top-level. */
  actionTargets: Record<string, string>;
}

export const SubagentActionsContext = createContext<SubagentActionsMaps | null>(null);

export function useSubagentActions(): SubagentActionsMaps {
  const ctx = useContext(SubagentActionsContext);
  if (!ctx) {
    throw new Error('useSubagentActions must be used within SubagentActionsContext.Provider');
  }
  return ctx;
}
