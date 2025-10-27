/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * Object Renderer - Renders Salesforce Objects as ERD/Class diagrams
 */

import * as vscode from 'vscode';
import {
  ExternalDependencies,
  IMetadataRenderer,
  Logger,
  VisualizationContext,
  VisualizerActionConfig,
} from 'salesforce-metadata-visualizer-core/sdk';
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

  buildBodyHtml(data: SalesforceObject, context: VisualizationContext): Promise<string> {
    throw new Error('Method not implemented.');
  }
  getExternalDependencies(): ExternalDependencies {
    throw new Error('Method not implemented.');
  }
  getActions?(data: SalesforceObject, context: VisualizationContext): VisualizerActionConfig {
    throw new Error('Method not implemented.');
  }

  /**
   * Find all .object-meta.xml files in the workspace
   */
  private async findAllObjectFiles(workspaceUri?: string): Promise<string[]> {
    if (!workspaceUri) {
      this.logger.warn('No workspace URI provided, cannot find all objects');
      return [];
    }

    try {
      // Convert string URI to vscode.Uri for VS Code API usage
      const vscodeWorkspaceUri = vscode.Uri.file(workspaceUri);

      // Search for all .object-meta.xml files in the workspace
      const pattern = new vscode.RelativePattern(vscodeWorkspaceUri.fsPath, '**/*.object-meta.xml');
      let files = await vscode.workspace.findFiles(pattern);

      // If no files found with the workspace pattern, try broader searches
      if (files.length === 0) {
        const broaderPattern = new vscode.RelativePattern(
          vscodeWorkspaceUri.fsPath,
          '**/*.object-meta.xml'
        );
        files = await vscode.workspace.findFiles(broaderPattern);

        if (files.length === 0) {
          files = await vscode.workspace.findFiles('**/*.object-meta.xml');
        }
      }

      const filePaths = files.map((uri) => uri.fsPath);
      this.logger.info(`Found ${filePaths.length} object files in workspace`);

      return filePaths;
    } catch (error) {
      this.logger.error('Error finding object files:', error);
      return [];
    }
  }

  async render(data: SalesforceObject, context: VisualizationContext): Promise<string> {
    this.logger.info(`Rendering object: ${data.name}`);

    // Find all object files in the workspace
    const allObjectFiles = await this.findAllObjectFiles(context.workspaceUri);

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

    // Generate only the content (no full HTML document)
    const content = this.erdPanel.generateContent(allObjects, highlightedObject);

    return content;
  }

  /**
   * Get CSS styles for the visualization
   */
  buildStyles(): string {
    return this.erdPanel.getStyles();
  }

  /**
   * Get JavaScript for interactivity
   */
  buildScripts(): string {
    // Use stored data from render()
    return this.erdPanel.getScripts(this.currentObjects || [], this.currentHighlightedObject);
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
