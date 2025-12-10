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
  ILogger,
  RenderingResult,
} from '@salesforce/metadata-core-sdk';
import { SalesforceObject } from './types/SalesforceObjectMetadata';
import { ObjectVizService } from './services/ObjectVizService';
import { ObjectParser } from './ObjectParser';

export class ObjectRenderer implements IMetadataRenderer<SalesforceObject> {
  private platformContext?: IPlatformContext;
  private erdPanel: ObjectVizService;
  private parser: ObjectParser;

  constructor(parser: ObjectParser) {
    this.erdPanel = new ObjectVizService();
    this.parser = parser;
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
   * Note: ObjectRenderer finds all objects in the workspace for ERD visualization.
   * The framework will pass the parsed data (current object) to React, but we need
   * all objects. We store them here and the framework will pass them via the data structure.
   */
  async render(data: SalesforceObject, _filePath: string): Promise<RenderingResult> {
    if (!this.platformContext) {
      throw new Error('ObjectRenderer not initialized with platform context');
    }

    const logger = this.platformContext.logger.createChild('ObjectRenderer');
    logger.info(`Rendering object: ${data.name}`);

    // Find all object files in the workspace using platform file system API
    const allObjectFiles = await this.findAllObjectFiles(logger);

    let allObjects: SalesforceObject[];

    if (allObjectFiles.length === 0) {
      // Fallback: if we can't find all objects, just show the current one
      logger.warn('No object files found in workspace, showing only current object');
      allObjects = [data];
    } else {
      // Parse all object files
      allObjects = await this.parser.parseMultiple(allObjectFiles);

      // Ensure the current object is in the list (in case parsing failed for it)
      if (!allObjects.find((obj) => obj.name === data.name)) {
        allObjects.push(data);
      }

      logger.info(`Successfully parsed ${allObjects.length} objects for ERD visualization`);
    }

    const highlightedObject = data.name;

    // Attach all objects to the data object so React component can access them
    // The framework passes the parsed data to React, so we modify it here
    // to include all objects needed for ERD visualization
    (data as any).allObjects = allObjects;
    (data as any).highlightedObject = highlightedObject;

    // Store for backward compatibility (if needed)
    this.currentObjects = allObjects;
    this.currentHighlightedObject = highlightedObject;

    // Return RenderingResult with type 'react'
    // Framework will handle HTML generation and pass data (with allObjects attached) to React component
    return {
      type: 'react',
    };
  }

  /**
   * Find all .object-meta.xml files in the workspace using platform file system API
   * Searches only within the workspace folder containing the current file
   */
  private async findAllObjectFiles(logger: ILogger): Promise<string[]> {
    if (!this.platformContext) {
      throw new Error('ObjectRenderer not initialized with platform context');
    }

    try {
      const pattern = '**/*.object-meta.xml';
      const result = await this.platformContext.fileSystem.findFiles(pattern);

      if (!result.success) {
        logger.error('Error finding object files:', result.error);
        return [];
      }

      const filePaths = result.data || [];
      logger.info(`Found ${filePaths.length} object files in workspace folder`);

      return filePaths;
    } catch (error) {
      logger.error('Error finding object files:', error);
      return [];
    }
  }

  /**
   * Custom render method for multiple objects (for full ERD visualization)
   * This is called when visualizing relationships across multiple object files
   */
  async renderMultiple(objects: SalesforceObject[], highlightedObject?: string): Promise<string> {
    return this.erdPanel.generateERDView(objects, highlightedObject);
  }

  // Store current render data for use by getStyles() and getScripts()
  private currentObjects?: SalesforceObject[];
  private currentHighlightedObject?: string;
}
