/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * Represents a Salesforce custom object
 */

export interface SalesforceObject {
  name: string;
  label: string;
  pluralLabel?: string;
  description?: string;
  fields: SalesforceField[];
  relationships: SalesforceRelationship[];
  sharingModel?: string;
  deploymentStatus?: string;
  enableActivities?: boolean;
  enableReports?: boolean;
}

/**
 * Represents a field in a Salesforce object
 */
export interface SalesforceField {
  name: string;
  label: string;
  type: string;
  length?: number;
  precision?: number;
  scale?: number;
  required: boolean;
  unique?: boolean;
  externalId?: boolean;
  defaultValue?: string;
  description?: string;
  inlineHelpText?: string;
  referenceTo?: string;
  relationshipName?: string;
  deleteConstraint?: string;
}

/**
 * Represents a relationship between Salesforce objects
 */
export interface SalesforceRelationship {
  fieldName: string;
  relatedObject: string;
  relationshipType: 'lookup' | 'master-detail' | 'external-lookup';
  relationshipName?: string;
  deleteConstraint?: string;
  cascadeDelete?: boolean;
}
