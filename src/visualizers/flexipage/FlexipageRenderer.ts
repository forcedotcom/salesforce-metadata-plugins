/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * FlexiPage Renderer
 *
 * Renders Salesforce FlexiPages as responsive HTML layout previews.
 */

import {
  IMetadataRenderer,
  BaseRenderer,
  VisualizationContext,
  RenderOptions,
} from 'salesforce-metadata-visualizer/sdk';
import { SalesforceFlexipage } from './types/FlexipageMetadata';
import * as Handlebars from 'handlebars';
import * as path from 'path';
import * as fs from 'fs';
import * as templateConfigData from './assets/flexipage-templates-config-v2.json';

export class FlexipageRenderer
  extends BaseRenderer<SalesforceFlexipage>
  implements IMetadataRenderer<SalesforceFlexipage>
{
  private currentGridConfig?: Record<string, any>;
  private currentSupportedCodes?: string[];

  constructor() {
    super('FlexipageRenderer');
  }

  async getBodyContent(
    data: SalesforceFlexipage,
    context: VisualizationContext,
    options?: RenderOptions
  ): Promise<string> {
    this.logger.info(`Rendering flexipage: ${data.metadata.label}`);

    const fileName = path.basename(context.filePath);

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

    // Load template
    const templatePath = path.join(__dirname, 'webview', 'template.hbs');
    const templateSource = fs.readFileSync(templatePath, 'utf-8');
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

    return template(model);
  }

  getStyles(): string {
    const stylesPath = path.join(__dirname, 'webview', 'styles.css');
    return fs.readFileSync(stylesPath, 'utf-8');
  }

  getScripts(): string {
    const scriptPath = path.join(__dirname, 'webview', 'script.js');
    const script = fs.readFileSync(scriptPath, 'utf-8');
    const gridConfigJson = JSON.stringify(this.currentGridConfig || {});
    const supportedJson = JSON.stringify(this.currentSupportedCodes || ['Large']);
    const inject = `window.__flexiGridConfig = ${gridConfigJson};\nwindow.__flexiSupportedFormFactors = ${supportedJson};\n`;
    return `${inject}${script}`;
  }

  private escapeHtml(text: string): string {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}
