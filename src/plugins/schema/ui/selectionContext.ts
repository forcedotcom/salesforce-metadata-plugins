/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Bridges the shared marquee selection state down to deeply-nested schema
 * components (ObjectCard, FieldRow) so they can render a "selected" style
 * without prop-drilling through React Flow's nodeTypes. ERDCanvas provides the
 * value from useMarqueeSelection; consumers only read isSelected().
 */
import { createContext, useContext } from 'react';

export interface SchemaSelectionContextValue {
  /** Whether select mode is active (elements are interactive only then). */
  active: boolean;
  /** True if the given element (type + id) is currently selected. */
  isSelected: (type: string, id: string) => boolean;
}

export const SchemaSelectionContext = createContext<SchemaSelectionContextValue | null>(null);

export function useSchemaSelection(): SchemaSelectionContextValue | null {
  return useContext(SchemaSelectionContext);
}

/** Element id used in data-mv-id for an object. */
export function objectElementId(apiName: string): string {
  return apiName;
}

/** Element id used in data-mv-id for a field: `Object__c::Field__c`. */
export function fieldElementId(objectApiName: string, fieldApiName: string): string {
  return `${objectApiName}::${fieldApiName}`;
}
