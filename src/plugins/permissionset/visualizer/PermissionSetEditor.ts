/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/
import * as fs from 'fs';
import {
  IMetadataEditor,
  EditorContext,
  ValidationResult,
  IMetadataParser,
  IMetadataRenderer,
  VisualizationContext,
  DocumentContent,
  EditHistoryEntry,
  Logger,
} from 'salesforce-metadata-visualizer-core/sdk';
import { PermissionSetMetadata } from './types/PermissionSetMetadata';
import { PermissionSetParser } from './PermissionSetParser';
import { PermissionSetRenderer } from './PermissionSetRenderer';

/**
 * PermissionSet Editor
 *
 * Enables interactive editing of Salesforce permission sets.
 * Implements the IMetadataEditor contract to provide editing capabilities.
 *
 * @author PermissionSet Team
 */
export class PermissionSetEditor implements IMetadataEditor<PermissionSetMetadata> {
  readonly parser: IMetadataParser<PermissionSetMetadata>;
  readonly renderer: IMetadataRenderer<PermissionSetMetadata>;
  readonly logger: Logger;

  constructor() {
    this.logger = new Logger('PermissionSetEditor');
    this.parser = new PermissionSetParser();
    this.renderer = new PermissionSetRenderer();
  }

  getEditHistory?(filePath: string): Promise<EditHistoryEntry[]> {
    throw new Error('Method not implemented.');
  }

  /**
   * Check if permission set can be edited
   */
  canEdit(data: PermissionSetMetadata, context: EditorContext): boolean {
    // Permission sets can be edited if the file is writable
    try {
      fs.accessSync(data.filePath, fs.constants.W_OK);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Render editor UI (for now, editing is handled by the webview panel)
   * The PermissionSetPanel already includes edit functionality
   */
  async renderEditor(document: DocumentContent, editorContext: EditorContext): Promise<string> {
    // Editor UI is embedded in the main visualization

    // Parse the permission set metadata file
    const permset = await this.parser.parse(document.filePath);

    if (!permset) {
      throw new Error('Failed to parse Permset metadata file');
    }

    // Create a minimal visualization context
    const context: VisualizationContext = {
      filePath: document.filePath,
      fileName: document.filePath.split('/').pop() || 'permissionset-meta.xml',
      extensionUri: '', // Will be set by platform
      theme: 'dark',
      config: {},
      platformData: {
        mode: 'proCode', // Custom editor uses a simple mode
      },
    };

    // Generate complete HTML for custom editor
    const content = await this.renderer.buildBodyHtml(permset, context);
    const styles = this.renderer.buildStyles ? this.renderer.buildStyles() : '';
    const scripts = this.renderer.buildScripts ? this.renderer.buildScripts() : '';

    // Build complete HTML document
    const completeHTML = `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline';">
          <title>Permission Set Editor - ${permset.name}</title>
          <style>${styles}</style>
        </head>
        <body>
          ${content}
          <script>
            const vscode = acquireVsCodeApi();
            ${scripts}
          </script>
        </body>
      </html>
    `;

    return completeHTML;
  }

  /**
   * Validate changes before applying
   */
  async validateChanges(
    original: PermissionSetMetadata,
    modified: PermissionSetMetadata
  ): Promise<ValidationResult> {
    const errors: any[] = [];
    const warnings: any[] = [];

    // Validate label is not empty
    if (!modified.label || modified.label.trim() === '') {
      errors.push({
        field: 'label',
        message: 'Permission set label cannot be empty',
        severity: 'error',
      });
    }

    // Validate object names in object permissions
    modified.objectPermissions.forEach((perm, index) => {
      if (!perm.object || perm.object.trim() === '') {
        errors.push({
          field: `objectPermissions[${index}].object`,
          message: 'Object name cannot be empty',
          severity: 'error',
        });
      }
    });

    // Validate field names in field permissions
    modified.fieldPermissions.forEach((perm, index) => {
      if (!perm.field || perm.field.trim() === '') {
        errors.push({
          field: `fieldPermissions[${index}].field`,
          message: 'Field name cannot be empty',
          severity: 'error',
        });
      }
      // Check field format (should be ObjectName.FieldName)
      if (perm.field && !perm.field.includes('.')) {
        warnings.push({
          field: `fieldPermissions[${index}].field`,
          message: `Field "${perm.field}" should be in format "ObjectName.FieldName"`,
          severity: 'warning',
        });
      }
    });

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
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
