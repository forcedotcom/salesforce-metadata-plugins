/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Schema Parser
 *
 * Parses Salesforce SFDX decomposed source format (.object-meta.xml and .field-meta.xml)
 * into a SchemaERDData structure for interactive ERD visualization.
 *
 * Unlike the ObjectParser which parses a single object at a time, the SchemaParser
 * discovers and parses ALL objects in the project to build a complete ERD graph
 * with resolved cross-object relationships.
 *
 * Supports:
 * - Decomposed source format (separate .field-meta.xml files in fields/ subdirectory)
 * - Inline fields in .object-meta.xml (flat format)
 * - Standard objects (Account, Asset, etc.) and custom objects (*__c)
 * - Lookup and MasterDetail relationship resolution
 * - "New" metadata detection (custom objects/fields not yet deployed)
 * - Platform limit validation (max 2 Master-Detail per object)
 *
 * @author Schema Team
 */

import {
  IMetadataParser,
  SalesforceXMLParser,
  ValidationResult,
  IPlatformContext,
  ILogger,
  VersionInfo,
} from '@salesforce/metadata-core-sdk';
import { SchemaERDData, ObjectNode, SchemaField, RelationshipEdge } from './types/SchemaERDData.js';

/** Standard Salesforce objects that are never "new" */
const _STANDARD_OBJECTS = new Set([
  'Account',
  'Contact',
  'Lead',
  'Opportunity',
  'Case',
  'Asset',
  'Campaign',
  'Contract',
  'Order',
  'Product2',
  'Pricebook2',
  'Task',
  'Event',
  'User',
  'ContentDocument',
  'ContentVersion',
]);

/** Standard fields that exist on every object */
const STANDARD_FIELD_NAMES = new Set([
  'Id',
  'Name',
  'CreatedDate',
  'CreatedById',
  'LastModifiedDate',
  'LastModifiedById',
  'SystemModstamp',
  'IsDeleted',
  'OwnerId',
  'RecordTypeId',
  'CurrencyIsoCode',
]);

/** Internal structure for discovered object directories */
interface DiscoveredObject {
  objectName: string;
  objectMetaPath: string;
  fieldMetaPaths: string[];
}

export class SchemaParser implements IMetadataParser<SchemaERDData> {
  private platformContext?: IPlatformContext;

  readonly xmlParser = new SalesforceXMLParser();

