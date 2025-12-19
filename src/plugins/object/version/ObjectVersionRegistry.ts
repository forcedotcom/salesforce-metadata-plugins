/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Custom Object Field Version Registry
 *
 * Maps CustomObject metadata fields to their minimum API version.
 * Based on Salesforce Metadata API documentation:
 * https://developer.salesforce.com/docs/atlas.en-us.api_meta.meta/api_meta/customobject.htm
 *
 * @example
 * // API 58.0+ fields
 * enableBulkApi: 58.0
 *
 * // API 56.0+ fields
 * enableFeeds: 56.0
 * enableHistory: 56.0
 */
export const CUSTOM_OBJECT_FIELD_VERSIONS = {
  // API 58.0+ fields
  enableBulkApi: 58.0,
  enableStreamingApi: 58.0,

  // API 57.0+ fields
  enableReports: 57.0,
  enableSearch: 57.0,

  // API 56.0+ fields
  enableFeeds: 56.0,
  enableHistory: 56.0,
  enableLicensing: 56.0,

  // API 54.0+ fields
  enableSharing: 54.0,
  enableActivities: 54.0,

  // API 52.0+ fields
  allowInChatterGroups: 52.0,
  enableChangeDataCapture: 52.0,

  // API 50.0+ fields (base fields - always present)
  // label, pluralLabel, nameField, deploymentStatus, sharingModel
} as const;

/**
 * Custom Object Field-Level Property Version Registry
 *
 * Maps field-level properties to their minimum API version.
 * These are properties within the <fields> element.
 */
export const CUSTOM_OBJECT_FIELD_PROPERTY_VERSIONS = {
  // API 58.0+ field properties
  enableLookupFilters: 58.0,
  enableFieldHistory: 58.0,

  // API 56.0+ field properties
  enableFeedTracking: 56.0,
  enableSharing: 56.0,

  // API 54.0+ field properties
  enableFormula: 54.0,
  enableWorkflow: 54.0,
} as const;

/**
 * Field Parsers for Custom Object
 *
 * Custom parsing logic for fields that require type conversion or special handling.
 */
export const OBJECT_FIELD_PARSERS: Record<string, (value: any) => any> = {
  enableBulkApi: (v) => v === 'true' || v === true,
  enableStreamingApi: (v) => v === 'true' || v === true,
  enableFeeds: (v) => v === 'true' || v === true,
  enableHistory: (v) => v === 'true' || v === true,
  enableReports: (v) => v === 'true' || v === true,
  enableSearch: (v) => v === 'true' || v === true,
  enableSharing: (v) => v === 'true' || v === true,
  enableActivities: (v) => v === 'true' || v === true,
  enableLicensing: (v) => v === 'true' || v === true,
  allowInChatterGroups: (v) => v === 'true' || v === true,
  enableChangeDataCapture: (v) => v === 'true' || v === true,
  enableLookupFilters: (v) => v === 'true' || v === true,
  enableFieldHistory: (v) => v === 'true' || v === true,
  enableFeedTracking: (v) => v === 'true' || v === true,
  enableFormula: (v) => v === 'true' || v === true,
  enableWorkflow: (v) => v === 'true' || v === true,
};

/**
 * Helper: Get version number from API version string
 */
export function getObjectVersionNumber(apiVersion: string): number {
  return parseFloat(apiVersion);
}

/**
 * Helper: Check if object-level field is supported in API version
 */
export function isObjectFieldSupported(field: string, apiVersion: string): boolean {
  const minVersion =
    CUSTOM_OBJECT_FIELD_VERSIONS[field as keyof typeof CUSTOM_OBJECT_FIELD_VERSIONS];
  if (!minVersion) {
    return true; // Assume supported if not in registry (base fields)
  }
  return getObjectVersionNumber(apiVersion) >= minVersion;
}

/**
 * Helper: Check if field-level property is supported in API version
 */
export function isObjectFieldPropertySupported(property: string, apiVersion: string): boolean {
  const minVersion =
    CUSTOM_OBJECT_FIELD_PROPERTY_VERSIONS[
      property as keyof typeof CUSTOM_OBJECT_FIELD_PROPERTY_VERSIONS
    ];
  if (!minVersion) {
    return true; // Assume supported if not in registry
  }
  return getObjectVersionNumber(apiVersion) >= minVersion;
}
