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
 * raw `PermissionSetData` and imports only `./types/`, `./objectGrouping.js`,
 * and core-sdk. It reuses NOTHING from `ui/`, so the panel's own render code
 * (`objectRows.ts`, `toPermissionSetView.ts`, `constants.ts`, `helpers.ts`)
 * stays as it was — vibe-edit is added purely on top. This is also what keeps
 * the parser's static import graph free of the `ui/` tree (which Vite wipes
 * from `dist` via `emptyOutDir`) and of `react` (a devDependency), so
 * `getAllVisualizers()` loads cleanly in a pure-Node host.
 *
 * The projection reproduces the panel's "Object Settings" grouping so the
 * emitted nodes match the DOM 1:1: each object row (real OR synthetic) parents
 * its field / tab / record-type children, and the 14 flat named-access
 * sections hang off the root. The grouping itself — which object rows exist, in
 * what order, and which field/tab/record-type grants fold under each — is NOT
 * re-implemented here: it comes from the SHARED `groupObjectSettings`
 * (`./objectGrouping.js`) that the panel's `useObjectRows` also consumes, so the
 * ids emitted here and the `data-mv-id`s the panel stamps cannot drift apart.
 * This projection only reads the grant PAYLOADS (CRUD flags, readable/editable,
 * visibility) off each grouped row's passed-through `.source`.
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
import { groupObjectSettings } from './objectGrouping.js';
import type { NamedAccessSectionKey } from './sectionKeys.js';

// ─── id helpers (shared by the parser projection AND the UI stamps) ──────────
// Each node kind gets ONE helper so a component computes the same id the
// projection emits. Ids are structural (parentId + type + apiName) so they are
// deterministic and environment-independent (host === render).

/** Root permission-set node — keyed on the PS api name. */
export function permissionSetNodeId(apiName: string): string {
  return structuralId('', 'permissionset', apiName);
}

/**
 * The overview-card title (the permission set's label) — a pure-label heading
 * child of the root. Selecting it targets JUST the label, without pulling in the
 * whole permission set. Mirrors the agent plugin's header-card title heading.
 */
export function permissionSetTitleNodeId(psApiName: string): string {
  return structuralId(permissionSetNodeId(psApiName), 'heading', 'title');
}

/**
 * The overview-card description paragraph — a child of the root, selectable on
 * its own so the user can edit just the description. Mirrors the agent plugin's
 * standalone description node.
 */
export function permissionSetDescriptionNodeId(psApiName: string): string {
  return structuralId(permissionSetNodeId(psApiName), 'description', 'description');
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

// `NamedAccessSectionKey` — the flat `<li>` section keys — is derived from the
// canonical `NAMED_ACCESS_SECTION_KEYS` tuple in `./sectionKeys.js`, the SINGLE
// source of truth the panel's `PermissionSetSectionKey` also derives from, so
// the two sides can no longer drift. It is re-exported here (imported above for
// local use) for the panel, which casts its own section key to it when stamping.
export type { NamedAccessSectionKey };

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

// Compile-time exhaustiveness: the `key`s in NAMED_ACCESS_SECTIONS above must be
// EXACTLY the canonical `NamedAccessSectionKey` set (from `./sectionKeys.js`) —
// no missing key (a section that emits no nodes → the panel's stamped
// `data-mv-id` resolves to nothing) and no stray key. Adding a key to the tuple
// therefore forces adding its raw-array mapping here, or this line fails `tsc`.
type _MappedSectionKey = (typeof NAMED_ACCESS_SECTIONS)[number]['key'];
const _assertSectionsCoverAllKeys: [_MappedSectionKey] extends [NamedAccessSectionKey]
  ? [NamedAccessSectionKey] extends [_MappedSectionKey]
    ? true
    : ['missing section mapping for a NamedAccessSectionKey']
  : ['NAMED_ACCESS_SECTIONS has a key not in NamedAccessSectionKey'] = true;
void _assertSectionsCoverAllKeys;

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

  // Root — always present (a PS always has an api name). For an otherwise-empty
  // permission set the only nodes are this root plus its title heading.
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

  // Overview-card header sub-nodes — the title (label) and description are
  // individually selectable so the user can target JUST the label or JUST the
  // description without selecting the whole set. Mirrors the agent plugin's
  // header card (title heading + standalone description). The title always
  // renders (the h1 shows the label or the file name), so it is always emitted;
  // the description node exists only when there is a description to stamp.
  nodes.push({
    id: permissionSetTitleNodeId(psApiName),
    type: 'heading',
    apiName: data.label || psApiName,
    parentId: rootId,
    attributes: { role: 'title', ...(data.label ? { label: data.label } : {}) },
    filePath,
  });
  if (data.description) {
    nodes.push({
      id: permissionSetDescriptionNodeId(psApiName),
      type: 'description',
      apiName: `${data.label || psApiName}.description`,
      parentId: rootId,
      attributes: { description: data.description },
      filePath,
    });
  }

  // Object Settings — one node per row (real OR synthetic), then its nested
  // field / tab / record-type children. Child order mirrors the DOM
  // (fields → tab → record types). The grouping (which rows exist, in what
  // order, and what folds under each) comes from the SHARED `groupObjectSettings`
  // that the panel also consumes, so these ids match the stamped `data-mv-id`
  // by construction; here we only read the grant payloads off each `.source`.
  const objectRows = groupObjectSettings({
    objectPermissions: data.objectPermissions,
    objectKey: (op) => op.object,
    fieldPermissions: data.fieldPermissions,
    fieldName: (fp) => fp.field,
    tabSettings: data.tabSettings,
    tabValue: (t) => t.tab,
    recordTypeVisibilities: data.recordTypeVisibilities,
    recordTypeName: (rt) => rt.recordType,
  });
  for (const row of objectRows) {
    const objId = objectPermissionNodeId(psApiName, row.object);
    const grant = row.objectSource ? objectAttributes(row.objectSource) : EMPTY_OBJECT_GRANT;
    nodes.push({
      id: objId,
      type: 'objectPermission',
      apiName: row.object,
      parentId: rootId,
      attributes: { ...grant, synthetic: row.synthetic },
      filePath,
    });

    for (const f of row.fields) {
      nodes.push({
        id: fieldPermissionNodeId(psApiName, row.object, f.field),
        type: 'fieldPermission',
        apiName: f.field,
        parentId: objId,
        attributes: { readable: f.source.readable, editable: f.source.editable },
        filePath,
      });
    }

    if (row.tab) {
      nodes.push({
        id: tabSettingNodeId(psApiName, row.object, row.tab.rawTab),
        type: 'tabSetting',
        apiName: row.tab.rawTab,
        parentId: objId,
        attributes: { visibility: row.tab.source.visibility },
        filePath,
      });
    }

    for (const rt of row.recordTypes) {
      nodes.push({
        id: recordTypeVisibilityNodeId(psApiName, row.object, rt.name),
        type: 'recordTypeVisibility',
        apiName: rt.name,
        parentId: objId,
        attributes: { visible: rt.source.visible },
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
