/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Type definitions for Salesforce PermissionSet metadata
 *
 * @author PermissionSet Team
 */

export interface FlowAccess {
  enabled: boolean;
  flow: string;
}

export interface ObjectPermission {
  object: string;
  allowCreate: boolean;
  allowDelete: boolean;
  allowEdit: boolean;
  allowRead: boolean;
  modifyAllRecords: boolean;
  viewAllRecords: boolean;
}

export interface FieldPermission {
  field: string;
  editable: boolean;
  readable: boolean;
  objectName?: string; // Extracted from field name (e.g., "Candidate__c" from "Candidate__c.First_Name__c")
  fieldName?: string; // Extracted field name (e.g., "First_Name__c")
}

export interface UserPermission {
  name: string;
  enabled: boolean;
}

export interface PermissionSetMetadata {
  name: string;
  label: string;
  description?: string;
  license?: string;
  filePath: string;
  flowAccesses: FlowAccess[];
  objectPermissions: ObjectPermission[];
  fieldPermissions: FieldPermission[];
  userPermissions: UserPermission[];
  hasFlowPermissions: boolean;
  hasObjectPermissions: boolean;
  hasFieldPermissions: boolean;
  hasUserPermissions: boolean;
}
