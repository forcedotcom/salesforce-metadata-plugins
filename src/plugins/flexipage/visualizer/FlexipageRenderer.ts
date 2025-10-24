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
} from 'salesforce-metadata-visualizer-core/sdk';
import { SalesforceFlexipage } from './types/FlexipageMetadata';
import { FlexipagePreviewGeneratorHelper } from './FlexipagePreviewGeneratorHelper';
import * as path from 'path';

export class FlexipageRenderer
  extends BaseRenderer<SalesforceFlexipage>
  implements IMetadataRenderer<SalesforceFlexipage>
{
  private previewGenerator: FlexipagePreviewGeneratorHelper;

  constructor() {
    super('FlexipageRenderer');
    this.previewGenerator = new FlexipagePreviewGeneratorHelper();
  }

  async render(
    data: SalesforceFlexipage,
    context: VisualizationContext,
    options?: RenderOptions
  ): Promise<string> {
    this.logger.info(`Rendering flexipage: ${data.metadata.label}`);

    // Extract file name from context
    const fileName = path.basename(context.filePath);

    // Generate complete HTML preview
    // Note: FlexipagePreviewGeneratorHelper already generates a complete HTML document
    const html = this.previewGenerator.generateHTML(data, fileName);

    return html;
  }
}
