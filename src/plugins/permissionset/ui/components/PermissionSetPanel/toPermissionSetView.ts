/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Adapt the plugin's parsed `PermissionSetData` (produced by `PermissionSetParser`
 * via the platform `SalesforceXMLParser`) into the `PermissionSetView` contract the
 * canonical `PermissionSetPanel` renders.
 *
 * This is the host→panel seam. The panel ships with its own `parsePermissionSetXML`
 * that uses the browser `DOMParser`, but this repo parses host-side through
 * `IPlatformContext.fileSystem` + `SalesforceXMLParser` (no Node `fs`, no DOMParser)
 * to satisfy the architecture contract. The skill explicitly supports this path:
 * "parse host-side and pass the `PermissionSetView` as JSON — the contract is plain
 * serializable data." This function is that mapping and nothing more; it adds no
 * fields the panel doesn't already derive.
 */

import type { PermissionSetData } from '../../../types/PermissionSetData.js';
import type {
  PermissionSetNamedToggle,
  PermissionSetSectionKey,
  PermissionSetView,
} from './permissionset-types.js';

/** Section keys the view exposes, in the file-authored order the panel records. */
function deriveSectionOrder(data: PermissionSetData): PermissionSetSectionKey[] {
  const order: PermissionSetSectionKey[] = [];
  const push = (key: PermissionSetSectionKey, present: boolean): void => {
    if (present) {
      order.push(key);
    }
  };
  // The plugin parser does not retain the raw authoring order, so present the
  // sections in the view's own canonical grouping. The panel does not render from
  // sectionOrder anyway (it uses its fixed SECTION_DISPLAY_ORDER) — this remains an
  // honest, non-load-bearing record of which sections carry content.
  push('objectPermissions', data.objectPermissions.length > 0);
  push('fieldPermissions', data.fieldPermissions.length > 0);
  push('apexClassAccesses', data.apexClassAccesses.length > 0);
  push('pageAccesses', data.apexPageAccesses.length > 0);
  push('tabSettings', data.tabSettings.length > 0);
  push('recordTypeVisibilities', data.recordTypeVisibilities.length > 0);
  push('userPermissions', data.userPermissions.length > 0);
  push('customPermissions', data.customPermissions.length > 0);
  push('applicationVisibilities', data.applicationVisibilities.length > 0);
  return order;
}

export function toPermissionSetView(data: PermissionSetData): PermissionSetView {
  const named = (items: { name: string; enabled: boolean }[]): PermissionSetNamedToggle[] =>
    items.map((i) => ({ name: i.name, enabled: i.enabled }));

  return {
    label: data.label,
    apiName: data.apiName,
    description: data.description,
    license: data.license,
    hasActivationRequired: data.hasActivationRequired,
    objectPermissions: data.objectPermissions.map((op) => ({
      object: op.object,
      create: op.allowCreate,
      read: op.allowRead,
      edit: op.allowEdit,
      del: op.allowDelete,
      viewAll: op.viewAllRecords,
      viewAllFields: op.viewAllFields,
      modifyAll: op.modifyAllRecords,
    })),
    fieldPermissions: data.fieldPermissions.map((fp) => ({
      field: fp.field,
      readable: fp.readable,
      editable: fp.editable,
    })),
    apexClassAccesses: named(data.apexClassAccesses),
    pageAccesses: named(data.apexPageAccesses),
    tabSettings: data.tabSettings.map((t) => ({ tab: t.tab, visibility: t.visibility })),
    recordTypeVisibilities: data.recordTypeVisibilities.map((rt) => ({
      name: rt.recordType,
      enabled: rt.visible,
    })),
    userPermissions: named(data.userPermissions),
    customPermissions: named(data.customPermissions),
    applicationVisibilities: data.applicationVisibilities.map((av) => ({
      name: av.application,
      enabled: av.visible,
    })),
    sectionOrder: deriveSectionOrder(data),
  };
}
