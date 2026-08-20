/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * The SINGLE source of truth for the permission set's "Object Settings"
 * grouping — the rules that decide, from the flat grants, which object rows
 * exist (real vs synthetic), in what order, and which field / tab / record-type
 * grants fold under each.
 *
 * Two consumers depend on this grouping producing an IDENTICAL set of rows:
 *   • the parser projection (`permissionsetSelectionGraph.ts`) emits one
 *     `SelectableNode` per row + nested grant, keyed by structural id; and
 *   • the panel (`ui/.../objectRows.ts`) renders those same rows and stamps the
 *     matching `data-mv-id`.
 * If the two derivations ever disagreed on an object key, a field/record-type
 * name, or whether a synthetic row exists, the id the panel stamps would not
 * resolve to any parser node and selection would silently break. Extracting the
 * grouping here — consumed by BOTH sides — makes that class of divergence
 * impossible: there is only one implementation to keep correct.
 *
 * Kept deliberately PURE and generic (no `ui/`, no React, no data-shape
 * imports): the parser reads raw `PermissionSetData` and the panel reads the
 * normalized `PermissionSetView`, whose member field names differ, so each
 * caller supplies accessors and the grouper passes the ORIGINAL source items
 * back through untouched (`.source`) for the caller to decorate. Living outside
 * `ui/` also keeps the parser's static import graph free of the Vite-wiped
 * `ui/` tree and of `react` (see the packaging guard test).
 */

// ─── name splitting (the parity-critical rules) ──────────────────────────────

/**
 * Split a field's qualified `"Object.Field"` on the first dot. An UNDOTTED
 * value gets the `'—'` object sentinel — such a field keys to no real object
 * and (because `'—'` is never promoted to a synthetic row, see below) surfaces
 * nowhere, matching the panel's long-standing behavior.
 */
export function splitFieldName(qualified: string): { object: string; field: string } {
  const dot = qualified.indexOf('.');
  return dot < 0
    ? { object: '—', field: qualified }
    : { object: qualified.slice(0, dot), field: qualified.slice(dot + 1) };
}

/**
 * Split a record type's qualified `"Object.RecordType"` on the first dot.
 * Distinct from {@link splitFieldName}: an UNDOTTED record type keeps the whole
 * string as BOTH the object key and the name (no `'—'` sentinel), so it still
 * mints a synthetic object row. Preserved exactly as both derivations did it.
 */
export function splitRecordTypeName(qualified: string): { object: string; name: string } {
  const dot = qualified.indexOf('.');
  return dot < 0
    ? { object: qualified, name: qualified }
    : { object: qualified.slice(0, dot), name: qualified.slice(dot + 1) };
}

/**
 * The object a tab keys to. A custom-object tab's name IS the object api name
 * (e.g. `"Space_Station__c"`); a standard-object tab is prefixed `"standard-"`
 * (e.g. `"standard-Account"`), so strip that to match. VF-page / web tabs match
 * no object and fall through to a synthetic row. The RAW value is retained
 * separately (see `GroupedTab.rawTab`) for the tab node's apiName.
 */
export function tabToObject(tab: string): string {
  return tab.startsWith('standard-') ? tab.slice('standard-'.length) : tab;
}

// ─── grouped-row shape (generic over each caller's source item) ──────────────

/** A field grant folded under its object; `field` is unqualified. */
export interface GroupedField<F> {
  field: string;
  source: F;
}

/** A tab grant folded under its object; `rawTab` is the source `<tab>` value. */
export interface GroupedTab<T> {
  rawTab: string;
  source: T;
}

/** A record-type grant folded under its object; `name` is unqualified. */
export interface GroupedRecordType<R> {
  name: string;
  source: R;
}

