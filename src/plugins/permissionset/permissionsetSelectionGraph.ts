/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Permission Set SelectionGraph (C1) — the plugin's ENTIRE vibe-edit
 * contribution: one forward projection of the parsed permission set into the
 * normalized `SelectableNode` contract, plus the id helpers the panel
 * components stamp as `data-mv-id`. Because both the parser (host) and the UI
 * import the SAME helpers, the id the parser emits and the id the UI renders
 * are identical BY CONSTRUCTION — the generic core-sdk engine then resolves a
 * selected element to its node by pure `Map.get(id)`.
 *
 * SELF-CONTAINED, like `schema`/`agent`: this module projects DIRECTLY off the
 * raw `PermissionSetData` and imports only `./types/` + core-sdk. It reuses
 * NOTHING from `ui/`, so the panel's own render code (`objectRows.ts`,
 * `toPermissionSetView.ts`, `constants.ts`, `helpers.ts`) stays exactly as it
 * was — vibe-edit is added purely on top. This is also what keeps the parser's
 * static import graph free of the `ui/` tree (which Vite wipes from `dist` via
 * `emptyOutDir`) and of `react` (a devDependency), so `getAllVisualizers()`
 * loads cleanly in a pure-Node host.
 *
 * The projection reproduces the panel's own "Object Settings" grouping so the
 * emitted nodes match the DOM 1:1: each object row (real OR synthetic) parents
 * its field / tab / record-type children, and the 14 flat named-access
 * sections hang off the root. The grouping rules below (unqualified field /
 * record-type names, raw `<tab>` value, `standard-` stripping, synthetic rows
 * for objects referenced only by a field/tab/record-type) mirror the panel's
 * `deriveObjectRows` precisely — the same logical inputs yield the same set.
 *
 * Hierarchy (parentId chains):
 *
 *   permissionset (root)
 *   ├─ objectPermission              (one per Object Settings row — real OR synthetic)
 *   │  ├─ fieldPermission            (unqualified field name)
 *   │  ├─ tabSetting                 (raw <tab> value)
 *   │  └─ recordTypeVisibility       (unqualified record-type name)
 *   └─ <14 namedAccess-family sections> (flat children of root; type === section key)
 *
 * filePath: EVERY node carries `data.filePath` (the `.permissionset-meta.xml`).
 * We deliberately do NOT use `sfdxPath()` — editing any grant edits the
 * permission-set file, not the referenced object/field's own metadata file.
 */

import { structuralId, type SelectableNode } from '@salesforce/metadata-core-sdk';
import type {
  PermissionSetData,
  ObjectPermission,
  NamedAccess,
} from './types/PermissionSetData.js';

// ─── id helpers (shared by the parser projection AND the UI stamps) ──────────
// Each node kind gets ONE helper so a component computes the same id the
// projection emits. Ids are structural (parentId + type + apiName) so they are
// deterministic and environment-independent (host === render).

/** Root permission-set node — keyed on the PS api name. */
export function permissionSetNodeId(apiName: string): string {
  return structuralId('', 'permissionset', apiName);
}

/** An Object Settings row (real or synthetic) — child of the root. */
export function objectPermissionNodeId(psApiName: string, objectApiName: string): string {
  return structuralId(permissionSetNodeId(psApiName), 'objectPermission', objectApiName);
}

/** A field-level-security row — child of its object. `fieldApiName` is unqualified. */
export function fieldPermissionNodeId(
  psApiName: string,
  objectApiName: string,
  fieldApiName: string
): string {
  return structuralId(
    objectPermissionNodeId(psApiName, objectApiName),
    'fieldPermission',
    fieldApiName
  );
}

/** A record-type-visibility row — child of its object. `recordTypeName` is unqualified. */
export function recordTypeVisibilityNodeId(
  psApiName: string,
  objectApiName: string,
  recordTypeName: string
): string {
  return structuralId(
    objectPermissionNodeId(psApiName, objectApiName),
    'recordTypeVisibility',
    recordTypeName
  );
}

/** A tab-setting row — child of its object. `tab` is the RAW `<tab>` value. */
export function tabSettingNodeId(psApiName: string, objectApiName: string, tab: string): string {
  return structuralId(objectPermissionNodeId(psApiName, objectApiName), 'tabSetting', tab);
}

/**
 * The named-access-family section keys — every flat `<li>` section the panel
 * renders (everything EXCEPT the folded Object Settings section and the
 * field/tab sections that fold into it). Enumerated locally (not derived from
 * the UI's `PermissionSetSectionKey`) so this module stays self-contained; the
 * panel casts its own section key to this type when stamping.
 */
export type NamedAccessSectionKey =
  | 'apexClassAccesses'
  | 'pageAccesses'
  | 'flowAccesses'
  | 'agentAccesses'
  | 'customPermissions'
  | 'customMetadataTypeAccesses'
  | 'customSettingAccesses'
  | 'externalDataSourceAccesses'
  | 'externalCredentialPrincipalAccesses'
  | 'servicePresenceStatusAccesses'
  | 'emailRoutingAddressAccesses'
  | 'genComputingSummaryDefAccesses'
  | 'userPermissions'
  | 'applicationVisibilities';

