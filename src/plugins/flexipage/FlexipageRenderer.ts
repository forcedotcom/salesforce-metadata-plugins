/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * FlexiPage Renderer
 *
 * Renders Salesforce FlexiPages as responsive HTML layout previews.
 */

import {
  IMetadataRenderer,
  IPlatformContext,
  RenderingResult,
} from '@salesforce/metadata-core-sdk';
import { SalesforceFlexipage } from './types/FlexipageMetadata';
import * as Handlebars from 'handlebars';
import * as path from 'path';
import templateSource from './webview/template.hbs?raw';
import styles from './webview/styles.css?raw';
import webviewScript from './webview/script.js?raw';
import * as templateConfigData from './assets/flexipage-templates-config-v2.json';

export class FlexipageRenderer implements IMetadataRenderer<SalesforceFlexipage> {
  private platformContext?: IPlatformContext;
  private currentGridConfig?: Record<string, any>;
  private currentSupportedCodes?: string[];

  /**
   * Set platform context (called by visualizer during initialize)
   */
  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
  }

  /**
   * Render visualization
   *
   * Returns RenderingResult with type 'html' for Handlebars-based rendering.
   */
  async render(data: SalesforceFlexipage, filePath: string): Promise<RenderingResult> {
    if (!this.platformContext) {
      throw new Error('FlexipageRenderer not initialized with platform context');
    }

    // Create child logger for this component
    const logger = this.platformContext.logger.createChild('FlexipageRenderer');
    logger.info(`Rendering flexipage: ${data.metadata.label}`);

    // Get file metadata to extract fileName
    const metadataResult = await this.platformContext.fileSystem.getMetadata(filePath);
    if (!metadataResult.success || !metadataResult.data) {
      logger.warn(`Failed to get file metadata: ${metadataResult.error?.message}`);
      throw new Error(`Failed to get file metadata: ${metadataResult.error?.message}`);
    }
    const fileName = metadataResult.data.fileName;

    // Register helpers
    Handlebars.registerHelper('is', function (a: unknown, b: unknown) {
      return a === b;
    });
    Handlebars.registerHelper('formFactorLabel', function (code: string) {
      return code === 'Large'
        ? 'Desktop'
        : code === 'MediumLandscape'
          ? 'Tablet Landscape'
          : code === 'Medium'
            ? 'Tablet'
            : 'Mobile';
    });

    // Compile template from bundled source
    const template = Handlebars.compile(templateSource);

    // Extract template info from config
    const templateName = (data.metadata as any).template?.name || '';
    const config: any = templateConfigData as any;
    const templateInfo =
      (config?.templates || []).find((t: any) => t.templateName === templateName) || null;

    // Supported form factors
    let supportedCodes: string[] = templateInfo?.supportedFormFactors || ['Large'];
    if (templateInfo?.cssGrid) {
      const order = ['Large', 'MediumLandscape', 'Medium', 'Small'];
      supportedCodes = order.filter((ff) =>
        Object.prototype.hasOwnProperty.call(templateInfo.cssGrid, ff)
      );
      if (supportedCodes.length === 0) {
        supportedCodes = ['Large'];
      }
    }

    // Validation warnings
    const validationWarnings: string[] = [];
    if (!templateInfo) {
      validationWarnings.push('Template configuration not found. Using default layout.');
    } else {
      const validRegionNames: string[] = (templateInfo.regions || []).map((r: any) => r.name);
      for (const region of data.regions) {
        if (!validRegionNames.includes(region.name)) {
          validationWarnings.push(
            `Region "${region.name}" is not defined in template "${templateInfo.templateName}". Valid regions: ${validRegionNames.join(', ')}`
          );
        }
      }
    }

    // Regions (rendered via Handlebars template)
    const regions = data.regions;

    // Counts
    const regionsCount = data.regions.length;
    const componentsCount = data.regions.reduce((n, r) => {
      const compCount = r.componentInstances ? r.componentInstances.length : 0;
      const itemCompCount = r.itemInstances
        ? r.itemInstances.filter((i) => (i as any).componentInstance).length
        : 0;
      return n + compCount + itemCompCount;
    }, 0);

    // Save for script injection
    this.currentGridConfig = templateInfo?.cssGrid || {};
    this.currentSupportedCodes = supportedCodes;

    // Template model
    const model = {
      title: (data.metadata as any).masterLabel || data.metadata.label,
      fileName,
      type: data.metadata.type,
      objectName: (data.metadata as any).sobjectType,
      templateName,
      apiVersion: data.metadata.apiVersion,
      regionsCount,
      componentsCount,
      validationWarnings,
      supportedCodes,
      regions,
    } as any;

    const bodyHtml = template(model);

    // Build scripts with injected config
    const gridConfigJson = JSON.stringify(this.currentGridConfig || {});
    const supportedJson = JSON.stringify(this.currentSupportedCodes || ['Large']);
    const inject = `window.__flexiGridConfig = ${gridConfigJson};\nwindow.__flexiSupportedFormFactors = ${supportedJson};\n`;
    const scripts = `${inject}${webviewScript}`;

    // Build complete HTML document
    const html = `<!DOCTYPE html>
                  <html lang="en">
                  <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>FlexiPage: ${(data.metadata as any).masterLabel || data.metadata.label}</title>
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

    // Return RenderingResult with type 'html'
    // Framework will use its own data, context, and pluginId
    return {
      type: 'html',
      html,
    };
  }
}
