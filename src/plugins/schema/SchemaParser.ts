/**
 * Copyright (c) 2026, Salesforce, Inc.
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
 * - Full transitive BFS traversal of related objects
 * - Platform limit validation (max 2 Master-Detail per object)
 *
 * @author Schema Team
 */

import {
  IMetadataParser,
  MetadataFileInfo,
  SalesforceXMLParser,
  ValidationResult,
  IPlatformContext,
  ILogger,
  ITelemetry,
  VersionInfo,
  ErrorBuilder,
  ErrorCategory,
  type SelectableNode,
} from '@salesforce/metadata-core-sdk';
import { SchemaERDData, ObjectNode, SchemaField, RelationshipEdge } from './types/SchemaERDData.js';
import { isPluginError } from '../../shared/utils/isPluginError.js';
import { schemaSelectableNodes } from './ui/schemaSelectionGraph.js';

/** Internal structure for discovered object directories */
interface DiscoveredObject {
  objectName: string;
  objectMetaPath?: string;
  fieldMetaPaths: string[];
}

/** Parsed field XML structure from Salesforce metadata */
interface ParsedFieldXml {
  fullName?: string;
  type?: string;
  label?: string;
  referenceTo?: string;
  formula?: string;
  length?: string | number;
  precision?: string | number;
  scale?: string | number;
  description?: string;
  inlineHelpText?: string;
  required?: string | boolean;
  externalId?: string | boolean;
}

/** Parsed top-level CustomObject XML structure */
interface CustomObjectXml {
  label?: string;
  pluralLabel?: string;
  nameField?: { type?: string };
  fields?: ParsedFieldXml | ParsedFieldXml[];
}

/** Parsed XML wrapper for .object-meta.xml */
interface ParsedObjectFile {
  CustomObject?: CustomObjectXml;
}

/** Parsed XML wrapper for .field-meta.xml */
interface ParsedFieldFile {
  CustomField?: ParsedFieldXml;
}

export class SchemaParser implements IMetadataParser<SchemaERDData> {
  private platformContext?: IPlatformContext;
  private telemetry?: ITelemetry;

