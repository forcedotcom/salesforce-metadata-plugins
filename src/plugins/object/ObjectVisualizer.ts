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
  PluginMetadata,
  IMetadataParser,
  IMetadataRenderer,
  IPlatformContext,
  ILogger,
} from '@salesforce/metadata-core-sdk';
import { SalesforceObjectWithWorkspaceContext } from './types/SalesforceObjectMetadata';
import { ObjectParser } from './ObjectParser';
import { ObjectRenderer } from './ObjectRenderer';

/**
 * ObjectVisualizer implementation for Salesforce object metadata
 */
export class ObjectVisualizer implements IVisualizationPlugin<SalesforceObjectWithWorkspaceContext> {
  readonly metadata: PluginMetadata = {
    id: 'salesforce.object',
    name: 'Salesforce Object Visualizer',
    version: '1.0.0',
    description: 'Visualize Salesforce Objects with ERD and Class diagrams',
    author: 'Object Team',
    filePatterns: ['.object-meta.xml', '.field-meta.xml'],
    icon: 'symbol-class',
    tags: ['object', 'erd', 'datamodel', 'fields', 'relationships'],
  };

  readonly parser: IMetadataParser<SalesforceObjectWithWorkspaceContext>;
  readonly renderer: IMetadataRenderer<SalesforceObjectWithWorkspaceContext>;

  private logger?: ILogger;

  constructor() {
    this.parser = new ObjectParser();
    this.renderer = new ObjectRenderer();
  }

  canHandle(filePath: string): boolean {
    return this.metadata.filePatterns.some((pattern) => {
      if (pattern.startsWith('*')) {
        return filePath.endsWith(pattern.slice(1));
      }
      return filePath === pattern || filePath.endsWith(pattern);
    });
  }

  async initialize(context: IPlatformContext): Promise<void> {
    // Setup visualizer-specific logger
    this.logger = context.logger.createChild(this.metadata.id);
    this.logger.info('Object visualizer initialized');

    // Pass context to parser and renderer
    (this.parser as any).setPlatformContext(context);
    (this.renderer as any).setPlatformContext(context);
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.metadata.name}`);
  }
}
