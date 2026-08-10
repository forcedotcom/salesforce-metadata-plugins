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
 * Hierarchy (parentId chains):
 *
 *   permissionset (root)
 *   ├─ objectPermission              (one per Object Settings row — real OR synthetic)
 *   │  ├─ fieldPermission            (unqualified field name)
 *   │  ├─ tabSetting                 (raw <tab> value)
 *   │  └─ recordTypeVisibility       (unqualified record-type name)
 *   └─ <14 namedAccess-family sections> (flat children of root; type === section key)
 *
 * SYNTHETIC objects matter: an object referenced only by a field / tab /
 * record-type (no explicit ObjectPermission) still gets a synthetic
 * objectPermission row in the UI, so its nested children must parent onto that
 * synthetic row or their parentIds dangle. We reuse the panel's own
 * `deriveObjectRows` (the exact real+synthetic derivation the DOM renders) so
 * the node set matches the DOM 1:1 with no separate re-derivation to drift.
 *
 * filePath: EVERY node carries `data.filePath` (the `.permissionset-meta.xml`).
 * We deliberately do NOT use `sfdxPath()` — editing any grant edits the
 * permission-set file, not the referenced object/field's own metadata file.
 */

import { structuralId, type SelectableNode } from '@salesforce/metadata-core-sdk';
import type { PermissionSetData } from './types/PermissionSetData.js';
// Projection value-closure lives under ./selection/ (NOT ./ui/): Vite wipes
// dist/plugins/permissionset/ui/ at build, and the parser statically imports
// this module, so these VALUE imports must resolve from a surviving location.
// The ui/ panel re-exports these same functions so there is one source of truth.
import { toPermissionSetView } from './selection/toPermissionSetView.js';
import { deriveObjectRows } from './selection/objectRows.js';
import { SECTION_DISPLAY_ORDER } from './selection/sections.js';
// Types only (erased at compile — no runtime dependency on ui/).
import type {
  PermissionSetSectionKey,
  PermissionSetView,
} from './ui/components/PermissionSetPanel/permissionset-types.js';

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
 * The named-access-family section keys — every renderable section EXCEPT the
 * folded object section and the two that aren't `PermissionSetNamedToggle[]` on
 * the view (`fieldPermissions`, `tabSettings`, which the panel never renders as
 * their own flat `<li>` lists — they fold into Object Settings). Indexing the
 * view by one of these always yields a `PermissionSetNamedToggle[]`.
 */
export type NamedAccessSectionKey = Exclude<
  PermissionSetSectionKey,
  'objectPermissions' | 'fieldPermissions' | 'tabSettings'
>;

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

/**
 * The 14 flat named-access-family sections the panel renders as `<li>` lists,
 * in the panel's canonical display order (SECTION_DISPLAY_ORDER minus the
 * folded object section). Each is a `PermissionSetNamedToggle[]` on the view.
 */
const NAMED_ACCESS_SECTION_KEYS = SECTION_DISPLAY_ORDER.filter(
  (k): k is NamedAccessSectionKey => k !== 'objectPermissions'
);

/**
 * Emit the full Permission Set SelectionGraph. Used by
 * `PermissionSetParser.getSelectableNodes()` (host) and matched exactly by the
 * `data-mv-id` the panel components render (both via the helpers above).
 */
export function permissionsetSelectableNodes(data: PermissionSetData): SelectableNode[] {
  const psApiName = data.apiName;
  const filePath = data.filePath;
  const view: PermissionSetView = toPermissionSetView(data);
  const nodes: SelectableNode[] = [];

  // Root — always present (a PS always has an api name). This is the only node
  // for an otherwise-empty permission set.
  nodes.push({
    id: permissionSetNodeId(psApiName),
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
  // field / tab / record-type children. Reuses the panel's exact derivation so
  // parentIds never dangle. Child order mirrors the DOM (fields → tab → RTs).
  const { objectRows } = deriveObjectRows(view);
  for (const row of objectRows) {
    const objId = objectPermissionNodeId(psApiName, row.object);
    nodes.push({
      id: objId,
      type: 'objectPermission',
      apiName: row.object,
      parentId: permissionSetNodeId(psApiName),
      attributes: {
        create: row.create,
        read: row.read,
        edit: row.edit,
        del: row.del,
        viewAll: row.viewAll,
        viewAllFields: row.viewAllFields,
        modifyAll: row.modifyAll,
        synthetic: !!row.synthetic,
      },
      filePath,
    });

    for (const f of row.fields) {
      nodes.push({
        id: fieldPermissionNodeId(psApiName, row.object, f.field),
        type: 'fieldPermission',
        apiName: f.field,
        parentId: objId,
        attributes: { readable: f.perm.readable, editable: f.perm.editable },
        filePath,
      });
    }

    if (row.tabVisibility && row.tabName) {
      nodes.push({
        id: tabSettingNodeId(psApiName, row.object, row.tabName),
        type: 'tabSetting',
        apiName: row.tabName,
        parentId: objId,
        attributes: { visibility: row.tabVisibility },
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
  for (const key of NAMED_ACCESS_SECTION_KEYS) {
    for (const item of view[key]) {
      if (!item.enabled) {
        continue;
      }
      nodes.push({
        id: namedAccessNodeId(psApiName, key, item.name),
        type: key,
        apiName: item.name,
        parentId: permissionSetNodeId(psApiName),
        attributes: { section: key, enabled: true },
        filePath,
      });
    }
  }

  return nodes;
}
