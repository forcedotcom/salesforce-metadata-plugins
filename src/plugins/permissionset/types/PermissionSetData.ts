/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Type definitions for the Permission Set (.permissionset-meta.xml) visualization.
 *
 * `PermissionSetData` is the top-level structure produced by `PermissionSetParser`.
 * The UI adapts it into the panel's `PermissionSetView` contract (see
 * `ui/components/PermissionSetPanel/toPermissionSetView.ts`). It groups the grants declared in a
 * Permission Set into the functional categories shown in the Salesforce Setup UI
 * (object CRUD, field-level security, Apex class/page access, tabs, apps, record
 * types, system/user permissions, custom permissions, and flow access).
 *
 * The type is JSON-serializable — it crosses the host → webview message boundary.
 */

/** The six CRUD + "view/modify all" flags Salesforce tracks per object. */
export interface ObjectPermission {
  /** Object API name, e.g. "Account" or "Broker__c" */
  object: string;
  allowRead: boolean;
  allowCreate: boolean;
  allowEdit: boolean;
  allowDelete: boolean;
  viewAllRecords: boolean;
  /** `<viewAllFields>` — read access to every field, bypassing field-level security */
  viewAllFields: boolean;
  modifyAllRecords: boolean;
}

/**
 * Field-level security for a single field.
 *
 * `field` is the fully-qualified `Object.Field` string as it appears in the XML.
 * The UI splits it on-demand in `toPermissionSetView`; we don't pre-split into
 * separate fields because that stored representation is never referenced.
 */
export interface FieldPermission {
  /** Fully-qualified field, e.g. "Account.Industry" */
  field: string;
  readable: boolean;
  editable: boolean;
}

/** A simple "name + enabled" grant (Apex classes, pages, custom permissions, flows). */
export interface NamedAccess {
  name: string;
  enabled: boolean;
}

/** A system/user permission grant (e.g. ManageUsers, ViewSetup). */
export interface UserPermission {
  name: string;
  enabled: boolean;
}

/** Tab visibility setting. */
export interface TabSetting {
  tab: string;
  /** e.g. "DefaultOn", "DefaultOff", "Available", "Hidden" */
  visibility: string;
}

/** Application (app) visibility. */
export interface ApplicationVisibility {
  application: string;
  visible: boolean;
  default: boolean;
}

/** Record type visibility. */
export interface RecordTypeVisibility {
  recordType: string;
  visible: boolean;
  default: boolean;
}

/**
 * Top-level data structure for the Permission Set visualization.
 * Produced by `PermissionSetParser.parse()`.
 */
export interface PermissionSetData {
  /** API name derived from the file name (e.g. "Sales_Manager") */
  apiName: string;
  /**
   * Absolute source path of the `.permissionset-meta.xml` this data was parsed
   * from. Threaded from the parser (mirrors `AgentScriptData.filePath`) and
   * stamped onto every emitted SelectionGraph node's `filePath` — editing any
   * grant (object/field/tab/record-type/named-access) edits THIS file, not the
   * referenced object/field's own metadata file, so `sfdxPath()` is deliberately
   * NOT used for permission-set nodes.
   */
  filePath: string;
  /** `<label>` from the XML, falling back to the API name */
  label: string;
  /** `<description>` when present */
  description?: string;
  /** Associated license, e.g. "Salesforce" */
  license?: string;
  /** Whether the permission set requires session activation */
  hasActivationRequired: boolean;

  objectPermissions: ObjectPermission[];
  fieldPermissions: FieldPermission[];
  userPermissions: UserPermission[];
  apexClassAccesses: NamedAccess[];
  apexPageAccesses: NamedAccess[];
  customPermissions: NamedAccess[];
  flowAccesses: NamedAccess[];
  tabSettings: TabSetting[];
  applicationVisibilities: ApplicationVisibility[];
  recordTypeVisibilities: RecordTypeVisibility[];
  /** Record-level access to Custom Metadata Types. */
  customMetadataTypeAccesses: NamedAccess[];
  /** Record-level access to Custom Settings. */
  customSettingAccesses: NamedAccess[];
  /** Files Connect / external data source access. */
  externalDataSourceAccesses: NamedAccess[];
  /** External Credential principal access (Named Credentials v2). */
  externalCredentialPrincipalAccesses: NamedAccess[];
  /** Agent access (Agentforce). API v63+ — element `<agentAccesses>` with child `<agent>` (older sources may use `<agentName>`). */
  agentAccesses: NamedAccess[];
  /** Service presence status access (Omni-Channel). Element `<servicePresenceStatusAccesses>` with child `<servicePresenceStatus>`. */
  servicePresenceStatusAccesses: NamedAccess[];
  /** Generative computing summary definition access. Element `<genComputingSummaryDefAccess>` with child `<name>` (older sources may use `<configName>`). */
  genComputingSummaryDefAccesses: NamedAccess[];
  /** Email routing address access. Element `<emailRoutingAddressAccesses>` with child `<emailRoutingAddressName>` (older sources may use `<name>`). */
  emailRoutingAddressAccesses: NamedAccess[];

  /** Metadata about the parse and headline counts for the overview panel. */
  metadata: {
    parsedAt: string;
    objectCount: number;
    fieldCount: number;
    userPermissionCount: number;
    apexClassCount: number;
    apexPageCount: number;
    customPermissionCount: number;
    flowCount: number;
    tabCount: number;
    appCount: number;
    recordTypeCount: number;
    customMetadataTypeCount: number;
    customSettingCount: number;
    externalDataSourceCount: number;
    externalCredentialPrincipalCount: number;
    agentCount: number;
    servicePresenceStatusCount: number;
    genComputingSummaryDefCount: number;
    emailRoutingAddressCount: number;
  };
}
