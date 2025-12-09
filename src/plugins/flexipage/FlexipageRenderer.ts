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

export class FlexipageRenderer implements IMetadataRenderer<SalesforceFlexipage> {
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
  async render(data: SalesforceFlexipage, _filePath: string): Promise<RenderingResult> {
    if (!this.platformContext) {
      throw new Error('FlexipageRenderer not initialized with platform context');
    }

    const logger = this.platformContext.logger.createChild('FlexipageRenderer');
    logger.info(`Rendering flexipage: ${data.metadata.label}`);

    return {
      type: 'react',
    };
  }
}
