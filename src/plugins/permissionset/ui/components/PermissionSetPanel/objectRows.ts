/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Pure derivations that turn a `PermissionSetView` into the "Object Settings"
 * data shape the panel renders — object rows with fields / tabs / record types
 * folded in, plus the orphan tabs/record types that couldn't be matched to any
 * object. Extracted so the panel container can stay a thin renderer.
 */

import { useMemo } from 'react';
import type {
  PermissionSetView,
  PermissionSetObjectPerm,
  PermissionSetFieldPerm,
  ObjectRow,
} from './permissionset-types';
import { groupObjectSettings } from '../../../objectGrouping';

export interface DerivedObjectData {
  objectRows: ObjectRow[];
}

const objectGrantWordsRaw = (p: PermissionSetObjectPerm): string => {
  const w: string[] = [];
  if (p.create) w.push('create');
  if (p.read) w.push('read');
  if (p.edit) w.push('edit', 'update');
  if (p.del) w.push('delete');
  if (p.viewAll) w.push('view all');
  if (p.viewAllFields) w.push('view all fields');
  if (p.modifyAll) w.push('modify all');
  return w.join(' ');
};

const fieldGrantWordsRaw = (perm: PermissionSetFieldPerm): string => {
  const w: string[] = [];
  if (perm.readable) w.push('read');
  if (perm.editable) w.push('edit', 'update');
  return w.join(' ');
};

/**
 * "Object Settings" rows — the Setup mental model. Each object bundles its
 * object permissions with the field-level security, tab visibility, and
 * record types scoped to it:
 *   • Fields (keyed "Object.Field") group onto their object.
 *   • Record types (keyed "Object.RecordType") group onto their object; the
 *     part after the dot is the record-type name.
 *   • A tab whose name equals the object name is that object's tab.
 * An object that has any of these but no object-permission row of its own
 * becomes a synthetic row so its nested grants still surface. Preserves the
 * object-permissions source order, with synthetic objects appended after in
 * first-seen order. Tabs / record types that don't key to an object are
 * returned separately so the caller can surface them without dropping them.
 *
 * Each row carries precomputed lowercased fields (object name, grant words,
 * nested content) and a single concatenated `searchHaystack` so the panel's
 * search filter is one `indexOf` per row rather than a re-lowercase + array
 * allocation per keystroke. See H1 in the perf review.
 */
export function useObjectRows(data: PermissionSetView | undefined): DerivedObjectData {
  return useMemo(() => {
    if (!data) {
      return {
        objectRows: [] as ObjectRow[],
      };
    }

    // The "Object Settings" grouping (which rows exist, in what order, and what
    // folds under each) is owned by the SHARED `groupObjectSettings` that the
    // parser's SelectionGraph projection also consumes — so the `data-mv-id`s
    // stamped from these rows resolve to the nodes the parser emitted. Here we
    // only DECORATE each grouped row with the panel's search/display fields
    // (lowercased names, per-row `searchHaystack`); we do not re-derive the
    // grouping. Accessors adapt this panel's `PermissionSetView` shape (record
    // types use `name`/`enabled`) to the grouper's expected inputs.
    const grouped = groupObjectSettings({
      objectPermissions: data.objectPermissions,
      objectKey: (p) => p.object,
      fieldPermissions: data.fieldPermissions,
      fieldName: (fp) => fp.field,
      tabSettings: data.tabSettings,
      tabValue: (t) => t.tab,
      recordTypeVisibilities: data.recordTypeVisibilities,
      recordTypeName: (rt) => rt.name,
    });

    const decorate = (row: (typeof grouped)[number]): ObjectRow => {
      // Real rows carry their ObjectPermission through as `objectSource`;
      // synthetic rows (object referenced only via a field/tab/record type)
      // render dashed all-false CRUD so nothing is dropped from the audit.
      const base: PermissionSetObjectPerm = row.objectSource ?? {
        object: row.object,
        create: false,
        read: false,
        edit: false,
        del: false,
        viewAll: false,
        viewAllFields: false,
        modifyAll: false,
      };
      const objectLower = base.object.toLowerCase();
      const fields: ObjectRow['fields'] = row.fields.map((gf) => {
        const perm = gf.source;
        return {
          field: gf.field,
          perm,
          fieldLower: gf.field.toLowerCase(),
          qualifiedLower: `${objectLower}.${gf.field.toLowerCase()}`,
          grantWordsLower: fieldGrantWordsRaw(perm),
        };
      });
      const tabVisibility = row.tab?.source.visibility;
      const tabName = row.tab?.rawTab;
      const recordTypes: ObjectRow['recordTypes'] = row.recordTypes.map((gr) => {
        const visible = gr.source.enabled;
        return {
          name: gr.name,
          visible,
          nameLower: gr.name.toLowerCase(),
          visibilityLower: visible ? 'visible' : 'hidden',
        };
      });
      const grantWordsLower = objectGrantWordsRaw(base);
      // Concatenate every searchable string into a single lowercased string.
      // A single `indexOf` on the full haystack replaces the old per-row loop
      // that re-lowercased and array-joined on every keystroke.
      const haystackParts: string[] = [objectLower, grantWordsLower];
      for (const f of fields) {
        haystackParts.push(f.fieldLower, f.qualifiedLower, f.grantWordsLower);
      }
      for (const rt of recordTypes) {
        haystackParts.push(rt.nameLower, rt.visibilityLower);
      }
      if (tabVisibility) haystackParts.push('tab', tabVisibility.toLowerCase());
      return {
        ...base,
        fields,
        tabVisibility,
        tabName,
        recordTypes,
        synthetic: row.synthetic,
        objectLower,
        grantWordsLower,
        searchHaystack: haystackParts.join(' '),
      };
    };

    return { objectRows: grouped.map(decorate) };
  }, [data]);
}

// ─── Search-match helpers ──────────────────────────────────────────

/**
 * Whether an Object Settings row matches a query. Uses the row's precomputed
 * `searchHaystack` — a single `indexOf` on a concatenated lowercase string —
 * so filtering is O(N) per keystroke instead of allocating word-arrays and
 * re-lowercasing every field/RT/tab per row.
 *
 * `needleLower` MUST be lowercase and trimmed by the caller (do it ONCE per
 * search, not per row).
 */
export function objectRowMatchesLower(r: ObjectRow, needleLower: string): boolean {
  return !needleLower || r.searchHaystack.includes(needleLower);
}

/** Legacy shim retained for tests / external callers. Lowercases the needle. */
export function objectRowMatches(r: ObjectRow, needle: string): boolean {
  return objectRowMatchesLower(r, needle.trim().toLowerCase());
}

/** Exposed for tests — the same word set embedded in each row's haystack. */
export function objectGrantWords(p: PermissionSetObjectPerm): string {
  return objectGrantWordsRaw(p);
}

/** Exposed for tests — the same word set embedded in each field's haystack. */
export function fieldGrantWords(perm: PermissionSetFieldPerm): string {
  return fieldGrantWordsRaw(perm);
}
