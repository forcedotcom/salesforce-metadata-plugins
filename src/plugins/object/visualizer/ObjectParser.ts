/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * Object Parser
 *
 * Parses Salesforce .object-meta.xml files into structured metadata.
 */

import * as vscode from 'vscode';
import {
  IMetadataParser,
  Logger,
  SalesforceXMLParser,
  ValidationResult,
} from 'salesforce-metadata-visualizer-core/sdk';
import * as fs from 'fs';
import * as path from 'path';
import {
  SalesforceObject,
  SalesforceField,
  SalesforceRelationship,
} from './types/SalesforceObjectMetadata';

export class ObjectParser implements IMetadataParser<SalesforceObject> {
  readonly xmlParser = new SalesforceXMLParser();
  logger: Logger = new Logger('ObjectParser');

  validate?(data: SalesforceObject): ValidationResult {
    return {
      valid: true,
    } as ValidationResult;
  }

  checkDirty(filePath: string): boolean {
    const document = vscode.workspace.textDocuments.find((doc) => doc.uri.fsPath === filePath);
    if (document?.isDirty) {
      return true;
    }
    if (filePath.endsWith('.field-meta.xml')) {
      const parentDir = path.dirname(filePath);
      const objectDir = path.dirname(parentDir);
      const objectFiles = fs
        .readdirSync(objectDir)
        .filter((file) => file.endsWith('.object-meta.xml'));
      const objectFilePath = path.join(objectDir, objectFiles[0]);
      return this.checkDirty(objectFilePath);
    }
    if (filePath.endsWith('.object-meta.xml')) {
      const objectDir = path.dirname(filePath);
      const fieldsFolder = path.join(objectDir, 'fields');
      if (!fs.existsSync(fieldsFolder)) {
        return false;
      }
      const fieldFiles = fs
        .readdirSync(fieldsFolder)
        .filter((file) => file.endsWith('.field-meta.xml'));

      return fieldFiles.some((fieldFile) => {
        const fieldFilePath = path.join(fieldsFolder, fieldFile);
        const document = vscode.workspace.textDocuments.find(
          (doc) => doc.uri.fsPath === fieldFilePath
        );
        return document?.isDirty || false;
      });
    }
    return false;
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
  private parseFieldFiles(
    fieldsFolder: string,
    objectName: string,
    fields: SalesforceField[],
    relationships: SalesforceRelationship[]
  ): void {
    if (!fs.existsSync(fieldsFolder)) {
      return;
    }

    const fieldFiles = fs
      .readdirSync(fieldsFolder)
      .filter((file) => file.endsWith('.field-meta.xml'));
    this.logger.info(`Found ${fieldFiles.length} field files in ${fieldsFolder}`);

    fieldFiles.forEach((fieldFile) => {
      try {
        const fieldFilePath = path.join(fieldsFolder, fieldFile);
        const fieldContent = fs.readFileSync(fieldFilePath, 'utf-8');
        const parsedField = this.xmlParser.parse(fieldContent);

        if (!parsedField.CustomField) {
          this.logger.warn(`No CustomField found in ${fieldFile}`);
          return;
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
        this.logger.error(`Error parsing field file ${fieldFile}:`, error);
      }
    });
  }

  /**
   * Parse a single .object-meta.xml file
   */
  async parse(filePath: string): Promise<SalesforceObject> {
    this.logger.info(`Parsing object file: ${filePath}`);

    // If this is a field file, find and parse the parent object instead
    if (filePath.endsWith('.field-meta.xml')) {
      this.logger.info(`Detected field file, looking for parent object: ${filePath}`);
      const parentDir = path.dirname(filePath); // This is the 'fields' folder
      const objectDir = path.dirname(parentDir); // This is the object folder

      // Find the object-meta.xml file in the parent directory
      const objectFiles = fs
        .readdirSync(objectDir)
        .filter((file) => file.endsWith('.object-meta.xml'));

      if (objectFiles.length === 0) {
        throw new Error(`No object-meta.xml file found in parent directory: ${objectDir}`);
      }

      if (objectFiles.length > 1) {
        this.logger.warn(
          `Multiple object files found in ${objectDir}, using first one: ${objectFiles[0]}`
        );
      }

      const objectFilePath = path.join(objectDir, objectFiles[0]);
      this.logger.info(`Found parent object file: ${objectFilePath}`);

      // Recursively parse the object file (which will include this field)
      return this.parse(objectFilePath);
    }

    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const parsed = this.xmlParser.parse(content);

      if (!parsed.CustomObject) {
        this.logger.warn(`No CustomObject found in ${filePath}`);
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
      this.parseFieldFiles(fieldsFolder, objectName, fields, relationships);

      const result: SalesforceObject = {
        name: objectName,
        label: customObject.label,
        pluralLabel: customObject.pluralLabel,
        filePath,
        fields,
        relationships,
      };

      this.logger.info(
        `Parsed object: ${objectName} with ${fields.length} fields and ${relationships.length} relationships`
      );
      return result;
    } catch (error) {
      this.logger.error(`Error parsing ${filePath}:`, error);
      throw new Error(`Failed to parse object file: ${error}`);
    }
  }

  /**
   * Parse multiple object files
   * This is used when visualizing ERD across multiple objects
   */
  async parseMultiple(filePaths: string[]): Promise<SalesforceObject[]> {
    this.logger.info(`Parsing ${filePaths.length} object files`);
    const objects: SalesforceObject[] = [];

    for (const filePath of filePaths) {
      try {
        const obj = await this.parse(filePath);
        objects.push(obj);
      } catch (error) {
        this.logger.error(`Failed to parse ${filePath}:`, error);
        // Continue parsing other files
      }
    }

    this.logger.info(`Successfully parsed ${objects.length} objects`);
    return objects;
  }
}
