/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Raw shapes emitted by fast-xml-parser for the elements we consume from a
 * `.permissionset-meta.xml` file. Each grant type may appear zero times, once
 * (scalar), or many times (array); callers normalize with
 * `SalesforceXMLParser.arrayify` (see `xmlHelpers.ts`).
 */

export interface RawObjectPermission {
  object?: unknown;
  allowRead?: unknown;
  allowCreate?: unknown;
  allowEdit?: unknown;
  allowDelete?: unknown;
  viewAllRecords?: unknown;
  viewAllFields?: unknown;
  modifyAllRecords?: unknown;
}

export interface RawFieldPermission {
  field?: unknown;
  readable?: unknown;
  editable?: unknown;
}

export interface RawUserPermission {
  name?: unknown;
  enabled?: unknown;
}

export interface RawApexClassAccess {
  apexClass?: unknown;
  enabled?: unknown;
}

export interface RawApexPageAccess {
  apexPage?: unknown;
  enabled?: unknown;
}

export interface RawCustomPermission {
  name?: unknown;
  enabled?: unknown;
}

export interface RawFlowAccess {
  flow?: unknown;
  enabled?: unknown;
}

export interface RawTabSetting {
  tab?: unknown;
  visibility?: unknown;
}

export interface RawApplicationVisibility {
  application?: unknown;
  visible?: unknown;
  default?: unknown;
}

export interface RawRecordTypeVisibility {
  recordType?: unknown;
  visible?: unknown;
  default?: unknown;
}

export interface RawCustomMetadataTypeAccess {
  name?: unknown;
  enabled?: unknown;
}

export interface RawCustomSettingAccess {
  name?: unknown;
  enabled?: unknown;
}

export interface RawExternalDataSourceAccess {
  externalDataSource?: unknown;
  enabled?: unknown;
}

export interface RawExternalCredentialPrincipalAccess {
  externalCredentialPrincipal?: unknown;
  enabled?: unknown;
}

export interface RawAgentAccess {
  // Metadata source uses `<agent>` (the Agent Bot API name); older sources may
  // still use `<agentName>` — accept either, parser prefers `agent`.
  agent?: unknown;
  agentName?: unknown;
  enabled?: unknown;
}

export interface RawServicePresenceStatusAccess {
  servicePresenceStatus?: unknown;
  enabled?: unknown;
}

export interface RawGenComputingSummaryDefAccess {
  // Metadata uses `<name>`; older sources may use `<configName>` — accept
  // either, parser prefers `name`.
  name?: unknown;
  configName?: unknown;
  enabled?: unknown;
}

export interface RawEmailRoutingAddressAccess {
  // Metadata uses `<emailRoutingAddressName>`; older sources may use `<name>`
  // — accept either, parser prefers `emailRoutingAddressName`.
  emailRoutingAddressName?: unknown;
  name?: unknown;
  enabled?: unknown;
}

export interface RawPermissionSet {
  label?: unknown;
  description?: unknown;
  license?: unknown;
  hasActivationRequired?: unknown;
  objectPermissions?: RawObjectPermission | RawObjectPermission[];
  fieldPermissions?: RawFieldPermission | RawFieldPermission[];
  userPermissions?: RawUserPermission | RawUserPermission[];
  classAccesses?: RawApexClassAccess | RawApexClassAccess[];
  pageAccesses?: RawApexPageAccess | RawApexPageAccess[];
  customPermissions?: RawCustomPermission | RawCustomPermission[];
  flowAccesses?: RawFlowAccess | RawFlowAccess[];
  tabSettings?: RawTabSetting | RawTabSetting[];
  applicationVisibilities?: RawApplicationVisibility | RawApplicationVisibility[];
  recordTypeVisibilities?: RawRecordTypeVisibility | RawRecordTypeVisibility[];
  customMetadataTypeAccesses?: RawCustomMetadataTypeAccess | RawCustomMetadataTypeAccess[];
  customSettingAccesses?: RawCustomSettingAccess | RawCustomSettingAccess[];
  externalDataSourceAccesses?: RawExternalDataSourceAccess | RawExternalDataSourceAccess[];
  externalCredentialPrincipalAccesses?:
    | RawExternalCredentialPrincipalAccess
    | RawExternalCredentialPrincipalAccess[];
  agentAccesses?: RawAgentAccess | RawAgentAccess[];
  servicePresenceStatusAccesses?: RawServicePresenceStatusAccess | RawServicePresenceStatusAccess[];
  genComputingSummaryDefAccess?:
    | RawGenComputingSummaryDefAccess
    | RawGenComputingSummaryDefAccess[];
  emailRoutingAddressAccesses?: RawEmailRoutingAddressAccess | RawEmailRoutingAddressAccess[];
}

export interface ParsedPermissionSetFile {
  PermissionSet?: RawPermissionSet;
}
