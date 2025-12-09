/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/
import {
  IMetadataRenderer,
  IPlatformContext,
  RenderingResult,
} from '@salesforce/metadata-core-sdk';
import { PermissionSetMetadata } from './types/PermissionSetMetadata';

/**
 * Renderer for Salesforce permission sets
 *
 * Owned by: PermissionSet Team
 *
 * Uses React app for rendering
 */
export class PermissionSetRenderer implements IMetadataRenderer<PermissionSetMetadata> {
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
   * Simple, focused responsibility:
   * - Receives parsed data and file path (framework provides these)
   * - Returns minimal RenderingResult (just type)
   * - Framework handles path resolution and HTML generation
   */
  async render(data: PermissionSetMetadata, _filePath: string): Promise<RenderingResult> {
    if (!this.platformContext) {
      throw new Error('PermissionSetRenderer not initialized with platform context');
    }

    const logger = this.platformContext.logger.createChild('PermissionSetRenderer');
    logger.info(`Rendering permission set: ${data.name}`);

    return {
      type: 'react',
    };
  }
}
