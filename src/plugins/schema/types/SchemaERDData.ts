/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Type definitions for Schema (Data Model) ERD visualization.
 *
 * SchemaERDData is the top-level data structure produced by SchemaParser
 * and consumed by SchemaRenderer to generate an interactive ERD diagram.
 */

/**
 * A single field on an object, enriched with relationship metadata.
 */
export interface SchemaField {
  /** API name of the field, e.g. "Asset__c" */
  apiName: string;
  /** Human-readable label */
  label: string;
  /** Display type string, e.g. "Lookup", "MasterDetail", "Text(255)", "Date" */
  dataType: string;
  /** Whether this field is a relationship (Lookup or MasterDetail) */
  isRelationship: boolean;
  /** For relationship fields: the target object API name */
  referenceTo?: string;
  /** For relationship fields: "Lookup" | "MasterDetail" */
  relationshipType?: 'Lookup' | 'MasterDetail';
  /** Optional description from the XML */
  description?: string;
  /** Optional help text from the XML */
  helpText?: string;
  /** Whether the field is required */
  required?: boolean;
  /** Field length for text fields */
  length?: number;
  /** Whether this field is marked as an External ID */
  isExternalId?: boolean;
  /**
   * Path of the source file this field was parsed from. For decomposed source
   * this is the field's own `.field-meta.xml`; for inline fields it is left
   * undefined (the field lives in the object's `.object-meta.xml`).
   */
  sourceFilePath?: string;
}

/**
 * A single object node in the ERD.
 */
export interface ObjectNode {
  /** API name, e.g. "Maintenance_Plan__c" or "Account" */
  apiName: string;
  /** Human-readable label */
  label: string;
  /** "standard" or "custom" */
  type: 'standard' | 'custom';
  /** Name field type: "Text" or "AutoNumber" */
  nameFieldType: 'Text' | 'AutoNumber';
  /** Custom + relationship fields parsed from XML */
  fields: SchemaField[];
  /** Whether this node corresponds to the currently active file */
  isActive?: boolean;
  /** Whether this node should be dimmed (spotlight effect) */
  isInactive?: boolean;
}

/**
 * A relationship edge in the ERD.
 */
export interface RelationshipEdge {
  /** Source object API name (the object that has the field) */
  sourceObject: string;
  /** Target object API name (the object being referenced) */
  targetObject: string;
  /** The field API name that creates this relationship */
  fieldApiName: string;
  /** "Lookup" or "MasterDetail" */
  type: 'Lookup' | 'MasterDetail';
}

/**
 * Top-level data structure for the Schema ERD visualization.
 * Produced by SchemaParser.parse(), consumed by SchemaRenderer.render().
 */
export interface SchemaERDData {
  /** All object nodes to display */
  objects: ObjectNode[];
  /** All relationship edges to display */
  relationships: RelationshipEdge[];
  /** Metadata about the parse */
  metadata: {
    /** Total object count */
    objectCount: number;
    /** Total relationship count */
    relationshipCount: number;
    /** Root directory of the objects folder */
    objectsRoot: string;
    /** Timestamp of the parse */
    parsedAt: string;
    /** API name of the object the user opened (the "trigger" file). */
    objectName?: string;
    /** `<label>` of the trigger object, when present in its `.object-meta.xml`. */
    objectLabel?: string;
    /** `<pluralLabel>` of the trigger object, when present in its `.object-meta.xml`. */
    objectPluralLabel?: string;
  };
}
