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
  PermissionSetTabSetting,
  ObjectRow,
} from './permissionset-types';
import { splitFieldName } from './helpers';

export interface DerivedObjectData {
  objectRows: ObjectRow[];
  orphanTabs: PermissionSetTabSetting[];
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
        orphanTabs: [] as PermissionSetTabSetting[],
      };
    }

    type FieldEntry = ObjectRow['fields'][number];
    const fieldsByObject = new Map<string, FieldEntry[]>();
    for (const perm of data.fieldPermissions) {
      const { object, field } = splitFieldName(perm.field);
      const entry: FieldEntry = {
        field,
        perm,
        fieldLower: field.toLowerCase(),
        qualifiedLower: `${object.toLowerCase()}.${field.toLowerCase()}`,
        grantWordsLower: fieldGrantWordsRaw(perm),
      };
      const list = fieldsByObject.get(object);
      if (list) list.push(entry);
      else fieldsByObject.set(object, [entry]);
    }

    // Tabs keyed by object name. A custom-object tab's name IS the object API
    // name (e.g. "Space_Station__c"); a standard-object tab is prefixed
    // "standard-" (e.g. "standard-Opportunity"), so strip that to match the
    // object. VF-page / web tabs won't match any object and fall through.
    const tabToObject = (tab: string) =>
      tab.startsWith('standard-') ? tab.slice('standard-'.length) : tab;
    const tabByObject = new Map<string, string>();
    for (const t of data.tabSettings) tabByObject.set(tabToObject(t.tab), t.visibility);

    // Record types keyed by their object prefix ("Object.RecordType").
    type RtEntry = ObjectRow['recordTypes'][number];
    const rtsByObject = new Map<string, RtEntry[]>();
    for (const rt of data.recordTypeVisibilities) {
      const dot = rt.name.indexOf('.');
      const object = dot < 0 ? rt.name : rt.name.slice(0, dot);
      const name = dot < 0 ? rt.name : rt.name.slice(dot + 1);
      const visible = rt.enabled;
      const entry: RtEntry = {
        name,
        visible,
        nameLower: name.toLowerCase(),
        visibilityLower: visible ? 'visible' : 'hidden',
      };
      const list = rtsByObject.get(object);
      if (list) list.push(entry);
      else rtsByObject.set(object, [entry]);
    }

    const buildRow = (base: PermissionSetObjectPerm, synthetic = false): ObjectRow => {
      const fields = fieldsByObject.get(base.object) ?? [];
      const tabVisibility = tabByObject.get(base.object);
      const recordTypes = rtsByObject.get(base.object) ?? [];
      const objectLower = base.object.toLowerCase();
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
        recordTypes,
        synthetic,
        objectLower,
        grantWordsLower,
        searchHaystack: haystackParts.join(' '),
      };
    };

    const rows: ObjectRow[] = data.objectPermissions.map((p) => buildRow(p));
    const covered = new Set(data.objectPermissions.map((p) => p.object));

    // Any object that only appears via fields or record types (both inherently
    // object-scoped) still deserves a row so its nested grants show. Tabs do
    // NOT mint synthetic objects — a tab can be a VF-page / web tab with no
    // backing object, so an unmatched tab stays an orphan (surfaced below)
    // rather than inventing a fake object for it.
    const extra = new Set<string>();
    for (const object of fieldsByObject.keys())
      if (object !== '—' && !covered.has(object)) extra.add(object);
    for (const object of rtsByObject.keys()) if (!covered.has(object)) extra.add(object);
    for (const object of extra) {
      rows.push(
        buildRow(
          {
            object,
            create: false,
            read: false,
            edit: false,
            del: false,
            viewAll: false,
            viewAllFields: false,
            modifyAll: false,
          },
          true
        )
      );
    }

    // Tabs that never matched an object — surfaced separately. Record types
    // don't have their own orphan list: any object referenced only via a record
    // type gets a synthetic row above (see `extra`), so `rtsByObject` is
    // always fully covered by the time we get here.
    const objectNames = new Set(rows.map((r) => r.object));
    const orphanTabs = data.tabSettings.filter((t) => !objectNames.has(tabToObject(t.tab)));

    return { objectRows: rows, orphanTabs };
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
