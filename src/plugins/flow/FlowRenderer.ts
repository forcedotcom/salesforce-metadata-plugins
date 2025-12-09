/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow Renderer
 *
 * Renders Salesforce Flows as interactive Mermaid flowcharts.
 */

import {
  IMetadataRenderer,
  IPlatformContext,
  RenderingResult,
} from '@salesforce/metadata-core-sdk';
import { SalesforceFlow } from './types/FlowMetadata';
import * as Handlebars from 'handlebars';
import * as path from 'path';
import templateSource from './webview/template.hbs?raw';
import styles from './webview/styles.css?raw';
import script from './webview/script.js?raw';

export class FlowRenderer implements IMetadataRenderer<SalesforceFlow> {
  private platformContext?: IPlatformContext;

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
   * Framework processes this to generate final HTML.
   */
  async render(data: SalesforceFlow, filePath: string): Promise<RenderingResult> {
    if (!this.platformContext) {
      throw new Error('FlowRenderer not initialized with platform context');
    }

    const logger = this.platformContext.logger.createChild('FlowRenderer');
    logger.info(`Rendering flow: ${data.metadata.label}`);

    // Get file metadata to extract fileName
    const metadataResult = await this.platformContext.fileSystem.getMetadata(filePath);
    if (!metadataResult.success || !metadataResult.data) {
      logger.warn(`Failed to get file metadata: ${metadataResult.error?.message}`);
      throw new Error(`Failed to get file metadata: ${metadataResult.error?.message}`);
    }
    const fileName = metadataResult.data.fileName;

    // Register Handlebars helper for JSON serialization
    Handlebars.registerHelper('json', function (context) {
      return JSON.stringify(context);
    });

    // Compile the template
    const template = Handlebars.compile(templateSource);

    // Build minimal context; diagram and stats will be computed client-side
    const handlebarsContext = {
      flowData: data,
      flowLabel: data.metadata.label,
      description: data.metadata.description || null,
      status: data.metadata.status,
      statusClass: (data.metadata.status || '').toLowerCase(),
      statusIcon: data.metadata.status === 'Active' ? '✓' : '○',
      processType: data.metadata.processType,
      apiVersion: data.metadata.apiVersion,
      fileName,
    };

    // Build body HTML from template
    const bodyHtml = template(handlebarsContext);

    // Build complete HTML document
    const html = `<!DOCTYPE html>
                  <html lang="en">
                  <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Flow: ${data.metadata.label || fileName}</title>
                    <link rel="preconnect" href="https://fonts.googleapis.com">
                    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
                    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
                    <style>
                      ${styles}
                    </style>
                  </head>
                  <body>
                    ${bodyHtml}
                    <script src="https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js"></script>
                    <script>
                      ${script}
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
