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

  /**
   * Extract object name from filename
   * e.g., "Application__c.object-meta.xml" -> "Application__c"
   */
  private extractObjectName(filePath: string): string {
    const fileName = path.basename(filePath);
    return fileName.replace('.object-meta.xml', '');
  }

  /**
   * Parse a single .object-meta.xml file
   */
  async parse(filePath: string): Promise<SalesforceObject> {
    this.logger.info(`Parsing object file: ${filePath}`);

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

      // Parse fields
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