/** One "Object Settings" row with its nested grants folded in. */
export interface GroupedObjectRow<O, F, T, R> {
  /** Object api name (or, for a tab-only synthetic row, the raw tab value). */
  object: string;
  /**
   * The real ObjectPermission this row was built from, passed straight through
   * for the caller to read CRUD flags off. `undefined` ⇔ `synthetic` — the row
   * exists only because a field / tab / record type referenced this object.
   */
  objectSource?: O;
  synthetic: boolean;
  fields: GroupedField<F>[];
  tab?: GroupedTab<T>;
  recordTypes: GroupedRecordType<R>[];
}

/** The grants + accessors a caller feeds in; accessors normalize shape differences. */
export interface GroupingSources<O, F, T, R> {
  objectPermissions: readonly O[];
  objectKey: (o: O) => string;
  fieldPermissions: readonly F[];
  /** Qualified `"Object.Field"`. */
  fieldName: (f: F) => string;
  tabSettings: readonly T[];
  /** Raw `<tab>` value. */
  tabValue: (t: T) => string;
  recordTypeVisibilities: readonly R[];
  /** Qualified `"Object.RecordType"`. */
  recordTypeName: (r: R) => string;
}

/**
 * Group the flat grants into "Object Settings" rows: real objectPermission rows
 * in source order, then synthetic rows (first-seen order across fields → record
 * types → tabs) for objects referenced only by a field / record type / tab.
 * Within a row, fields / record types keep source order. Deterministic and
 * side-effect-free.
 */
export function groupObjectSettings<O, F, T, R>(
  s: GroupingSources<O, F, T, R>
): GroupedObjectRow<O, F, T, R>[] {
  // Fields grouped by their (unqualified-owning) object, in source order.
  const fieldsByObject = new Map<string, GroupedField<F>[]>();
  for (const f of s.fieldPermissions) {
    const { object, field } = splitFieldName(s.fieldName(f));
    const entry: GroupedField<F> = { field, source: f };
    const list = fieldsByObject.get(object);
    if (list) {
      list.push(entry);
    } else {
      fieldsByObject.set(object, [entry]);
    }
  }

  // Tabs keyed by (stripped) object; raw value retained for the node apiName.
  const tabByObject = new Map<string, GroupedTab<T>>();
  for (const t of s.tabSettings) {
    const rawTab = s.tabValue(t);
    tabByObject.set(tabToObject(rawTab), { rawTab, source: t });
  }

  // Record types keyed by their object prefix; unqualified name retained.
  const rtsByObject = new Map<string, GroupedRecordType<R>[]>();
  for (const r of s.recordTypeVisibilities) {
    const { object, name } = splitRecordTypeName(s.recordTypeName(r));
    const entry: GroupedRecordType<R> = { name, source: r };
    const list = rtsByObject.get(object);
    if (list) {
      list.push(entry);
    } else {
      rtsByObject.set(object, [entry]);
    }
  }

  const buildRow = (object: string, objectSource: O | undefined): GroupedObjectRow<O, F, T, R> => ({
    object,
    objectSource,
    synthetic: objectSource === undefined,
    fields: fieldsByObject.get(object) ?? [],
    tab: tabByObject.get(object),
    recordTypes: rtsByObject.get(object) ?? [],
  });

  const rows: GroupedObjectRow<O, F, T, R>[] = s.objectPermissions.map((o) =>
    buildRow(s.objectKey(o), o)
  );
  const covered = new Set(s.objectPermissions.map((o) => s.objectKey(o)));

  // Objects referenced only via fields / record types / tabs still get a
  // (synthetic) row so their nested grants surface. First-seen order across the
  // three sources. `'—'` (undotted-field sentinel) is never promoted.
  const extra = new Set<string>();
  for (const object of fieldsByObject.keys()) {
    if (object !== '—' && !covered.has(object)) {
      extra.add(object);
    }
  }
  for (const object of rtsByObject.keys()) {
    if (!covered.has(object)) {
      extra.add(object);
    }
  }
  for (const object of tabByObject.keys()) {
    if (!covered.has(object)) {
      extra.add(object);
    }
  }
  for (const object of extra) {
    rows.push(buildRow(object, undefined));
  }

  return rows;
}
