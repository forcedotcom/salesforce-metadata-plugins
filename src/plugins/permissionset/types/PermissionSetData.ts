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

/** Field-level security for a single field. */
export interface FieldPermission {
  /** Fully-qualified field, e.g. "Account.Industry" */
  field: string;
  /** The owning object, split out for grouping ("Account") */
  object: string;
  /** The field name without the object prefix ("Industry") */
  fieldName: string;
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
  /** `<label>` from the XML, falling back to the API name */
  label: string;
  /** `<description>` when present */
  description?: string;
  /** Associated license, e.g. "Salesforce" */
  license?: string;
  /** Whether the permission set requires session activation */
  hasActivationRequired: boolean;
  /** True when this is a Permission Set Group component (`<PermissionSetGroup>`) */
  isGroup: boolean;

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
  };
}