/**
 * A flat named-access grant (apexClassAccesses, userPermissions, …). Scoped by
 * the SECTION KEY as the `type` so the SAME name granted in two different
 * sections yields two DISTINCT ids (otherwise both `<li>`s share a `data-mv-id`
 * and selection is ambiguous).
 */
export function namedAccessNodeId(
  psApiName: string,
  sectionKey: NamedAccessSectionKey,
  name: string
): string {
  return structuralId(permissionSetNodeId(psApiName), sectionKey, name);
}

// ─── projection helpers (pure, raw-data only — no ui/, no react) ─────────────

/** Field names arrive qualified as "Object.Field"; split into the two parts. */
function splitQualified(qualified: string): { object: string; field: string } {
  const dot = qualified.indexOf('.');
  return dot < 0
    ? { object: '—', field: qualified }
    : { object: qualified.slice(0, dot), field: qualified.slice(dot + 1) };
}

/**
 * The 14 flat named-access sections in the panel's canonical display order
 * (SECTION_DISPLAY_ORDER minus the folded object section). Each entry maps the
 * VIEW section key the UI stamps to the raw grant array it comes from — so
 * `pageAccesses` reads `apexPageAccesses`, `applicationVisibilities` maps its
 * `application`/`visible` to `name`/`enabled`, etc. Enabled-only, matching the
 * panel (it renders enabled toggles only, so the DOM stamps only those).
 */
const NAMED_ACCESS_SECTIONS: Array<{
  key: NamedAccessSectionKey;
  get: (d: PermissionSetData) => NamedAccess[];
}> = [
  { key: 'apexClassAccesses', get: (d) => d.apexClassAccesses },
  { key: 'pageAccesses', get: (d) => d.apexPageAccesses },
  { key: 'flowAccesses', get: (d) => d.flowAccesses },
  { key: 'agentAccesses', get: (d) => d.agentAccesses },
  { key: 'customPermissions', get: (d) => d.customPermissions },
  { key: 'customMetadataTypeAccesses', get: (d) => d.customMetadataTypeAccesses },
  { key: 'customSettingAccesses', get: (d) => d.customSettingAccesses },
  { key: 'externalDataSourceAccesses', get: (d) => d.externalDataSourceAccesses },
  { key: 'externalCredentialPrincipalAccesses', get: (d) => d.externalCredentialPrincipalAccesses },
  { key: 'servicePresenceStatusAccesses', get: (d) => d.servicePresenceStatusAccesses },
  { key: 'emailRoutingAddressAccesses', get: (d) => d.emailRoutingAddressAccesses },
  { key: 'genComputingSummaryDefAccesses', get: (d) => d.genComputingSummaryDefAccesses },
  { key: 'userPermissions', get: (d) => d.userPermissions },
  {
    key: 'applicationVisibilities',
    get: (d) =>
      d.applicationVisibilities.map((av) => ({ name: av.application, enabled: av.visible })),
  },
];

/** The six CRUD + "view/modify all" flags, normalized to the emit attribute names. */
function objectAttributes(op: ObjectPermission) {
  return {
    create: op.allowCreate,
    read: op.allowRead,
    edit: op.allowEdit,
    del: op.allowDelete,
    viewAll: op.viewAllRecords,
    viewAllFields: op.viewAllFields,
    modifyAll: op.modifyAllRecords,
  };
}

/** An all-false object grant for a synthetic row (object referenced only by a child). */
const EMPTY_OBJECT_GRANT = {
  create: false,
  read: false,
  edit: false,
  del: false,
  viewAll: false,
  viewAllFields: false,
  modifyAll: false,
};

interface ObjectRow {
  object: string;
  grant: ReturnType<typeof objectAttributes>;
  synthetic: boolean;
  fields: { field: string; readable: boolean; editable: boolean }[];
  tab?: { name: string; visibility: string };
  recordTypes: { name: string; visible: boolean }[];
}

/**
 * Group the raw grants into "Object Settings" rows exactly as the panel's
 * `deriveObjectRows` does — real objectPermission rows in source order, then
 * synthetic rows (first-seen order across fields → record types → tabs) for
 * objects referenced only by a field / record type / tab.
 */
