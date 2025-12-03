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
} from '@salesforce/metadata-core-sdk';
import * as fs from 'fs';
import * as path from 'path';
import {
  SalesforceObject,
  SalesforceField,
  SalesforceRelationship,
} from './types/SalesforceObjectMetadata';

export class ObjectParser implements IMetadataParser<SalesforceObject> {
  private platformContext?: IPlatformContext;

  readonly xmlParser = new SalesforceXMLParser();

  /**
   * Set platform context (called by visualizer during initialize)
   */
  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
  }

  validate?(_data: SalesforceObject): ValidationResult {
    return {
      valid: true,
    } as ValidationResult;
  }

  getVizDependentFilePaths(filePath: string): string[] {
    if (filePath.endsWith('.field-meta.xml')) {
      const parentDir = path.dirname(filePath);
      const objectDir = path.dirname(parentDir);
      const objectFiles = fs
        .readdirSync(objectDir)
        .filter((file) => file.endsWith('.object-meta.xml'));
      const objectFilePath = path.join(objectDir, objectFiles[0]);
      return this.getVizDependentFilePaths(objectFilePath);
    }
    if (filePath.endsWith('.object-meta.xml')) {
      const objectDir = path.dirname(filePath);
      const fieldsFolder = path.join(objectDir, 'fields');
      if (!fs.existsSync(fieldsFolder)) {
        return [filePath];
      }
      const fieldFiles = fs
        .readdirSync(fieldsFolder)
        .filter((file) => file.endsWith('.field-meta.xml'));

      return fieldFiles.map((fieldFile) => path.join(fieldsFolder, fieldFile)).concat(filePath);
    }
    return [filePath];
  }

  /**
   * Extract object name from filename
   * e.g., "Application__c.object-meta.xml" -> "Application__c"
   */
  private extractObjectName(filePath: string): string {
    const fileName = path.basename(filePath);
    return fileName.replace('.object-meta.xml', '');
  }

  /**
   * Parse field files from the fields folder
   */
  private async parseFieldFiles(
    fieldsFolder: string,
    objectName: string,
    fields: SalesforceField[],
    relationships: SalesforceRelationship[],
    logger: ILogger
  ): Promise<void> {
    if (!this.platformContext) {
      throw new Error('ObjectParser not initialized with platform context');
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
      .filter((filePath) => path.dirname(filePath) === fieldsFolder)
      .map((filePath) => path.basename(filePath));
    logger.info(`Found ${fieldFiles.length} field files in ${fieldsFolder}`);

    for (const fieldFile of fieldFiles) {
      try {
        const fieldFilePath = path.join(fieldsFolder, fieldFile);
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
   * Parse a single .object-meta.xml file
   */
  async parse(filePath: string): Promise<SalesforceObject> {
    if (!this.platformContext) {
      throw new Error('ObjectParser not initialized with platform context');
    }

    // Create child logger for this component
    const logger = this.platformContext.logger.createChild('ObjectParser');
    logger.info(`Parsing object file: ${filePath}`);

    // If this is a field file, find and parse the parent object instead
    if (filePath.endsWith('.field-meta.xml')) {
      logger.info(`Detected field file, looking for parent object: ${filePath}`);
      const parentDir = path.dirname(filePath); // This is the 'fields' folder
      const objectDir = path.dirname(parentDir); // This is the object folder

      // Find the object-meta.xml file in the parent directory using fileSystem
      const findResult = await this.platformContext.fileSystem.findFiles('**/*.object-meta.xml');
      if (!findResult.success || !findResult.data) {
        throw new Error(`Error finding object files in parent directory: ${objectDir}`);
      }

      const objectFiles = findResult.data.filter((file) => path.dirname(file) === objectDir);

      if (objectFiles.length === 0) {
        throw new Error(`No object-meta.xml file found in parent directory: ${objectDir}`);
      }

      if (objectFiles.length > 1) {
        logger.warn(
          `Multiple object files found in ${objectDir}, using first one: ${path.basename(objectFiles[0])}`
        );
      }

      const objectFilePath = objectFiles[0];
      logger.info(`Found parent object file: ${objectFilePath}`);

      // Recursively parse the object file (which will include this field)
      return this.parse(objectFilePath);
    }

    try {
      const readResult = await this.platformContext.fileSystem.readFile(filePath);
      if (!readResult.success || !readResult.data) {
        throw new Error(`Failed to read file: ${readResult.error?.message || 'Unknown error'}`);
      }

      const content = readResult.data;
      const parsed = this.xmlParser.parse(content);

      if (!parsed.CustomObject) {
        logger.warn(`No CustomObject found in ${filePath}`);
        throw new Error(`Invalid Object XML: Root CustomObject element not found in ${filePath}`);
      }

      const customObject = parsed.CustomObject;
      const objectName = this.extractObjectName(filePath);
      const fields: SalesforceField[] = [];
      const relationships: SalesforceRelationship[] = [];

      // Parse fields from the main object-meta.xml file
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
      const objectDir = path.dirname(filePath);
      const fieldsFolder = path.join(objectDir, 'fields');
      await this.parseFieldFiles(fieldsFolder, objectName, fields, relationships, logger);

      const result: SalesforceObject = {
        name: objectName,
        label: customObject.label,
        pluralLabel: customObject.pluralLabel,
        filePath,
        fields,
        relationships,
      };

      logger.info(
        `Parsed object: ${objectName} with ${fields.length} fields and ${relationships.length} relationships`
      );
      return result;
    } catch (error) {
      logger.error(`Error parsing ${filePath}:`, error);
      throw new Error(`Failed to parse object file: ${error}`);
    }
  }

  /**
   * Parse multiple object files
   * This is used when visualizing ERD across multiple objects
   */
  async parseMultiple(filePaths: string[]): Promise<SalesforceObject[]> {
    if (!this.platformContext) {
      throw new Error('ObjectParser not initialized with platform context');
    }

    const logger = this.platformContext.logger.createChild('ObjectParser');
    logger.info(`Parsing ${filePaths.length} object files`);
    const objects: SalesforceObject[] = [];

    for (const filePath of filePaths) {
      try {
        const obj = await this.parse(filePath);
        objects.push(obj);
      } catch (error) {
        logger.error(`Failed to parse ${filePath}:`, error);
        // Continue parsing other files
      }
    }

    logger.info(`Successfully parsed ${objects.length} objects`);
    return objects;
  }
}
