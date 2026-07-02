/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { createContext, useContext } from 'react';

/**
 * Shared open/close state for collapsible cards inside the reasoning tree
 * (IfCard, NestedIf, RunCard). One `Set<id>` lives at the StructuredInstructions
 * root and is updated through `toggle()`; each card subscribes via `isOpen(id)`
 * instead of mounting its own `useState`. Centralizing the bit also lets a
 * future "collapse all" action operate on a single source of truth.
 */
export interface OpenCardsContextValue {
  isOpen: (id: string) => boolean;
  toggle: (id: string) => void;
}

export const OpenCardsContext = createContext<OpenCardsContextValue | null>(null);

export function useOpenCard(id: string): [boolean, () => void] {
  const ctx = useContext(OpenCardsContext);
  if (!ctx) {
    throw new Error('useOpenCard must be used within OpenCardsContext.Provider');
  }
  return [ctx.isOpen(id), () => ctx.toggle(id)];
}
