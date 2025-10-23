/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * Flow Renderer
 *
 * Renders Salesforce Flows as interactive Mermaid flowcharts.
 */

import {
  IMetadataRenderer,
  BaseRenderer,
  VisualizationContext,
  ExternalDependencies,
} from 'salesforce-metadata-visualizer/sdk';
import { SalesforceFlow } from './types/FlowMetadata';
import * as Handlebars from 'handlebars';
import * as path from 'path';
import * as fs from 'fs';

export class FlowRenderer
  extends BaseRenderer<SalesforceFlow>
  implements IMetadataRenderer<SalesforceFlow>
{
  constructor() {
    super('FlowRenderer');
  }

  buildBodyHtml(data: SalesforceFlow, context: VisualizationContext): Promise<string> {
    // Register Handlebars helper for JSON serialization
    Handlebars.registerHelper('json', function (context) {
      return JSON.stringify(context);
    });

    // Extract flow file name from context
    const fileName = path.basename(context.filePath);

    // Load template file
    const templateSource = fs.readFileSync(
      path.join(__dirname, 'webview', 'template.hbs'),
      'utf-8'
    );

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
      fileName: fileName,
    };

    // Return the template with context
    return Promise.resolve(template(handlebarsContext));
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
    // Read the external script; flow data is exposed via the template
    const scriptPath = path.join(__dirname, 'webview', 'script.js');
    const script = fs.readFileSync(scriptPath, 'utf-8');
    return script;
  }

  /**
   * Get external dependencies (third-party scripts, stylesheets, and preconnects)
   * Returns an object with URLs for each dependency type
   */
  getExternalDependencies(): ExternalDependencies {
    return {
      preconnects: [
        { href: 'https://fonts.googleapis.com' },
        { href: 'https://fonts.gstatic.com', crossorigin: true },
      ],
      stylesheets: [
        'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap',
      ],
      scripts: ['https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js'],
    };
  }
}
