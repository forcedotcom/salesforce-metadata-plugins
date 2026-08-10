/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Pure helper functions for the permission-set panel. Keep this module free of
 * React/DOM so it can be unit-tested and reused across components.
 */

import { USER_PERMISSION_LABELS } from './constants';

/** Field names arrive qualified as "Object.Field"; split into the two parts. */
export function splitFieldName(qualified: string): { object: string; field: string } {
  const dot = qualified.indexOf('.');
  return dot < 0
    ? { object: '—', field: qualified }
    : { object: qualified.slice(0, dot), field: qualified.slice(dot + 1) };
}

/**
 * Human-readable label for a user-permission API name. Prefers the curated
 * map; otherwise de-camelCases the name (e.g. `ViewAllActivities` → "View All
 * Activities"). Also strips a leading "Permissions" if present, so it handles
 * the SObject-field form too. Acronyms like API aren't special-cased in the
 * fallback — those that matter live in the curated map above.
 */
export function friendlyPermissionName(apiName: string): string {
  const mapped = USER_PERMISSION_LABELS[apiName];
  if (mapped) return mapped;
  return (
    apiName
      .replace(/^Permissions/, '')
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
      .trim() || apiName
  );
}

/**
 * Field-row tick builder (7 columns: Create, Read, Edit, Delete, View All,
 * Modify All, View All Fields). Fields only carry Read/Edit — the other slots
 * come back `null` so the row renders blank cells there.
 */
export const flsTicks = (read: boolean, edit: boolean): (boolean | null)[] => [
  null,
  read,
  edit,
  null,
  null,
  null,
  null,
];
