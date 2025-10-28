/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/
import {
  ExternalDependencies,
  IMetadataRenderer,
  Logger,
  VisualizationContext,
  VisualizerActionConfig,
} from 'salesforce-metadata-visualizer-core/sdk';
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
  readonly logger: Logger;
  private currentData?: PermissionSetMetadata;

  constructor() {
    this.logger = new Logger('PermissionSetRenderer');
  }

  getExternalDependencies(): ExternalDependencies {
    return {
      preconnects: [],
      scripts: [],
      stylesheets: [],
    } as ExternalDependencies;
  }

  async buildBodyHtml(data: PermissionSetMetadata, context: VisualizationContext): Promise<string> {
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
    return styles;
  }

  /**
   * Get JavaScript for interactivity
   */
  buildScripts(): string {
    if (!this.currentData) {
      return '';
    }
    const inject = `window.permissionSet = ${JSON.stringify(this.currentData)};\n`;
    return `${inject}${webviewScript}`;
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