  readonly xmlParser = new SalesforceXMLParser();

  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
    this.telemetry = context.telemetry.createChild({ component: 'SchemaParser' });
  }

  /**
   * Parse all objects in the project starting from the given file path.
   * Discovers all sibling objects, parses their fields, resolves relationships,
   * and returns a complete SchemaERDData structure.
   */
  async parse(filePath: string, _versionInfo: VersionInfo): Promise<SchemaERDData> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('SchemaParser not initialized with platform context')
        .build();
    }

    const ctx = this.platformContext;
    const telemetry = this.telemetry!; // Single assertion after guard; telemetry set in setPlatformContext alongside platformContext

    return telemetry.withSpan(
      'schema.parse',
      async (span) => {
        const logger = ctx.logger.createChild('SchemaParser');
        const triggerFileName = ctx.fileSystem.basename(filePath);
        logger.info(`Parsing schema from trigger file: ${filePath}`);
        span.setAttribute('triggerFile', triggerFileName);

        try {
          const triggerFilePath = filePath;

          const objectsRoot = this.findObjectsRoot(triggerFilePath);
          if (!objectsRoot) {
            throw ErrorBuilder.create()
              .category(ErrorCategory.Dependency)
              .message(`Cannot determine objects root from path: ${triggerFileName}`)
              .context({ filePath })
              .build();
          }
          logger.info(`Objects root: ${objectsRoot}`);

          const discovered = await this.discoverObjects(objectsRoot, logger);
          logger.info(`Discovered ${discovered.length} objects`);

          telemetry.sendEvent(
            'schema.discovery_complete',
            {
              pluginId: 'schema',
            },
            {
              discoveredObjectCount: discovered.length,
              fieldOnlyObjectCount: discovered.filter((d) => !d.objectMetaPath).length,
            }
          );

          const triggerObjectName = this.getTriggerObjectName(triggerFilePath);
          logger.info(`Trigger object: ${triggerObjectName}`);
          span.setAttribute('triggerObject', triggerObjectName);

          const allObjects: ObjectNode[] = [];
          const allRelationships: RelationshipEdge[] = [];
          let parseFailures = 0;
          let triggerObjectLabel: string | undefined;
          let triggerObjectPluralLabel: string | undefined;

          for (const disc of discovered) {
            try {
              const { objectNode, rels, rawLabel, rawPluralLabel } = await this.parseObject(
                disc,
                logger
              );
              allObjects.push(objectNode);
              allRelationships.push(...rels);
              if (disc.objectName === triggerObjectName) {
                triggerObjectLabel = rawLabel;
                triggerObjectPluralLabel = rawPluralLabel;
              }
            } catch (error) {
              parseFailures++;
              logger.error(`Failed to parse ${disc.objectName}:`, error);
              telemetry.sendException('schema.object_parse_error', error, {
                pluginId: 'schema',
                objectName: disc.objectName,
                hasObjectMeta: String(!!disc.objectMetaPath),
              });
              if (disc.objectName === triggerObjectName) {
                throw error;
              }
            }
          }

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

          span.setAttribute('totalObjectsDiscovered', allObjects.length);
          span.setAttribute('objectsRendered', objects.length);
          span.setAttribute('relationshipsRendered', validRelationships.length);
          span.setAttribute('parseFailures', parseFailures);

          return {
            objects,
            relationships: validRelationships,
            metadata: {
              objectCount: objects.length,
              relationshipCount: validRelationships.length,
              objectsRoot,
              parsedAt: new Date().toISOString(),
              objectName: triggerObjectName,
              objectLabel: triggerObjectLabel,
              objectPluralLabel: triggerObjectPluralLabel,
            },
          };
        } catch (error) {
          logger.error('Schema parsing failed:', error);

          if (isPluginError(error)) {
            throw error;
          }

          const pluginError = ErrorBuilder.fromError(this.categorizeParseError(error), error, {
            filePath,
            objectName: triggerFileName,
          }).build();
          throw pluginError;
        }
      },
      { pluginId: 'schema' }
    );
  }

  /**
   * Derive the trigger object's display labels from already-parsed schema data.
   * Lets the framework skip its generic file-reading label extractor for schema files.
   */
  extractMetadataInfo(data: SchemaERDData): MetadataFileInfo | null {
    const rawLabel = data.metadata.objectLabel;
    const rawPluralLabel = data.metadata.objectPluralLabel;
    const label = typeof rawLabel === 'string' && rawLabel.trim() ? rawLabel.trim() : undefined;
    const pluralLabel =
      typeof rawPluralLabel === 'string' && rawPluralLabel.trim()
        ? rawPluralLabel.trim()
        : undefined;
    if (!label && !pluralLabel) {
      return null;
    }
    return { label, pluralLabel };
  }

  /**
   * SelectionGraph (C1): emit the flat, normalized selectable nodes for vibe-edit.
   *
   * Schema's ENTIRE per-plugin vibe-edit contribution — a single forward
   * projection of the parsed ERD (objects + fields + the synthetic Name row) into
   * uniform SelectableNodes, keyed on stable apiName so the ids match what
   * ObjectCard/FieldRow render as data-mv-id. No `::`-split inverse resolver, no
   * per-type buildContext, no descriptor: the generic core-sdk engine does the
   * tagging + context + handoff. See ui/schemaSelectionGraph.ts.
   */
  getSelectableNodes(data: SchemaERDData): SelectableNode[] {
    return schemaSelectableNodes(data);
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
   * Find all objects transitively related to the trigger object via BFS.
   * Walks the full relationship graph: if A→B→C, triggering from A
   * includes B and C (and anything reachable from them).
   */
  private findRelatedObjects(
    triggerName: string,
    _allObjects: ObjectNode[],
    allRelationships: RelationshipEdge[],
    logger: ILogger
  ): Set<string> {
    const adjacency = new Map<string, Set<string>>();
    for (const rel of allRelationships) {
      if (!adjacency.has(rel.sourceObject)) {
        adjacency.set(rel.sourceObject, new Set());
      }
      if (!adjacency.has(rel.targetObject)) {
        adjacency.set(rel.targetObject, new Set());
      }
      adjacency.get(rel.sourceObject)!.add(rel.targetObject);
      adjacency.get(rel.targetObject)!.add(rel.sourceObject);
    }

    const visited = new Set<string>();
    const queue = [triggerName];
    visited.add(triggerName);

    while (queue.length > 0) {
      const current = queue.shift()!;
      const neighbors = adjacency.get(current);
      if (neighbors) {
        for (const neighbor of neighbors) {
          if (!visited.has(neighbor)) {
            visited.add(neighbor);
            queue.push(neighbor);
          }
        }
      }
    }

    logger.info(`Related objects for ${triggerName} (full BFS): ${Array.from(visited).join(', ')}`);
    return visited;
  }

  /**
   * Discover all object directories under the objects root.
   * Uses the platform fileSystem API.
   */
  private async discoverObjects(objectsRoot: string, logger: ILogger): Promise<DiscoveredObject[]> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('SchemaParser not initialized with platform context')
        .build();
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
    const discoveredNames = new Set<string>();

    for (const objectMetaPath of objectFiles) {
      const objectDir = pfs.dirname(objectMetaPath);
      const objectName = pfs.basename(objectDir);

      const fieldsDir = pfs.join(objectDir, 'fields');
      const fieldMetaPaths = allFieldFiles.filter((fp) => fp.startsWith(fieldsDir + pfs.separator));

      discovered.push({ objectName, objectMetaPath, fieldMetaPaths });
      discoveredNames.add(objectName);
    }

    // Standard objects (Account, Contact, etc.) often have only a fields/
    // subdirectory with no .object-meta.xml in SFDX source. Discover those
    // by finding field files whose parent object wasn't already discovered.
    for (const fieldPath of allFieldFiles) {
      const fieldsDir = pfs.dirname(fieldPath);
      const objectDir = pfs.dirname(fieldsDir);
      const objectName = pfs.basename(objectDir);
      if (discoveredNames.has(objectName) || pfs.basename(fieldsDir) !== 'fields') {
        continue;
      }
      const fieldMetaPaths = allFieldFiles.filter((fp) => fp.startsWith(fieldsDir + pfs.separator));
      discovered.push({ objectName, fieldMetaPaths });
      discoveredNames.add(objectName);
      logger.info(`Discovered field-only object (no .object-meta.xml): ${objectName}`);
    }

    return discovered;
  }

  /**
   * Parse a single object and its fields into an ObjectNode + RelationshipEdge[].
   *
   * Also surfaces the raw `<label>` / `<pluralLabel>` from the source XML so the
   * caller can carry them into top-level metadata without re-reading the file.
   */
  private async parseObject(
    disc: DiscoveredObject,
    logger: ILogger
  ): Promise<{
    objectNode: ObjectNode;
    rels: RelationshipEdge[];
    rawLabel?: string;
    rawPluralLabel?: string;
  }> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('SchemaParser not initialized with platform context')
        .build();
    }

    const { objectName, objectMetaPath, fieldMetaPaths } = disc;
    const isCustom = objectName.endsWith('__c');

    logger.info(`Parsing: ${objectName} (${isCustom ? 'custom' : 'standard'})`);

    let customObject: CustomObjectXml = {};
    let nameFieldType: 'Text' | 'AutoNumber' = 'Text';

    if (objectMetaPath) {
      const readResult = await this.platformContext.fileSystem.readFile(objectMetaPath);
      if (!readResult.success || !readResult.data) {
        throw ErrorBuilder.create()
          .category(ErrorCategory.Dependency)
          .message(
            `Failed to read ${this.platformContext.fileSystem.basename(objectMetaPath)}: ${readResult.error?.message ?? 'file is empty or unreadable'}`
          )
          .context({ filePath: objectMetaPath, objectName })
          .build();
      }

      let parsed: ParsedObjectFile;
      try {
        parsed = this.xmlParser.parse(readResult.data);
      } catch {
        throw ErrorBuilder.create()
          .category(ErrorCategory.Parsing)
          .message(`Invalid XML in ${this.platformContext.fileSystem.basename(objectMetaPath)}`)
          .context({ filePath: objectMetaPath, objectName })
          .build();
      }

      if (!parsed.CustomObject) {
        throw ErrorBuilder.create()
          .category(ErrorCategory.Parsing)
          .message(
            `Invalid object metadata in ${this.platformContext.fileSystem.basename(objectMetaPath)}: missing CustomObject root element`
          )
          .context({ filePath: objectMetaPath, objectName })
          .build();
      }

      customObject = parsed.CustomObject;
      const nameField = customObject.nameField;
      if (nameField && nameField.type === 'AutoNumber') {
        nameFieldType = 'AutoNumber';
      }
    }

    const fields: SchemaField[] = [];
    const rels: RelationshipEdge[] = [];

    const inlineFields = customObject.fields;
    if (inlineFields) {
      const fieldsArray = Array.isArray(inlineFields) ? inlineFields : [inlineFields];
      for (const f of fieldsArray) {
        const { field, rel } = this.parseFieldXml(f, objectName);
        fields.push(field);
        if (rel) {
          rels.push(rel);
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

        const fieldParsed: ParsedFieldFile = this.xmlParser.parse(fieldReadResult.data);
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

        const { field, rel } = this.parseFieldXml(fieldXml, objectName);
        fields.push(field);
        if (rel) {
          rels.push(rel);
        }
      } catch (error) {
        logger.error(`Error parsing field ${fieldPath}:`, error);
        this.telemetry?.sendException('schema.field_parse_error', error, {
          pluginId: 'schema',
          objectName,
          fieldFile: this.platformContext.fileSystem.basename(fieldPath),
        });
      }
    }

    const objectNode: ObjectNode = {
      apiName: objectName,
      label: customObject.label || objectName,
      type: isCustom ? 'custom' : 'standard',
      nameFieldType,
      fields,
    };

    return {
      objectNode,
      rels,
      rawLabel: customObject.label,
      rawPluralLabel: customObject.pluralLabel,
    };
  }

  /**
   * Parse a single field XML element into a SchemaField and optional RelationshipEdge.
   */
  private parseFieldXml(
    fieldXml: ParsedFieldXml,
    objectName: string
  ): {
    field: SchemaField;
    rel: RelationshipEdge | null;
  } {
    const apiName: string = fieldXml.fullName || '';
    const rawType: string = fieldXml.type || 'Text';
    const isRelationship = rawType === 'Lookup' || rawType === 'MasterDetail';
    const referenceTo: string | undefined = fieldXml.referenceTo;

    const isFormula = !!fieldXml.formula;

    // Build display type string with physical constraints
    let dataType = rawType;
    const stringTypesWithLength = ['Text', 'TextArea', 'LongTextArea', 'Html', 'EncryptedText'];
    const numericTypesWithPrecision = ['Number', 'Currency', 'Percent'];

    if (stringTypesWithLength.includes(rawType) && fieldXml.length) {
      dataType = `${rawType}(${fieldXml.length})`;
    } else if (numericTypesWithPrecision.includes(rawType)) {
      const p = fieldXml.precision;
      if (p !== null && p !== undefined) {
        const s = fieldXml.scale !== null && fieldXml.scale !== undefined ? fieldXml.scale : 0;
        dataType = `${rawType}(${p}, ${s})`;
      }
    }

    if (isFormula) {
      dataType = `Formula(${dataType})`;
    }

    const isExternalId = fieldXml.externalId === 'true' || fieldXml.externalId === true;

    const field: SchemaField = {
      apiName,
      label: fieldXml.label || apiName,
      dataType,
      isRelationship,
      referenceTo: isRelationship ? referenceTo : undefined,
      relationshipType: isRelationship ? (rawType as 'Lookup' | 'MasterDetail') : undefined,
      description: fieldXml.description,
      helpText: fieldXml.inlineHelpText,
      required:
        fieldXml.required === 'true' || fieldXml.required === true || rawType === 'MasterDetail',
      length: fieldXml.length
        ? typeof fieldXml.length === 'number'
          ? fieldXml.length
          : parseInt(String(fieldXml.length), 10)
        : undefined,
      isExternalId: isExternalId || undefined,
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

    return { field, rel };
  }

  private categorizeParseError(error: unknown): ErrorCategory {
    if (error instanceof Error) {
      const message = error.message.toLowerCase();

      if (message.includes('xml') || message.includes('parse')) {
        return ErrorCategory.Parsing;
      }
      if (message.includes('not found') || message.includes('enoent')) {
        return ErrorCategory.Dependency;
      }
      if (message.includes('permission') || message.includes('eacces')) {
        return ErrorCategory.Permission;
      }
    }

    return ErrorCategory.Runtime;
  }
}
