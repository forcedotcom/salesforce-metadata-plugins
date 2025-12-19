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
  // Index signature allows version-specific field properties (e.g., enableLookupFilters, enableFieldHistory)
  // These are parsed dynamically based on API version
  [key: string]: any;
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
  // Index signature allows version-specific object-level fields (e.g., enableBulkApi, enableFeeds, enableHistory)
  // These are parsed dynamically based on API version
  [key: string]: any;
}

/**
 * Workspace context for Object visualization
 *
 * Contains all objects in the workspace needed for ERD visualization.
 * This context is automatically attached when parsing objects.
 */
export interface ObjectWorkspaceContext {
  /** All objects parsed from the workspace */
  allObjects: SalesforceObject[];

  /** The object that should be highlighted in the visualization */
  highlightedObject: string;
}

/**
 * Salesforce Object with workspace context
 *
 * This type represents an object parsed with workspace-wide context,
 * including all other objects needed for ERD visualization.
 *
 * The parser automatically includes this context when parsing objects.
 *
 * @example
 * ```typescript
 * const result = await parser.parse(filePath);
 * // result.allObjects contains all objects
 * // result.highlightedObject is the current object name
 * ```
 */
export interface SalesforceObjectWithWorkspaceContext
  extends SalesforceObject, ObjectWorkspaceContext {}

/**
 * Type guard to check if an object has workspace context
 *
 * @param obj - Object to check
 * @returns True if object has workspace context properties
 *
 * @example
 * ```typescript
 * if (hasWorkspaceContext(data)) {
 *   // TypeScript knows data.allObjects exists here
 *   console.log(data.allObjects.length);
 * }
 * ```
 */
export function hasWorkspaceContext(
  obj: SalesforceObject
): obj is SalesforceObjectWithWorkspaceContext {
  return 'allObjects' in obj && 'highlightedObject' in obj;
}
