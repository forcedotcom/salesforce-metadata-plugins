/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * Object Renderer - Renders Salesforce Objects as ERD/Class diagrams
 */

import {
  IMetadataRenderer,
  Logger,
  PluginContext,
  IFileSystem,
} from '@salesforce/metadata-core-sdk';
import { SalesforceObject } from './types/SalesforceObjectMetadata';
import { ERDPanelHelper } from './ERDPanelHelper';
import { ObjectParser } from './ObjectParser';

export class ObjectRenderer implements IMetadataRenderer<SalesforceObject> {
  private erdPanel: ERDPanelHelper;
  private parser: ObjectParser;
  logger: Logger = new Logger('ObjectRenderer');

  constructor(parser: ObjectParser) {
    this.erdPanel = new ERDPanelHelper();
    this.parser = parser;
  }

  /**
   * Render complete HTML document for Object ERD visualization
   */
  async render(data: SalesforceObject, context: PluginContext): Promise<string> {
    this.logger.info(`Rendering object: ${data.name}`);

    // Find all object files in the workspace using platform file system API
    const allObjectFiles = await this.findAllObjectFiles(context);

    let allObjects: SalesforceObject[];

    if (allObjectFiles.length === 0) {
      // Fallback: if we can't find all objects, just show the current one
      this.logger.warn('No object files found in workspace, showing only current object');
      allObjects = [data];
    } else {
      // Parse all object files
      allObjects = await this.parser.parseMultiple(allObjectFiles);

      // Ensure the current object is in the list (in case parsing failed for it)
      if (!allObjects.find((obj) => obj.name === data.name)) {
        allObjects.push(data);
      }

      this.logger.info(`Successfully parsed ${allObjects.length} objects for ERD visualization`);
    }

    const highlightedObject = data.name;

    // Store the data for use by getStyles() and getScripts()
    this.currentObjects = allObjects;
    this.currentHighlightedObject = highlightedObject;

    // Generate body content
    const bodyHtml = this.erdPanel.generateContent(allObjects, highlightedObject);
    const styles = this.erdPanel.getStyles();
    const scripts = this.erdPanel.getScripts(allObjects, highlightedObject);

    // Build complete HTML document
    const html = `<!DOCTYPE html>
                  <html lang="en">
                  <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Object ERD: ${data.name}</title>
                    <style>
                      ${styles}
                    </style>
                  </head>
                  <body>
                    ${bodyHtml}
                    <script src="https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js"></script>
                    <script>
                      ${scripts}
                    </script>
                  </body>
                  </html>`;

    return html;
  }

  /**
   * Find all .object-meta.xml files in the workspace using platform file system API
   */
  private async findAllObjectFiles(context: PluginContext): Promise<string[]> {
    // Get file system from platformData (provided by framework)
    const fileSystem = context.platformData?.fileSystem as IFileSystem | undefined;

    if (!fileSystem) {
      this.logger.warn('No file system available in context, cannot find all objects');
      return [];
    }

    try {
      // Use platform-agnostic file system API to find all .object-meta.xml files
      const pattern = '**/*.object-meta.xml';
      const result = await fileSystem.findFiles(pattern);

      if (!result.success) {
        this.logger.error('Error finding object files:', result.error);
        return [];
      }

      const filePaths = result.data || [];
      this.logger.info(`Found ${filePaths.length} object files in workspace`);

      return filePaths;
    } catch (error) {
      this.logger.error('Error finding object files:', error);
      return [];
    }
  }

  /**
   * Custom render method for multiple objects (for full ERD visualization)
   * This is called when visualizing relationships across multiple object files
   */
  async renderMultiple(objects: SalesforceObject[], highlightedObject?: string): Promise<string> {
    this.logger.info(`Rendering ERD with ${objects.length} objects`);
    return this.erdPanel.generateERDView(objects, highlightedObject);
  }

  // Store current render data for use by getStyles() and getScripts()
  private currentObjects?: SalesforceObject[];
  private currentHighlightedObject?: string;
}
