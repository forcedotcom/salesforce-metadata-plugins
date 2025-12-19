/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Object Visualizer Plugin
 *
 * Handles .object-meta.xml files and displays ERD and Class diagrams.
 * Provides interactive visualization of Salesforce object metadata including
 * fields, relationships, and validation rules.
 *
 * @author Object Team
 */

import {
  IVisualizationPlugin,
  MetadataPluginInfo,
  IMetadataParser,
  IPlatformContext,
  ILogger,
} from '@salesforce/metadata-core-sdk';
import { SalesforceObjectWithWorkspaceContext } from './types/SalesforceObjectMetadata.js';
import { ObjectParser } from './ObjectParser.js';

/**
 * ObjectVisualizer implementation for Salesforce object metadata
 */
export class ObjectVisualizer implements IVisualizationPlugin<SalesforceObjectWithWorkspaceContext> {
  private readonly pluginMetadata: MetadataPluginInfo = {
    id: 'object',
    name: 'Salesforce Object Visualizer',
    description: 'Visualize Salesforce Objects with ERD and Class diagrams',
    author: 'Object Team',
    filePatterns: ['.object-meta.xml', '.field-meta.xml'],
  };

  readonly parser: IMetadataParser<SalesforceObjectWithWorkspaceContext>;

  private logger?: ILogger;

  constructor() {
    this.parser = new ObjectParser();
  }

  /**
   * Get plugin metadata information.
   * Framework calls this during plugin registration.
   */
  getMetadataPluginInfo(): MetadataPluginInfo {
    return this.pluginMetadata;
  }

  canHandle(filePath: string): boolean {
    return this.getMetadataPluginInfo().filePatterns.some((pattern: string) => {
      if (pattern.startsWith('*')) {
        return filePath.endsWith(pattern.slice(1));
      }
      return filePath === pattern || filePath.endsWith(pattern);
    });
  }

  async initialize(context: IPlatformContext): Promise<void> {
    // Setup visualizer-specific logger
    this.logger = context.logger.createChild(this.getMetadataPluginInfo().id);
    this.logger.info('Object visualizer initialized');

    // Pass context to parser
    (this.parser as any).setPlatformContext(context);
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.getMetadataPluginInfo().name}`);
  }
}
