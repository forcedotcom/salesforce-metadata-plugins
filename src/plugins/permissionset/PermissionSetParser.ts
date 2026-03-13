/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/
import {
  ValidationResult,
  IMetadataParser,
  SalesforceXMLParser,
  IPlatformContext,
  VersionInfo,
  ErrorCategory,
  ErrorBuilder,
} from '@salesforce/metadata-core-sdk';
import {
  PermissionSetMetadata,
  FlowAccess,
  ObjectPermission,
  FieldPermission,
  UserPermission,
} from './types/PermissionSetMetadata.js';

/**
 * PermissionSet Parser
 *
 * Parses Salesforce .permissionset-meta.xml files into structured metadata.
 *
 * @author PermissionSet Team
 */
export class PermissionSetParser implements IMetadataParser<PermissionSetMetadata> {
  private platformContext?: IPlatformContext;

  readonly xmlParser = new SalesforceXMLParser();

  /**
   * Set platform context (called by visualizer during initialize)
   */
  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
  }

  async parse(filePath: string, versionInfo: VersionInfo): Promise<PermissionSetMetadata> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('PermissionSetParser not initialized with platform context')
        .build();
    }

    // Create child logger for this component
    const logger = this.platformContext.logger.createChild('PermissionSetParser');
    logger.info(`Parsing permissionset file: ${filePath}`);
    const apiVersion = versionInfo.sourceApiVersion || versionInfo.packageVersion || 'Unknown';
    const source = versionInfo.sourceApiVersion
      ? 'sfdx-project.json'
      : versionInfo.packageVersion
        ? 'package.xml'
        : 'Unknown';
    logger.debug(`Using API version: ${apiVersion} (source: ${source})`);
    // TODO: Implement version-specific parsing for PermissionSet metadata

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

      if (!parsed.PermissionSet) {
        logger.warn(`No PermissionSet found in ${filePath}`);
        throw ErrorBuilder.create()
          .category(ErrorCategory.Parsing)
          .message('Invalid PermissionSet XML')
          .context({ filePath })
          .build();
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

      const result = {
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

      logger.info(`Successfully parsed permission set: ${name}`);
      return result;
    } catch (error) {
      logger.error(`Error parsing ${filePath}:`, error);

      // Create structured error using ErrorBuilder
      const pluginError = ErrorBuilder.fromError(this.categorizeParseError(error), error, {
        filePath,
        permissionSetName: this.extractPermissionSetName(filePath),
      }).build();

      // Throw the structured error (framework will catch and report it)
      throw pluginError;
    }
  }

  /**
   * Extract permission set name from filename
   * e.g., "Recruitment_Screening_Flow_Execute.permissionset-meta.xml" -> "Recruitment_Screening_Flow_Execute"
   */
  private extractPermissionSetName(filePath: string): string {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('PermissionSetParser not initialized with platform context')
        .build();
    }
    const fileName = this.platformContext.fileSystem.basename(filePath);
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
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check if permission set has a name
    if (!data.name) {
      errors.push('Permission set name is required');
    }

    // Check if permission set has a label
    if (!data.label) {
      warnings.push('Permission set label is missing');
    }

    // Warn if permission set is completely empty
    if (
      !data.hasFlowPermissions &&
      !data.hasObjectPermissions &&
      !data.hasFieldPermissions &&
      !data.hasUserPermissions
    ) {
      warnings.push(`Permission set ${data.name || 'unnamed'} has no permissions defined`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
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
      if (message.includes('invalid') || message.includes('validation')) {
        return ErrorCategory.Validation;
      }
    }

    return ErrorCategory.Runtime;
  }
}