function deriveObjectRows(data: PermissionSetData): ObjectRow[] {
  // Fields grouped by their (unqualified-owning) object, in source order.
  const fieldsByObject = new Map<
    string,
    { field: string; readable: boolean; editable: boolean }[]
  >();
  for (const fp of data.fieldPermissions) {
    const { object, field } = splitQualified(fp.field);
    const entry = { field, readable: fp.readable, editable: fp.editable };
    const list = fieldsByObject.get(object);
    if (list) {
      list.push(entry);
    } else {
      fieldsByObject.set(object, [entry]);
    }
  }

  // Tabs keyed by object name. A custom-object tab's name IS the object api
  // name; a standard-object tab is prefixed "standard-", so strip that to
  // match. VF-page / web tabs won't match any object and fall through to a
  // synthetic row. We retain the RAW `<tab>` value for the node's apiName.
  const tabByObject = new Map<string, { name: string; visibility: string }>();
  for (const t of data.tabSettings) {
    const object = t.tab.startsWith('standard-') ? t.tab.slice('standard-'.length) : t.tab;
    tabByObject.set(object, { name: t.tab, visibility: t.visibility });
  }

  // Record types keyed by their object prefix ("Object.RecordType").
  const rtsByObject = new Map<string, { name: string; visible: boolean }[]>();
  for (const rt of data.recordTypeVisibilities) {
    const dot = rt.recordType.indexOf('.');
    const object = dot < 0 ? rt.recordType : rt.recordType.slice(0, dot);
    const name = dot < 0 ? rt.recordType : rt.recordType.slice(dot + 1);
    const entry = { name, visible: rt.visible };
    const list = rtsByObject.get(object);
    if (list) {
      list.push(entry);
    } else {
      rtsByObject.set(object, [entry]);
    }
  }

  const buildRow = (object: string, grant: ObjectRow['grant'], synthetic: boolean): ObjectRow => ({
    object,
    grant,
    synthetic,
    fields: fieldsByObject.get(object) ?? [],
    tab: tabByObject.get(object),
    recordTypes: rtsByObject.get(object) ?? [],
  });

  const rows: ObjectRow[] = data.objectPermissions.map((op) =>
    buildRow(op.object, objectAttributes(op), false)
  );
  const covered = new Set(data.objectPermissions.map((op) => op.object));

  // Objects referenced only via fields / record types / tabs still get a
  // (synthetic) row so their nested grants surface. First-seen order across the
  // three sources, matching the panel.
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
    rows.push(buildRow(object, { ...EMPTY_OBJECT_GRANT }, true));
  }

  return rows;
}

/**
 * Emit the full Permission Set SelectionGraph. Used by
 * `PermissionSetParser.getSelectableNodes()` (host) and matched exactly by the
 * `data-mv-id` the panel components render (both via the helpers above).
 */
export function permissionsetSelectableNodes(data: PermissionSetData): SelectableNode[] {
  const psApiName = data.apiName;
  const filePath = data.filePath;
  const rootId = permissionSetNodeId(psApiName);
  const nodes: SelectableNode[] = [];

  // Root — always present (a PS always has an api name). This is the only node
  // for an otherwise-empty permission set.
  nodes.push({
    id: rootId,
    type: 'permissionset',
    apiName: psApiName,
    attributes: {
      label: data.label,
      ...(data.description ? { description: data.description } : {}),
      ...(data.license ? { license: data.license } : {}),
      hasActivationRequired: data.hasActivationRequired,
    },
    filePath,
  });

  // Object Settings — one node per row (real OR synthetic), then its nested
  // field / tab / record-type children. Child order mirrors the DOM
  // (fields → tab → record types).
  for (const row of deriveObjectRows(data)) {
    const objId = objectPermissionNodeId(psApiName, row.object);
    nodes.push({
      id: objId,
      type: 'objectPermission',
      apiName: row.object,
      parentId: rootId,
      attributes: { ...row.grant, synthetic: row.synthetic },
      filePath,
    });

    for (const f of row.fields) {
      nodes.push({
        id: fieldPermissionNodeId(psApiName, row.object, f.field),
        type: 'fieldPermission',
        apiName: f.field,
        parentId: objId,
        attributes: { readable: f.readable, editable: f.editable },
        filePath,
      });
    }

    if (row.tab) {
      nodes.push({
        id: tabSettingNodeId(psApiName, row.object, row.tab.name),
        type: 'tabSetting',
        apiName: row.tab.name,
        parentId: objId,
        attributes: { visibility: row.tab.visibility },
        filePath,
      });
    }

    for (const rt of row.recordTypes) {
      nodes.push({
        id: recordTypeVisibilityNodeId(psApiName, row.object, rt.name),
        type: 'recordTypeVisibility',
        apiName: rt.name,
        parentId: objId,
        attributes: { visible: rt.visible },
        filePath,
      });
    }
  }

  // The 14 flat named-access sections — enabled grants only (the panel renders
  // enabled toggles only, so the DOM only stamps those). `type` === section key
  // keeps same-named grants across sections distinct.
  for (const section of NAMED_ACCESS_SECTIONS) {
    for (const item of section.get(data)) {
      if (!item.enabled) {
        continue;
      }
      nodes.push({
        id: namedAccessNodeId(psApiName, section.key, item.name),
        type: section.key,
        apiName: item.name,
        parentId: rootId,
        attributes: { section: section.key, enabled: true },
        filePath,
      });
    }
  }

  return nodes;
}
