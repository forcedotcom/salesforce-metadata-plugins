/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Object Parser
 *
 * Parses Salesforce .object-meta.xml files into structured metadata.
 */

import {
  IMetadataParser,
  SalesforceXMLParser,
  ValidationResult,
  IPlatformContext,
  ILogger,
  VersionInfo,
  ErrorCategory,
  ErrorBuilder,
} from '@salesforce/metadata-core-sdk';
import { VizDependentPathsHelper } from '../../shared/utils/vizDependentPathsHelper.js';
import {
  SalesforceObject,
  SalesforceObjectWithWorkspaceContext,
  SalesforceField,
  SalesforceRelationship,
} from './types/SalesforceObjectMetadata.js';
import {
  CUSTOM_OBJECT_FIELD_VERSIONS,
  CUSTOM_OBJECT_FIELD_PROPERTY_VERSIONS,
  OBJECT_FIELD_PARSERS,
  getObjectVersionNumber,
} from './version/ObjectVersionRegistry.js';

export class ObjectParser implements IMetadataParser<SalesforceObjectWithWorkspaceContext> {
  private platformContext?: IPlatformContext;
  private vizDependentPathsHelper?: VizDependentPathsHelper;

  readonly xmlParser = new SalesforceXMLParser();

  /**
   * Set platform context (called by visualizer during initialize)
   */
  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
    this.vizDependentPathsHelper = new VizDependentPathsHelper(context.fileSystem);
  }

  // ============================================================================
  // Interface Hooks (called by framework)
  // ============================================================================

  /**
   * Parse object file with workspace context
   *
   * Automatically finds and parses all objects in the workspace to provide
   * complete context for ERD visualization. This method is called by the
   * framework when visualizing objects.
   *
   * For ERD visualization, we need all objects to show relationships.
   * The parser handles this automatically by:
   * 1. Parsing the current object
   * 2. Finding all object files in the workspace
   * 3. Parsing all objects
   * 4. Returning enhanced data structure with workspace context
   *
   * @param filePath - Path to the .object-meta.xml file
   * @param versionInfo - Version information resolved by framework (always provided)
   * @returns Object with workspace context (all objects + highlighted object)
   */
  async parse(
    filePath: string,
    versionInfo: VersionInfo
  ): Promise<SalesforceObjectWithWorkspaceContext> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('ObjectParser not initialized with platform context')
        .build();
    }

    const logger = this.platformContext.logger.createChild('ObjectParser');
    logger.info(`Parsing object file with workspace context: ${filePath}`);
    const apiVersion = versionInfo.sourceApiVersion || versionInfo.packageVersion || 'Unknown';
    const source = versionInfo.sourceApiVersion
      ? 'sfdx-project.json'
      : versionInfo.packageVersion
        ? 'package.xml'
        : 'Unknown';
    logger.info(`Using API version: ${apiVersion} (source: ${source})`);

    // 1. Parse the current object with version info
    const currentObject = await this.parseSingle(filePath, versionInfo);

    // 2. Find all object files in workspace
    const allObjectFiles = await this.findAllObjectFiles(logger);

    // 3. Parse all objects
    let allObjects: SalesforceObject[];
    if (allObjectFiles.length === 0) {
      logger.warn('No object files found in workspace, using only current object');
      allObjects = [currentObject];
    } else {
      allObjects = await this.parseMultiple(allObjectFiles, versionInfo);

      // Ensure current object is in the list (in case parsing failed for it)
      if (!allObjects.find((obj) => obj.name === currentObject.name)) {
        allObjects.push(currentObject);
      }

      logger.info(`Successfully parsed ${allObjects.length} objects for ERD visualization`);
    }

    // 4. Return enhanced data structure with workspace context
    return {
      ...currentObject,
      allObjects,
      highlightedObject: currentObject.name,
    };
  }

  /**
   * Validate parsed data
   */
  validate(data: SalesforceObject): ValidationResult {
    const errors: string[] = [];

    // Validate object name
    if (!data.name || data.name.trim() === '') {
      errors.push('Object name is required');
    }

    // Validate object label
    if (!data.label || data.label.trim() === '') {
      errors.push('Object label is required');
    }

    // Check for duplicate field names
    const fieldNames = new Set<string>();
    data.fields.forEach((field) => {
      if (fieldNames.has(field.fullName)) {
        errors.push(`Duplicate field name: ${field.fullName}`);
      }
      fieldNames.add(field.fullName);
    });

    // Validate field types
    data.fields.forEach((field) => {
      if (!field.type || field.type.trim() === '') {
        errors.push(`Field '${field.fullName}' is missing a type`);
      }
    });

    // Validate relationships
    data.relationships.forEach((rel) => {
      if (!rel.toObject || rel.toObject.trim() === '') {
        errors.push(`Relationship field '${rel.fieldName}' is missing target object`);
      }
      if (!rel.fieldName || rel.fieldName.trim() === '') {
        errors.push('Relationship is missing fieldName');
      }
    });

    return {
      valid: errors.length === 0,
      errors,
      warnings: [],
    };
  }

  /**
   * Get visualization-dependent file paths
   *
   * Returns additional file paths whose changes should trigger re-visualization.
   * Uses VizDependentPathsHelper with platform file system (set at init).
   */
  async getVizDependentFilePaths(filePath: string): Promise<string[]> {
    if (!this.vizDependentPathsHelper) {
      return [filePath];
    }

    // If this is a field file, find the parent object file and get its dependencies
    if (filePath.endsWith('.field-meta.xml')) {
      const parentFile = await this.vizDependentPathsHelper.findParentFile(
        filePath,
        '*.object-meta.xml'
      );
      if (parentFile) {
        return this.getVizDependentFilePaths(parentFile);
      }
    }

    // If this is an object file, find all field files in the fields/ directory
    if (filePath.endsWith('.object-meta.xml')) {
      return this.vizDependentPathsHelper.findFilesInSiblingDirectory(
        filePath,
        'fields',
        '*.field-meta.xml'
      );
    }

    // Default: only watch the main file
    return [filePath];
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  /**
   * Extract object name from filename
   * e.g., "Application__c.object-meta.xml" -> "Application__c"
   *
   * @private
   */
  private extractObjectName(filePath: string): string {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('ObjectParser not initialized with platform context')
        .build();
    }
    const fileName = this.platformContext.fileSystem.basename(filePath);
    return fileName.replace('.object-meta.xml', '');
  }

  /**
   * Resolve API version with priority:
   * 1. versionInfo.packageVersion (from package.xml, includes package.json version) - highest priority
   * 2. versionInfo.sourceApiVersion (from sfdx-project.json)
   *
   * @throws Error if no version is found in versionInfo
   * @private
   */
  private resolveApiVersion(customObject: any, versionInfo: VersionInfo, logger: ILogger): string {
    // Priority 1: versionInfo.packageVersion (from package.xml, includes package.json version)
    if (versionInfo.packageVersion) {
      logger.info(`Using API version from versionInfo: ${versionInfo.packageVersion}`);
      return versionInfo.packageVersion;
    }

    // Priority 2: versionInfo.sourceApiVersion (from sfdx-project.json)
    if (versionInfo.sourceApiVersion) {
      logger.info(`Using API version from sfdx-project.json: ${versionInfo.sourceApiVersion}`);
      return versionInfo.sourceApiVersion;
    }

    // No version found - throw error
    throw ErrorBuilder.create()
      .category(ErrorCategory.Configuration)
      .message(
        'No API version found in versionInfo. Ensure package.xml or sfdx-project.json contains version information.'
      )
      .build();
  }

  /**
   * Parse version-specific object-level fields using registry
   */
  private parseVersionedObjectFields(
    result: SalesforceObject,
    customObject: any,
    apiVersion: string,
    logger: ILogger
  ): void {
    const versionNum = getObjectVersionNumber(apiVersion);

    // Iterate through registry and parse fields that are available in this version
    for (const [field, minVersion] of Object.entries(CUSTOM_OBJECT_FIELD_VERSIONS)) {
      if (versionNum >= minVersion && customObject[field] !== undefined) {
        const parser = OBJECT_FIELD_PARSERS[field] || ((v) => v);
        const value = parser(customObject[field]);
        (result as any)[field] = value;
        logger.debug(`Parsed version-specific object field: ${field} (API ${apiVersion}+)`);
      }
    }
  }

  /**
   * Parse version-specific field properties
   */
  private parseVersionedFieldProperties(
    fieldInfo: SalesforceField,
    field: any,
    apiVersion: string,
    logger: ILogger
  ): void {
    const versionNum = getObjectVersionNumber(apiVersion);

    // Parse field-level version-specific properties
    for (const [property, minVersion] of Object.entries(CUSTOM_OBJECT_FIELD_PROPERTY_VERSIONS)) {
      if (versionNum >= minVersion && field[property] !== undefined) {
        const parser = OBJECT_FIELD_PARSERS[property] || ((v) => v);
        const value = parser(field[property]);

        // Store in extended field info
        (fieldInfo as any)[property] = value;

        logger.debug(`Parsed version-specific field property: ${property} (API ${apiVersion}+)`);
      }
    }
  }

  /**
   * Parse field files from the fields folder
   *
   * @private
   */
  private async parseFieldFiles(
    fieldsFolder: string,
    objectName: string,
    fields: SalesforceField[],
    relationships: SalesforceRelationship[],
    logger: ILogger,
    apiVersion: string
  ): Promise<void> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('ObjectParser not initialized with platform context')
        .build();
    }

    const exists = await this.platformContext.fileSystem.exists(fieldsFolder);
    if (!exists) {
      return;
    }

    // Use fileSystem.findFiles to get field files
    const findResult = await this.platformContext.fileSystem.findFiles('**/*.field-meta.xml');
    if (!findResult.success || !findResult.data) {
      logger.warn(`Error finding field files in ${fieldsFolder}:`, findResult.error);
      return;
    }

    const fieldFiles = findResult.data
      .filter(
        (filePath: string) => this.platformContext!.fileSystem.dirname(filePath) === fieldsFolder
      )
      .map((filePath: string) => this.platformContext!.fileSystem.basename(filePath));
    logger.info(`Found ${fieldFiles.length} field files in ${fieldsFolder}`);

    for (const fieldFile of fieldFiles) {
      try {
        const fieldFilePath = this.platformContext.fileSystem.join(fieldsFolder, fieldFile);
        const readResult = await this.platformContext.fileSystem.readFile(fieldFilePath);
        if (!readResult.success || !readResult.data) {
          logger.error(`Error reading field file ${fieldFile}:`, readResult.error);
          continue;
        }

        const fieldContent = readResult.data;
        const parsedField = this.xmlParser.parse(fieldContent);

        if (!parsedField.CustomField) {
          logger.warn(`No CustomField found in ${fieldFile}`);
          continue;
        }

        const field = parsedField.CustomField;
        const fieldInfo: SalesforceField = {
          fullName: field.fullName || fieldFile.replace('.field-meta.xml', ''),
          label: field.label,
          type: field.type || '',
          referenceTo: field.referenceTo,
          relationshipName: field.relationshipName,
          relationshipLabel: field.relationshipLabel,
          required: field.required === 'true' || field.required === true,
          description: field.description,
          length: field.length ? parseInt(field.length) : undefined,
          precision: field.precision ? parseInt(field.precision) : undefined,
          scale: field.scale ? parseInt(field.scale) : undefined,
          externalId: field.externalId === 'true' || field.externalId === true,
          unique: field.unique === 'true' || field.unique === true,
        };

        // Parse version specific field properties
        this.parseVersionedFieldProperties(fieldInfo, field, apiVersion, logger);

        fields.push(fieldInfo);

        // If this field references another object, it's a relationship
        if (field.referenceTo && (field.type === 'MasterDetail' || field.type === 'Lookup')) {
          relationships.push({
            fromObject: objectName,
            toObject: field.referenceTo,
            fieldName: field.fullName || fieldFile.replace('.field-meta.xml', ''),
            type: field.type as 'MasterDetail' | 'Lookup',
            relationshipName: field.relationshipName,
          });
        }
      } catch (error) {
        logger.error(`Error parsing field file ${fieldFile}:`, error);
      }
    }
  }

  /**
   * Parse multiple object files
   * Used internally by parse() to parse all objects in workspace
   *
   * @param filePaths - Array of object file paths to parse
   * @param versionInfo - Version information resolved by framework (always provided)
   * @private
   */
  private async parseMultiple(
    filePaths: string[],
    versionInfo: VersionInfo
  ): Promise<SalesforceObject[]> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('ObjectParser not initialized with platform context')
        .build();
    }

    const logger = this.platformContext.logger.createChild('ObjectParser');
    logger.info(`Parsing ${filePaths.length} object files`);
    const objects: SalesforceObject[] = [];

    for (const filePath of filePaths) {
      try {
        // Use parseSingle to avoid recursive workspace context parsing
        // Use primary object's version for consistency (workspace objects are for ERD context)
        const obj = await this.parseSingle(filePath, versionInfo);
        objects.push(obj);
      } catch (error) {
        logger.error(`Failed to parse ${filePath}:`, error);
        // Continue parsing other files
      }
    }

    logger.info(`Successfully parsed ${objects.length} objects`);
    return objects;
  }

  /**
   * Find all .object-meta.xml files in the workspace
   *
   * @private
   */
  private async findAllObjectFiles(logger: ILogger): Promise<string[]> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('ObjectParser not initialized with platform context')
        .build();
    }

    try {
      const pattern = '**/*.object-meta.xml';
      const result = await this.platformContext.fileSystem.findFiles(pattern);

      if (!result.success) {
        logger.error('Error finding object files:', result.error);
        return [];
      }

      const filePaths = result.data || [];
      logger.info(`Found ${filePaths.length} object files in workspace`);

      return filePaths;
    } catch (error) {
      logger.error('Error finding object files:', error);
      return [];
    }
  }

  /**
   * Parse a single object file (without workspace context)
   * Used internally by parse() and parseMultiple()
   *
   * @param filePath - Path to the object file
   * @param versionInfo - Version information resolved by framework (always provided)
   * @private
   */
  private async parseSingle(filePath: string, versionInfo: VersionInfo): Promise<SalesforceObject> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('ObjectParser not initialized with platform context')
        .build();
    }

    // Create child logger for this component
    const logger = this.platformContext.logger.createChild('ObjectParser');
    logger.info(`Parsing object file: ${filePath}`);

    // If this is a field file, find and parse the parent object instead
    if (filePath.endsWith('.field-meta.xml')) {
      logger.info(`Detected field file, looking for parent object: ${filePath}`);
      const parentDir = this.platformContext.fileSystem.dirname(filePath); // This is the 'fields' folder
      const objectDir = this.platformContext.fileSystem.dirname(parentDir); // This is the object folder

      // Find the object-meta.xml file in the parent directory using fileSystem
      const findResult = await this.platformContext.fileSystem.findFiles('**/*.object-meta.xml');
      if (!findResult.success || !findResult.data) {
        throw ErrorBuilder.create()
          .category(ErrorCategory.Dependency)
          .message(`Error finding object files in parent directory: ${objectDir}`)
          .context({ filePath, objectDir })
          .build();
      }

      const objectFiles = findResult.data.filter(
        (file: string) => this.platformContext!.fileSystem.dirname(file) === objectDir
      );

      if (objectFiles.length === 0) {
        throw ErrorBuilder.create()
          .category(ErrorCategory.Dependency)
          .message(`No object-meta.xml file found in parent directory: ${objectDir}`)
          .context({ filePath, objectDir })
          .build();
      }

      if (objectFiles.length > 1) {
        logger.warn(
          `Multiple object files found in ${objectDir}, using first one: ${this.platformContext.fileSystem.basename(objectFiles[0])}`
        );
      }

      const objectFilePath = objectFiles[0];
      logger.info(`Found parent object file: ${objectFilePath}`);

      // Recursively parse the object file (which will include this field)
      // Note: parse() now returns workspace context, but parseSingle() is what we need here
      // Use the same versionInfo for the parent object
      return this.parseSingle(objectFilePath, versionInfo);
    }

    try {
      const readResult = await this.platformContext.fileSystem.readFile(filePath);
      if (!readResult.success || !readResult.data) {
        const msg = readResult.error?.message ?? 'Unknown error';
        throw ErrorBuilder.create()
          .category(ErrorCategory.Dependency)
          .message(`Failed to read file: ${msg}`)
          .context({ filePath })
          .build();
      }

      const content = readResult.data;

      const parsed = this.xmlParser.parse(content);

      if (!parsed.CustomObject) {
        logger.warn(`No CustomObject found in ${filePath}`);
        throw ErrorBuilder.create()
          .category(ErrorCategory.Parsing)
          .message(`Invalid Object XML: Root CustomObject element not found in ${filePath}`)
          .context({ filePath })
          .build();
      }

      const customObject = parsed.CustomObject;

      // Resolve API version with priority: XML > versionInfo
      const apiVersion = this.resolveApiVersion(customObject, versionInfo, logger);
      const objectName = this.extractObjectName(filePath);
      const fields: SalesforceField[] = [];
      const relationships: SalesforceRelationship[] = [];

      // Parse fields from the main object-meta.xml file with version awareness
      let fieldArray = customObject.fields;
      if (fieldArray) {
        // Normalize to array if single field
        if (!Array.isArray(fieldArray)) {
          fieldArray = [fieldArray];
        }

        fieldArray.forEach((field: any) => {
          const fieldInfo: SalesforceField = {
            fullName: field.fullName || '',
            label: field.label,
            type: field.type || '',
            referenceTo: field.referenceTo,
            relationshipName: field.relationshipName,
            relationshipLabel: field.relationshipLabel,
            required: field.required === 'true' || field.required === true,
            description: field.description,
            length: field.length ? parseInt(field.length) : undefined,
            precision: field.precision ? parseInt(field.precision) : undefined,
            scale: field.scale ? parseInt(field.scale) : undefined,
            externalId: field.externalId === 'true' || field.externalId === true,
            unique: field.unique === 'true' || field.unique === true,
          };

          // Parse version-specific field properties (version always available)
          this.parseVersionedFieldProperties(fieldInfo, field, apiVersion, logger);

          fields.push(fieldInfo);

          // If this field references another object, it's a relationship
          if (field.referenceTo && (field.type === 'MasterDetail' || field.type === 'Lookup')) {
            relationships.push({
              fromObject: objectName,
              toObject: field.referenceTo,
              fieldName: field.fullName,
              type: field.type as 'MasterDetail' | 'Lookup',
              relationshipName: field.relationshipName,
            });
          }
        });
      }

      // Check for fields folder and parse individual field files
      const objectDir = this.platformContext.fileSystem.dirname(filePath);
      const fieldsFolder = this.platformContext.fileSystem.join(objectDir, 'fields');
      await this.parseFieldFiles(
        fieldsFolder,
        objectName,
        fields,
        relationships,
        logger,
        apiVersion
      );

      const result: SalesforceObject = {
        name: objectName,
        label: customObject.label,
        pluralLabel: customObject.pluralLabel,
        filePath,
        fields,
        relationships,
      };

      // Parse version-specific object-level fields (version always available)
      this.parseVersionedObjectFields(result, customObject, apiVersion, logger);

      logger.info(
        `Parsed object: ${objectName} with ${fields.length} fields and ${relationships.length} relationships (API ${apiVersion})`
      );
      return result;
    } catch (error) {
      logger.error(`Error parsing ${filePath}:`, error);

      // Create structured error using ErrorBuilder
      const pluginError = ErrorBuilder.fromError(this.categorizeParseError(error), error, {
        filePath,
        objectName: this.platformContext.fileSystem.basename(filePath, '.object-meta.xml'),
      }).build();

      // Throw the structured error (framework will catch and report it)
      throw pluginError;
    }
  }

  /**
   * Categorize parse error based on error message
   * @private
   */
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
