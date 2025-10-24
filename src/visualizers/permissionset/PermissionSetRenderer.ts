/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/
import {
  BaseRenderer,
  VisualizationContext,
  RenderOptions,
  VisualizerActionConfig,
} from 'salesforce-metadata-visualizer/sdk';
import { PermissionSetMetadata, FieldPermission } from './types/PermissionSetMetadata';
import * as Handlebars from 'handlebars';
import * as path from 'path';
import * as fs from 'fs';

/**
 * Renderer for Salesforce permission sets
 *
 * Owned by: PermissionSet Team
 */
export class PermissionSetRenderer extends BaseRenderer<PermissionSetMetadata> {
  private currentData?: PermissionSetMetadata;

  constructor() {
    super('PermissionSetRenderer');
  }

  async buildBodyHtml(
    data: PermissionSetMetadata,
    context: VisualizationContext,
    options?: RenderOptions
  ): Promise<string> {
    this.logger.info(`Rendering permission set: ${data.name}`);

    // Keep current data for scripts
    this.currentData = data;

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

    const templatePath = path.join(__dirname, 'webview', 'template.hbs');
    const templateSource = fs.readFileSync(templatePath, 'utf-8');
    const template = Handlebars.compile(templateSource);

    return template({
      permSet: data,
      totalPermissions,
      fieldGroups,
    });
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

  /**
   * Get CSS styles for the visualization
   */
  buildStyles(): string {
    // Read the external stylesheet
    const stylesPath = path.join(__dirname, 'webview', 'styles.css');
    return fs.readFileSync(stylesPath, 'utf-8');
  }

  /**
   * Get JavaScript for interactivity
   */
  buildScripts(): string {
    if (!this.currentData) {
      return '';
    }
    // Read the external script and inject permission set data
    const scriptPath = path.join(__dirname, 'webview', 'script.js');
    const script = fs.readFileSync(scriptPath, 'utf-8');
    const inject = `window.permissionSet = ${JSON.stringify(this.currentData)};\n`;
    return `${inject}${script}`;
  }

  /**
   * Get actions configuration for header/footer rendering
   *
   * Easy Mode: Full editing capabilities with Save/Reset
   * Pro Code: Read-only view with Validate option
   */
  getActions(data: PermissionSetMetadata, context: VisualizationContext): VisualizerActionConfig {
    return {
      headerActions: [
        {
          id: 'save',
          label: 'Save',
          icon: '💾',
          tooltip: 'Save permission set changes',
          variant: 'primary',
          visibleInModes: ['easyMode'],
          placement: 'header',
          handler: async (ctx: any) => {
            // Post message to webview to trigger save
            ctx.platformData?.panel?.webview.postMessage({ command: 'triggerSave' });
          },
        },
        {
          id: 'reset',
          label: 'Reset',
          icon: '↩️',
          tooltip: 'Reset to last saved state',
          variant: 'secondary',
          visibleInModes: ['easyMode'],
          placement: 'header',
          handler: async (ctx: any) => {
            // Post message to webview to trigger reset
            ctx.platformData?.panel?.webview.postMessage({ command: 'triggerReset' });
          },
        },
      ],
      footerActions: [],
    };
  }
}
