/**
 * Flow Renderer - Renders Salesforce Flows as Mermaid flowcharts
 * Migrated from salesforce-metadata-visualizer
 */

import {
  IVisualizationRenderer,
  BaseRenderer,
  VisualizationContext,
  RenderOptions
} from 'salesforce-metadata-visualizer/sdk';
import { SalesforceFlow } from './types/FlowMetadata';
import { FlowDiagramGeneratorHelper } from './FlowDiagramGeneratorHelper';
import * as path from 'path';

export class FlowRenderer extends BaseRenderer<SalesforceFlow> implements IVisualizationRenderer<SalesforceFlow> {
  private diagramGenerator: FlowDiagramGeneratorHelper;

  constructor() {
    super('FlowRenderer');
    this.diagramGenerator = new FlowDiagramGeneratorHelper();
  }

  async render(data: SalesforceFlow, context: VisualizationContext, options?: RenderOptions): Promise<string> {
    this.logger.info(`Rendering flow: ${data.metadata.label}`);
    
    // Extract flow file name from context
    const fileName = path.basename(context.filePath);
    
    // Generate complete HTML with Mermaid diagram
    // Note: FlowDiagramGeneratorHelper already generates a complete HTML document
    // so we don't use wrapInHtml here
    const html = this.diagramGenerator.generateHTML(data, fileName);
    
    return html;
  }
}
