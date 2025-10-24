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
  RenderOptions,
} from 'salesforce-metadata-visualizer-core/sdk';
import { SalesforceFlow } from './types/FlowMetadata';
import { FlowDiagramGeneratorHelper } from './FlowDiagramGeneratorHelper';
import * as path from 'path';

export class FlowRenderer
  extends BaseRenderer<SalesforceFlow>
  implements IMetadataRenderer<SalesforceFlow>
{
  private diagramGenerator: FlowDiagramGeneratorHelper;
  private currentFlow?: SalesforceFlow;
  private currentFileName?: string;

  constructor() {
    super('FlowRenderer');
    this.diagramGenerator = new FlowDiagramGeneratorHelper();
  }

  async render(
    data: SalesforceFlow,
    context: VisualizationContext,
    options?: RenderOptions
  ): Promise<string> {
    this.logger.info(`Rendering flow: ${data.metadata.label}`);

    // Extract flow file name from context
    const fileName = path.basename(context.filePath);

    // Store for use by getStyles() and getScripts()
    this.currentFlow = data;
    this.currentFileName = fileName;

    // Generate only content (for mode-based rendering)
    const content = this.diagramGenerator.generateContent(data, fileName);

    return content;
  }

  /**
   * Get CSS styles for the visualization
   */
  getStyles(): string {
    return this.diagramGenerator.getStyles();
  }

  /**
   * Get JavaScript for interactivity
   */
  getScripts(): string {
    if (!this.currentFlow) {
      return '';
    }
    return this.diagramGenerator.getScripts(this.currentFlow);
  }
}
