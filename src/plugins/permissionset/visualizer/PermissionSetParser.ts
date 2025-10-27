/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/
import * as path from 'path';
import * as fs from 'fs';
import {
  ValidationResult,
  ValidationError,
  ValidationWarning,
  IMetadataParser,
  Logger,
  SalesforceXMLParser,
} from 'salesforce-metadata-visualizer-core/sdk';
import {
  PermissionSetMetadata,
  FlowAccess,
  ObjectPermission,
  FieldPermission,
  UserPermission,
} from './types/PermissionSetMetadata';

/**
 * PermissionSet Parser
 *
 * Parses Salesforce .permissionset-meta.xml files into structured metadata.
 *
 * @author PermissionSet Team
 */
export class PermissionSetParser implements IMetadataParser<PermissionSetMetadata> {
  logger: Logger = new Logger('PermissionSetParser');
  readonly xmlParser = new SalesforceXMLParser();

  parseMultiple?(filePaths: string[]): Promise<PermissionSetMetadata[]> {
    throw new Error('Method not implemented.');
  }

  async parse(filePath: string): Promise<PermissionSetMetadata> {
    this.logger.info(`Parsing permissionset file: ${filePath}`);

    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const parsed = this.xmlParser.parse(content);

      if (!parsed.PermissionSet) {
        this.logger.warn(`No PermissionSet found in ${filePath}`);
        throw new Error('Invalid PermissionSet XML');
      }

      const permSet = parsed.PermissionSet;
      const name = this.extractPermissionSetName(filePath);

      // Parse Flow Accesses
      const flowAccesses: FlowAccess[] = [];
      if (permSet.flowAccesses) {
        const flowArray = Array.isArray(permSet.flowAccesses)
          ? permSet.flowAccesses
          : [permSet.flowAccesses];

        flowArray.forEach((flow: any) => {
          flowAccesses.push({
            enabled: this.parseBoolean(flow.enabled),
            flow: flow.flow || '',
          });
        });
      }

      // Parse Object Permissions
      const objectPermissions: ObjectPermission[] = [];
      if (permSet.objectPermissions) {
        const objArray = Array.isArray(permSet.objectPermissions)
          ? permSet.objectPermissions
          : [permSet.objectPermissions];

        objArray.forEach((obj: any) => {
          objectPermissions.push({
            object: obj.object || '',
            allowCreate: this.parseBoolean(obj.allowCreate),
            allowDelete: this.parseBoolean(obj.allowDelete),
            allowEdit: this.parseBoolean(obj.allowEdit),
            allowRead: this.parseBoolean(obj.allowRead),
            modifyAllRecords: this.parseBoolean(obj.modifyAllRecords),
            viewAllRecords: this.parseBoolean(obj.viewAllRecords),
          });
        });
      }

      // Parse Field Permissions
      const fieldPermissions: FieldPermission[] = [];
      if (permSet.fieldPermissions) {
        const fieldArray = Array.isArray(permSet.fieldPermissions)
          ? permSet.fieldPermissions
          : [permSet.fieldPermissions];

        fieldArray.forEach((field: any) => {
          const fullFieldName = field.field || '';
          const parts = fullFieldName.split('.');

          fieldPermissions.push({
            field: fullFieldName,
            editable: this.parseBoolean(field.editable),
            readable: this.parseBoolean(field.readable),
            objectName: parts.length > 1 ? parts[0] : undefined,
            fieldName: parts.length > 1 ? parts[1] : fullFieldName,
          });
        });
      }

      // Parse User Permissions
      const userPermissions: UserPermission[] = [];
      if (permSet.userPermissions) {
        const userArray = Array.isArray(permSet.userPermissions)
          ? permSet.userPermissions
          : [permSet.userPermissions];

        userArray.forEach((user: any) => {
          userPermissions.push({
            name: user.name || '',
            enabled: this.parseBoolean(user.enabled),
          });
        });
      }

      return {
        name,
        label: permSet.label || name,
        description: permSet.description,
        license: permSet.license,
        filePath,
        flowAccesses,
        objectPermissions,
        fieldPermissions,
        userPermissions,
        hasFlowPermissions: flowAccesses.length > 0,
        hasObjectPermissions: objectPermissions.length > 0,
        hasFieldPermissions: fieldPermissions.length > 0,
        hasUserPermissions: userPermissions.length > 0,
      };
    } catch (error) {
      this.logger.error(`Error parsing ${filePath}:`, error);
      throw error;
    }
  }

  /**
   * Extract permission set name from filename
   * e.g., "Recruitment_Screening_Flow_Execute.permissionset-meta.xml" -> "Recruitment_Screening_Flow_Execute"
   */
  private extractPermissionSetName(filePath: string): string {
    const fileName = path.basename(filePath);
    return fileName.replace('.permissionset-meta.xml', '');
  }

  /**
   * Parse boolean value from XML (handles both string and boolean)
   */
  private parseBoolean(value: any): boolean {
    if (typeof value === 'boolean') {
      return value;
    }
    if (typeof value === 'string') {
      return value.toLowerCase() === 'true';
    }
    return false;
  }

  /**
   * Validate parsed permission set
   */
  validate(data: PermissionSetMetadata): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Check if permission set has a name
    if (!data.name) {
      errors.push({
        field: 'name',
        message: 'Permission set name is required',
        severity: 'error',
      });
    }

    // Check if permission set has a label
    if (!data.label) {
      warnings.push({
        field: 'label',
        message: 'Permission set label is missing',
        severity: 'warning',
      });
    }

    // Warn if permission set is completely empty
    if (
      !data.hasFlowPermissions &&
      !data.hasObjectPermissions &&
      !data.hasFieldPermissions &&
      !data.hasUserPermissions
    ) {
      warnings.push({
        field: 'permissions',
        message: `Permission set ${data.name} has no permissions defined`,
        severity: 'warning',
      });
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }

  /**
   * Group field permissions by object
   */
  public groupFieldPermissionsByObject(
    permSet: PermissionSetMetadata
  ): Map<string, FieldPermission[]> {
    const grouped = new Map<string, FieldPermission[]>();

    permSet.fieldPermissions.forEach((field) => {
      const objectName = field.objectName || 'Unknown';
      if (!grouped.has(objectName)) {
        grouped.set(objectName, []);
      }
      grouped.get(objectName)!.push(field);
    });

    return grouped;
  }
}
