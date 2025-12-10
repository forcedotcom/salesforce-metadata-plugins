/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Object Renderer - Renders Salesforce Objects as ERD/Class diagrams
 */

import {
  IMetadataRenderer,
  IPlatformContext,
  RenderingResult,
} from '@salesforce/metadata-core-sdk';
import { SalesforceObjectWithWorkspaceContext } from './types/SalesforceObjectMetadata';

export class ObjectRenderer implements IMetadataRenderer<SalesforceObjectWithWorkspaceContext> {
  private platformContext?: IPlatformContext;

  constructor() {
    // No initialization needed - renderer just returns rendering result
  }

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
   *
   * The parser has already attached workspace context (allObjects and highlightedObject)
   * to the data object, so the renderer just needs to return the rendering result.
   */
  async render(
    data: SalesforceObjectWithWorkspaceContext,
    _filePath: string
  ): Promise<RenderingResult> {
    const logger = this.platformContext?.logger.createChild('ObjectRenderer');
    logger?.info(
      `Rendering object: ${data.name} with ${data.allObjects.length} objects in workspace`
    );

    return {
      type: 'react',
    };
  }
}
