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
  VisualizationContext,
  ExternalDependencies,
  Logger,
  VisualizerActionConfig,
} from 'salesforce-metadata-visualizer-core/sdk';
import { SalesforceFlow } from './types/FlowMetadata';
import * as Handlebars from 'handlebars';
import templateSource from './webview/template.hbs?raw';
import styles from './webview/styles.css?raw';
import script from './webview/script.js?raw';

export class FlowRenderer implements IMetadataRenderer<SalesforceFlow> {
  logger: Logger = new Logger('FlowRenderer');

  getActions?(data: SalesforceFlow, context: VisualizationContext): VisualizerActionConfig {
    return {
      headerActions: [],
      footerActions: [],
    };
  }

  buildBodyHtml(data: SalesforceFlow, context: VisualizationContext): Promise<string> {
    // Register Handlebars helper for JSON serialization
    Handlebars.registerHelper('json', function (context) {
      return JSON.stringify(context);
    });

    // Extract flow file name from context
    const fileName = (context.filePath || '').split(/[\\/]/).pop() || '';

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
    return styles;
  }

  /**
   * Get JavaScript for interactivity
   */
  buildScripts(): string {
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
