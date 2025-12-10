/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow Renderer
 *
 * Renders Salesforce Flows as interactive Mermaid flowcharts using React.
 */

import {
  IMetadataRenderer,
  IPlatformContext,
  RenderingResult,
} from '@salesforce/metadata-core-sdk';
import { SalesforceFlow } from './types/FlowMetadata';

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
   * Returns RenderingResult with type 'react' for React-based rendering.
   * Framework handles path resolution and HTML generation.
   */
  async render(data: SalesforceFlow, _filePath: string): Promise<RenderingResult> {
    const logger = this.platformContext?.logger.createChild('FlowRenderer');
    logger?.info(`Rendering flow: ${data.metadata.label}`);

    return {
      type: 'react',
    };
  }
}
