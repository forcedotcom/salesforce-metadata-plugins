/**
 * Type definitions for Salesforce Object metadata
 * Migrated from salesforce-metadata-visualizer/src/parser/ObjectParser.ts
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