  /**
   * Set platform context (called by visualizer during initialize)
   */
  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
  }

  /**
   * Parse all objects in the project starting from the given file path.
   * Discovers all sibling objects, parses their fields, resolves relationships,
   * and returns a complete SchemaERDData structure.
   */
  async parse(filePath: string, _versionInfo: VersionInfo): Promise<SchemaERDData> {
    if (!this.platformContext) {
      throw new Error('SchemaParser not initialized with platform context');
    }

    const logger = this.platformContext.logger.createChild('SchemaParser');
    logger.info(`Parsing schema from trigger file: ${filePath}`);

    // Save trigger file path before any loops (webpack minification can shadow the parameter)
    const triggerFilePath = filePath;

    // Find the objects root directory
    const objectsRoot = this.findObjectsRoot(triggerFilePath);
    if (!objectsRoot) {
      throw new Error(`Cannot determine objects root from path: ${triggerFilePath}`);
    }
    logger.info(`Objects root: ${objectsRoot}`);

    // Discover all objects in the project
    const discovered = await this.discoverObjects(objectsRoot, logger);
    logger.info(`Discovered ${discovered.length} objects`);

    // Parse each object
    const allObjects: ObjectNode[] = [];
    const allRelationships: RelationshipEdge[] = [];

    for (const disc of discovered) {
      try {
        const { objectNode, rels } = await this.parseObject(disc, logger);
        allObjects.push(objectNode);
        allRelationships.push(...rels);
      } catch (error) {
        logger.error(`Failed to parse ${disc.objectName}:`, error);
      }
    }

    // Determine the trigger object (the one the user clicked on)
    const triggerObjectName = this.getTriggerObjectName(triggerFilePath);
    logger.info(`Trigger object: ${triggerObjectName}`);

    // Filter to only the trigger object and its related objects (BFS over relationships)
    const relatedNames = this.findRelatedObjects(
      triggerObjectName,
      allObjects,
      allRelationships,
      logger
    );
    const objects = allObjects.filter((o) => relatedNames.has(o.apiName));
    const objectNames = new Set(objects.map((o) => o.apiName));
    const validRelationships = allRelationships.filter(
      (r) => objectNames.has(r.sourceObject) && objectNames.has(r.targetObject)
    );

    logger.info(
      `Filtered to ${objects.length} related objects (from ${allObjects.length} total), ${validRelationships.length} relationships`
    );

    return {
      objects,
      relationships: validRelationships,
      metadata: {
        objectCount: objects.length,
        relationshipCount: validRelationships.length,
        objectsRoot,
        parsedAt: new Date().toISOString(),
      },
    };
  }

  /**
   * Validate parsed SchemaERDData against Salesforce platform limits.
   */
  validate?(data: SchemaERDData): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    for (const obj of data.objects) {
      const mdCount = data.relationships.filter(
        (r) => r.sourceObject === obj.apiName && r.type === 'MasterDetail'
      ).length;

      if (mdCount > 2) {
        errors.push(`${obj.apiName}: Exceeds max 2 Master-Detail relationships (has ${mdCount})`);
      }

      if (obj.fields.length === 0 && obj.type === 'custom') {
        warnings.push(`${obj.apiName}: Custom object has no custom fields`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    } as ValidationResult;
  }

  /**
   * Get all file paths that this visualization depends on.
   * Used by the framework to trigger re-renders when any of these files change.
   */
  async getVizDependentFilePaths(filePath: string): Promise<string[]> {
    if (!this.platformContext) {
      return [filePath];
    }

    const objectsRoot = this.findObjectsRoot(filePath);
    if (!objectsRoot) {
      return [filePath];
    }

    const pfs = this.platformContext.fileSystem;
    const paths: string[] = [];

    try {
      const dirResult = await pfs.readDirectory(objectsRoot);
      if (!dirResult.success || !dirResult.data) {
        return [filePath];
      }

      for (const entry of dirResult.data) {
        if (entry.isFile) {
          continue;
        }
        const objDir = pfs.join(objectsRoot, entry.name);

        const objectMetaFile = pfs.join(objDir, `${entry.name}.object-meta.xml`);
        if (await pfs.exists(objectMetaFile)) {
          paths.push(objectMetaFile);
        }

        const fieldsDir = pfs.join(objDir, 'fields');
        if (await pfs.exists(fieldsDir)) {
          const fieldDirResult = await pfs.readDirectory(fieldsDir);
          if (fieldDirResult.success && fieldDirResult.data) {
            for (const fe of fieldDirResult.data) {
              if (fe.isFile && fe.name.endsWith('.field-meta.xml')) {
                paths.push(pfs.join(fieldsDir, fe.name));
              }
            }
          }
        }
      }
    } catch {
      return [filePath];
    }

    return paths;
  }

  // ─── Private Helpers ───────────────────────────────────────────────

  /**
   * Walk up from the given file path to find the "objects" directory.
   */
  private findObjectsRoot(filePath: string): string | null {
    const sep = this.platformContext?.fileSystem.separator ?? '/';
    let dir = filePath;
    if (dir.includes('.')) {
      const lastSep = dir.lastIndexOf(sep);
      if (lastSep >= 0) {
        dir = dir.substring(0, lastSep);
      }
    }

    for (let i = 0; i < 6; i++) {
      const lastSep = dir.lastIndexOf(sep);
      const base = lastSep >= 0 ? dir.substring(lastSep + 1) : dir;
      if (base === 'objects') {
        return dir;
      }
      dir = lastSep >= 0 ? dir.substring(0, lastSep) : dir;
    }
    return null;
  }

  /**
   * Extract the object API name from the clicked file path.
   * e.g. ".../objects/Video__c/Video__c.object-meta.xml" → "Video__c"
   * e.g. ".../objects/Video__c/fields/Status__c.field-meta.xml" → "Video__c"
   */
  private getTriggerObjectName(filePath: string): string {
    const sep = this.platformContext?.fileSystem.separator ?? '/';
    const parts = filePath.split(sep);
    const objectsIdx = parts.lastIndexOf('objects');
    if (objectsIdx >= 0 && objectsIdx + 1 < parts.length) {
      return parts[objectsIdx + 1];
    }
    const lastSep = filePath.lastIndexOf(sep);
    const dir = lastSep >= 0 ? filePath.substring(0, lastSep) : filePath;
    const dirLastSep = dir.lastIndexOf(sep);
    return dirLastSep >= 0 ? dir.substring(dirLastSep + 1) : dir;
  }

  /**
   * Find objects directly related to the trigger object (1-hop only).
   * Includes objects the trigger points to (via Lookup/MasterDetail)
   * and objects that point to the trigger. Does NOT walk transitively.
   */
  private findRelatedObjects(
    triggerName: string,
    allObjects: ObjectNode[],
    allRelationships: RelationshipEdge[],
    logger: ILogger
  ): Set<string> {
    const related = new Set<string>();
    related.add(triggerName);

    for (const rel of allRelationships) {
      // Trigger object has a field pointing to another object
      if (rel.sourceObject === triggerName) {
        related.add(rel.targetObject);
      }
      // Another object has a field pointing to the trigger object
      if (rel.targetObject === triggerName) {
        related.add(rel.sourceObject);
      }
    }

    logger.info(`Related objects for ${triggerName} (1-hop): ${Array.from(related).join(', ')}`);
    return related;
  }

  /**
   * Discover all object directories under the objects root.
   * Uses the platform fileSystem API.
   */
  private async discoverObjects(objectsRoot: string, logger: ILogger): Promise<DiscoveredObject[]> {
    if (!this.platformContext) {
      throw new Error('SchemaParser not initialized with platform context');
    }

    const discovered: DiscoveredObject[] = [];

    // Find all .object-meta.xml files
    const objectFilesResult =
      await this.platformContext.fileSystem.findFiles('**/*.object-meta.xml');
    if (!objectFilesResult.success || !objectFilesResult.data) {
      logger.error('Error finding object files:', objectFilesResult.error);
      return [];
    }

    // Filter to only files under our objectsRoot
    const objectFiles = objectFilesResult.data.filter((fp) => fp.startsWith(objectsRoot));

    // Find all .field-meta.xml files
    const fieldFilesResult = await this.platformContext.fileSystem.findFiles('**/*.field-meta.xml');
    const allFieldFiles =
      fieldFilesResult.success && fieldFilesResult.data
        ? fieldFilesResult.data.filter((fp) => fp.startsWith(objectsRoot))
        : [];

    const pfs = this.platformContext.fileSystem;

    for (const objectMetaPath of objectFiles) {
      const objectDir = pfs.dirname(objectMetaPath);
      const objectName = pfs.basename(objectDir);

      const fieldsDir = pfs.join(objectDir, 'fields');
      const fieldMetaPaths = allFieldFiles.filter((fp) => fp.startsWith(fieldsDir + pfs.separator));

      discovered.push({ objectName, objectMetaPath, fieldMetaPaths });
    }

    return discovered;
  }

  /**
   * Parse a single object and its fields into an ObjectNode + RelationshipEdge[].
   */
  private async parseObject(
    disc: DiscoveredObject,
    logger: ILogger
  ): Promise<{ objectNode: ObjectNode; rels: RelationshipEdge[] }> {
    if (!this.platformContext) {
      throw new Error('SchemaParser not initialized with platform context');
    }

    const { objectName, objectMetaPath, fieldMetaPaths } = disc;
    const isCustom = objectName.endsWith('__c');
    const isStandard = !isCustom;

    logger.info(`Parsing: ${objectName} (${isCustom ? 'custom' : 'standard'})`);

    // Read and parse the .object-meta.xml
    const readResult = await this.platformContext.fileSystem.readFile(objectMetaPath);
    if (!readResult.success || !readResult.data) {
      throw new Error(`Failed to read ${objectMetaPath}: ${readResult.error?.message}`);
    }

    const parsed = this.xmlParser.parse(readResult.data);
    const customObject = parsed.CustomObject || {};

    // Determine name field type
    let nameFieldType: 'Text' | 'AutoNumber' = 'Text';
    if (customObject.nameField?.type === 'AutoNumber') {
      nameFieldType = 'AutoNumber';
    }

    const fields: SchemaField[] = [];
    const rels: RelationshipEdge[] = [];
    // Standard fields (Id, OwnerId, CreatedDate, etc.) are never in SFDX XML files
    // but always exist on every object. Base count = 10:
    // Id, CreatedDate, CreatedById, LastModifiedDate, LastModifiedById,
    // SystemModstamp, IsDeleted, OwnerId, RecordTypeId, CurrencyIsoCode
    // (Name is rendered separately in the UI, so not counted here)
    let standardFieldCount = 10;

    // Parse inline fields from the .object-meta.xml (flat format)
    let inlineFields = customObject.fields;
    if (inlineFields) {
      if (!Array.isArray(inlineFields)) {
        inlineFields = [inlineFields];
      }
      for (const f of inlineFields) {
        const result = this.parseFieldXml(f, objectName, isStandard);
        if (result.isStandardField) {
          standardFieldCount++;
        } else {
          fields.push(result.field);
        }
        if (result.rel) {
          rels.push(result.rel);
        }
      }
    }

    // Parse decomposed .field-meta.xml files
    for (const fieldPath of fieldMetaPaths) {
      try {
        const fieldReadResult = await this.platformContext.fileSystem.readFile(fieldPath);
        if (!fieldReadResult.success || !fieldReadResult.data) {
          logger.warn(`Failed to read field file: ${fieldPath}`);
          continue;
        }

        const fieldParsed = this.xmlParser.parse(fieldReadResult.data);
        const fieldXml = fieldParsed.CustomField;
        if (!fieldXml) {
          logger.warn(`No CustomField root in ${fieldPath}`);
          continue;
        }

        if (!fieldXml.fullName) {
          fieldXml.fullName = this.platformContext.fileSystem
            .basename(fieldPath)
            .replace('.field-meta.xml', '');
        }

        const result = this.parseFieldXml(fieldXml, objectName, isStandard);
        if (result.isStandardField) {
          standardFieldCount++;
        } else {
          fields.push(result.field);
        }
        if (result.rel) {
          rels.push(result.rel);
        }
      } catch (error) {
        logger.error(`Error parsing field ${fieldPath}:`, error);
      }
    }

    const objectNode: ObjectNode = {
      apiName: objectName,
      label: customObject.label || objectName,
      type: isCustom ? 'custom' : 'standard',
      isNew: isCustom,
      nameFieldType,
      fields,
      standardFieldCount,
    };

    return { objectNode, rels };
  }

  /**
   * Parse a single field XML element into a SchemaField and optional RelationshipEdge.
   */
  private parseFieldXml(
    fieldXml: any,
    objectName: string,
    isStandardObject: boolean
  ): {
    field: SchemaField;
    rel: RelationshipEdge | null;
    isStandardField: boolean;
  } {
    const apiName: string = fieldXml.fullName || '';
    const rawType: string = fieldXml.type || 'Text';
    const isRelationship = rawType === 'Lookup' || rawType === 'MasterDetail';
    const referenceTo: string | undefined = fieldXml.referenceTo;

    // Determine if this is a standard field
    const isStandardField =
      STANDARD_FIELD_NAMES.has(apiName) || (isStandardObject && !apiName.endsWith('__c'));

    // Build display type string
    let dataType = rawType;
    if (rawType === 'Text' && fieldXml.length) {
      dataType = `Text(${fieldXml.length})`;
    } else if (rawType === 'Html' && fieldXml.length) {
      dataType = `Html(${fieldXml.length})`;
    } else if (rawType === 'Number') {
      const p = fieldXml.precision || '';
      const s = fieldXml.scale || '';
      if (p || s) {
        dataType = `Number(${p},${s})`;
      }
    }

    const field: SchemaField = {
      apiName,
      label: fieldXml.label || apiName,
      dataType,
      isRelationship,
      referenceTo: isRelationship ? referenceTo : undefined,
      relationshipType: isRelationship ? (rawType as 'Lookup' | 'MasterDetail') : undefined,
      isNew: !isStandardField,
      description: fieldXml.description,
      helpText: fieldXml.inlineHelpText,
      required:
        fieldXml.required === 'true' || fieldXml.required === true || rawType === 'MasterDetail',
      length: fieldXml.length ? parseInt(fieldXml.length, 10) : undefined,
    };

    let rel: RelationshipEdge | null = null;
    if (isRelationship && referenceTo) {
      rel = {
        sourceObject: objectName,
        targetObject: referenceTo,
        fieldApiName: apiName,
        type: rawType as 'Lookup' | 'MasterDetail',
      };
    }

    return { field, rel, isStandardField };
  }
}
