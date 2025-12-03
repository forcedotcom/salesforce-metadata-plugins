/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Type definitions for Salesforce Object metadata
 */

export interface SalesforceField {
  fullName: string;
  label?: string;
  type: string;
  referenceTo?: string;
  relationshipName?: string;
  relationshipLabel?: string;
  required?: boolean;
  description?: string;
  length?: number;
  precision?: number;
  scale?: number;
  externalId?: boolean;
  unique?: boolean;
}

export interface SalesforceRelationship {
  fromObject: string;
  toObject: string;
  fieldName: string;
  type: 'MasterDetail' | 'Lookup';
  relationshipName?: string;
}

export interface SalesforceObject {
  name: string;
  label?: string;
  pluralLabel?: string;
  filePath: string;
  fields: SalesforceField[];
  relationships: SalesforceRelationship[];
}
