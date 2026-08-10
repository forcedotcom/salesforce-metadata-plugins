/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Panel-side entry to the Object Settings derivation. The PURE derivation and
 * its search/grant helpers live in `../../../selection/objectRows` (outside
 * the Vite-wiped `ui/` tree) so the SelectionGraph projection — imported by the
 * host-side parser — can share the exact same logic without dragging React or a
 * soon-to-be-deleted `ui/` module into the parser graph. This module is the
 * thin React `useMemo` wrapper plus re-exports, keeping ONE source of truth.
 */

import { useMemo } from 'react';
import type { PermissionSetView } from './permissionset-types';
import { deriveObjectRows, type DerivedObjectData } from '../../../selection/objectRows';

export type { DerivedObjectData } from '../../../selection/objectRows';
export {
  deriveObjectRows,
  objectRowMatchesLower,
  objectRowMatches,
  objectGrantWords,
  fieldGrantWords,
} from '../../../selection/objectRows';

export function useObjectRows(data: PermissionSetView | undefined): DerivedObjectData {
  return useMemo(() => deriveObjectRows(data), [data]);
}
