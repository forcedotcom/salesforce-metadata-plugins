/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/
import * as fs from 'fs';
import {
  ValidationResult,
  IMetadataParser,
  IMetadataRenderer,
  Logger,
} from '@salesforce/metadata-core-sdk';
import { PermissionSetMetadata } from './types/PermissionSetMetadata';
import { PermissionSetParser } from './PermissionSetParser';
import { PermissionSetRenderer } from './PermissionSetRenderer';

/**
 * PermissionSet Editor
 *
 * Enables interactive editing of Salesforce permission sets.
 * Note: Editor functionality is currently out of scope for visualization framework.
 *
 * @author PermissionSet Team
 */
export class PermissionSetEditor {
  readonly parser: IMetadataParser<PermissionSetMetadata>;
  readonly renderer: IMetadataRenderer<PermissionSetMetadata>;
  readonly logger: Logger;

  constructor() {
    this.logger = new Logger('PermissionSetEditor');
    this.parser = new PermissionSetParser();
    this.renderer = new PermissionSetRenderer();
  }

  /**
   * Validate changes before applying
   */
  async validateChanges(
    original: PermissionSetMetadata,
    modified: PermissionSetMetadata
  ): Promise<ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate label is not empty
    if (!modified.label || modified.label.trim() === '') {
      errors.push('Permission set label cannot be empty');
    }

    // Validate object names in object permissions
    modified.objectPermissions.forEach((perm, index) => {
      if (!perm.object || perm.object.trim() === '') {
        errors.push(`Object permission at index ${index} has empty object name`);
      }
    });

    // Validate field names in field permissions
    modified.fieldPermissions.forEach((perm, index) => {
      if (!perm.field || perm.field.trim() === '') {
        errors.push(`Field permission at index ${index} has empty field name`);
      }
      // Check field format (should be ObjectName.FieldName)
      if (perm.field && !perm.field.includes('.')) {
        warnings.push(`Field "${perm.field}" should be in format "ObjectName.FieldName"`);
      }
    });

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Apply changes to the permission set file
   */
  async applyChanges(filePath: string, changes: any): Promise<void> {
    const xmlContent = this.generateXML(changes);

    try {
      fs.writeFileSync(filePath, xmlContent, 'utf-8');
    } catch (error) {
      throw new Error(`Failed to write permission set file: ${error}`);
    }
  }

  /**
   * Generate XML from PermissionSet data
   * Adapted from PermissionSetWriter
   */
  private generateXML(permSet: PermissionSetMetadata): string {
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<PermissionSet xmlns="http://soap.sforce.com/2006/04/metadata">\n';

    // Add description if present
    if (permSet.description) {
      xml += `    <description>${this.escapeXml(permSet.description)}</description>\n`;
    }

    // Add label
    xml += `    <label>${this.escapeXml(permSet.label)}</label>\n`;

    // Add license if present
    if (permSet.license) {
      xml += `    <license>${this.escapeXml(permSet.license)}</license>\n`;
    }

    // Add flow accesses (sorted alphabetically)
    const sortedFlows = [...permSet.flowAccesses].sort((a, b) => a.flow.localeCompare(b.flow));
    sortedFlows.forEach((flow) => {
      xml += '    <flowAccesses>\n';
      xml += `        <enabled>${flow.enabled}</enabled>\n`;
      xml += `        <flow>${this.escapeXml(flow.flow)}</flow>\n`;
      xml += '    </flowAccesses>\n';
    });

    // Add object permissions (sorted alphabetically)
    const sortedObjectPerms = [...permSet.objectPermissions].sort((a, b) =>
      a.object.localeCompare(b.object)
    );
    sortedObjectPerms.forEach((objPerm) => {
      xml += '    <objectPermissions>\n';
      xml += `        <allowCreate>${objPerm.allowCreate}</allowCreate>\n`;
      xml += `        <allowDelete>${objPerm.allowDelete}</allowDelete>\n`;
      xml += `        <allowEdit>${objPerm.allowEdit}</allowEdit>\n`;
      xml += `        <allowRead>${objPerm.allowRead}</allowRead>\n`;
      xml += `        <modifyAllRecords>${objPerm.modifyAllRecords}</modifyAllRecords>\n`;
      xml += `        <object>${this.escapeXml(objPerm.object)}</object>\n`;
      xml += `        <viewAllRecords>${objPerm.viewAllRecords}</viewAllRecords>\n`;
      xml += '    </objectPermissions>\n';
    });

    // Add field permissions (sorted alphabetically)
    const sortedFieldPerms = [...permSet.fieldPermissions].sort((a, b) =>
      a.field.localeCompare(b.field)
    );
    sortedFieldPerms.forEach((fieldPerm) => {
      xml += '    <fieldPermissions>\n';
      xml += `        <editable>${fieldPerm.editable}</editable>\n`;
      xml += `        <field>${this.escapeXml(fieldPerm.field)}</field>\n`;
      xml += `        <readable>${fieldPerm.readable}</readable>\n`;
      xml += '    </fieldPermissions>\n';
    });

    // Add user permissions (sorted alphabetically)
    const sortedUserPerms = [...permSet.userPermissions].sort((a, b) =>
      a.name.localeCompare(b.name)
    );
    sortedUserPerms.forEach((userPerm) => {
      xml += '    <userPermissions>\n';
      xml += `        <enabled>${userPerm.enabled}</enabled>\n`;
      xml += `        <name>${this.escapeXml(userPerm.name)}</name>\n`;
      xml += '    </userPermissions>\n';
    });

    xml += '</PermissionSet>\n';
    return xml;
  }

  /**
   * Escape XML special characters
   */
  private escapeXml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}
