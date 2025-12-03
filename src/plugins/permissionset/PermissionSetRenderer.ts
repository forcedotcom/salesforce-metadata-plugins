/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/
import { IMetadataRenderer, IPlatformContext } from '@salesforce/metadata-core-sdk';
import { PermissionSetMetadata, FieldPermission } from './types/PermissionSetMetadata';
import * as Handlebars from 'handlebars';
import templateSource from './webview/template.hbs?raw';
import styles from './webview/styles.css?raw';
import webviewScript from './webview/script.js?raw';

/**
 * Renderer for Salesforce permission sets
 *
 * Owned by: PermissionSet Team
 */
export class PermissionSetRenderer implements IMetadataRenderer<PermissionSetMetadata> {
  private platformContext?: IPlatformContext;

  /**
   * Set platform context (called by visualizer during initialize)
   */
  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
  }

  /**
   * Render complete HTML document for PermissionSet visualization
   */
  async render(data: PermissionSetMetadata, _filePath: string): Promise<string> {
    if (!this.platformContext) {
      throw new Error('PermissionSetRenderer not initialized with platform context');
    }

    // Create child logger for this component
    const logger = this.platformContext.logger.createChild('PermissionSetRenderer');
    logger.info(`Rendering permission set: ${data.name}`);

    // Register Handlebars helper for JSON serialization
    Handlebars.registerHelper('json', function (ctx: unknown) {
      return JSON.stringify(ctx);
    });

    // Build template context
    const totalPermissions =
      data.objectPermissions.length +
      data.fieldPermissions.length +
      data.flowAccesses.length +
      data.userPermissions.length;

    const fieldGroups = this.groupFieldPermissionsForHbs(data.fieldPermissions);

    const template = Handlebars.compile(templateSource);

    const bodyHtml = template({
      permSet: data,
      totalPermissions,
      fieldGroups,
    });

    // Build scripts with injected data
    const inject = `window.permissionSet = ${JSON.stringify(data)};\n`;
    const scripts = `${inject}${webviewScript}`;

    // Build complete HTML document
    const html = `<!DOCTYPE html>
                  <html lang="en">
                  <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Permission Set: ${data.name}</title>
                    <style>
                      ${styles}
                    </style>
                  </head>
                  <body>
                    ${bodyHtml}
                    <script>
                      ${scripts}
                    </script>
                  </body>
                  </html>`;

    return html;
  }

  private groupFieldPermissionsForHbs(
    fields: FieldPermission[]
  ): Array<{ objectName: string; fields: FieldPermission[] }> {
    const grouped = new Map<string, FieldPermission[]>();
    fields.forEach((field) => {
      const objectName = field.objectName || 'Unknown';
      if (!grouped.has(objectName)) {
        grouped.set(objectName, []);
      }
      grouped.get(objectName)!.push(field);
    });

    return Array.from(grouped.entries()).map(([objectName, groupFields]) => ({
      objectName,
      fields: groupFields,
    }));
  }
}
