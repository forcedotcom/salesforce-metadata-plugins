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
 *
 * Lives OUTSIDE `ui/` because the SelectionGraph projection (imported by the
 * host-side parser) calls it as a VALUE, and Vite wipes `dist/.../ui/` at build.
 * The UI re-exports it from `ui/.../toPermissionSetView.ts`. Types are imported
 * type-only (erased at compile), so there is no runtime dependency on `ui/`.
 */

import type { PermissionSetData } from '../types/PermissionSetData.js';
import type {
  PermissionSetNamedToggle,
  PermissionSetView,
} from '../ui/components/PermissionSetPanel/permissionset-types.js';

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
    customMetadataTypeAccesses: named(data.customMetadataTypeAccesses),
    customSettingAccesses: named(data.customSettingAccesses),
    externalDataSourceAccesses: named(data.externalDataSourceAccesses),
    externalCredentialPrincipalAccesses: named(data.externalCredentialPrincipalAccesses),
    flowAccesses: named(data.flowAccesses),
    agentAccesses: named(data.agentAccesses),
    servicePresenceStatusAccesses: named(data.servicePresenceStatusAccesses),
    genComputingSummaryDefAccesses: named(data.genComputingSummaryDefAccesses),
    emailRoutingAddressAccesses: named(data.emailRoutingAddressAccesses),
  };
}
