/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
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
} from '@salesforce/metadata-core-sdk';
import { SalesforceObject } from './types/SalesforceObjectMetadata';
import { ObjectParser } from './ObjectParser';
import { ObjectRenderer } from './ObjectRenderer';

/**
 * ObjectVisualizer implementation for Salesforce object metadata
 */
export class ObjectVisualizer implements IVisualizationPlugin<SalesforceObject> {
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

  readonly parser: IMetadataParser<SalesforceObject>;
  readonly renderer: IMetadataRenderer<SalesforceObject>;

  private context: any; // IPlatformContext - set during initialize
  private logger: any; // ILogger - set during initialize

  constructor() {
    this.parser = new ObjectParser();
    this.renderer = new ObjectRenderer(this.parser as ObjectParser);
  }

  canHandle(filePath: string): boolean {
    return this.metadata.filePatterns.some((pattern) => {
      if (pattern.startsWith('*')) {
        return filePath.endsWith(pattern.slice(1));
      }
      return filePath === pattern || filePath.endsWith(pattern);
    });
  }

  async initialize(context: any): Promise<void> {
    this.context = context;
    if (context.logger && context.logger.createChild) {
      this.logger = context.logger.createChild(this.metadata.id);
    } else {
      // Fallback logger if platform logger not available
      this.logger = {
        debug: console.debug.bind(console),
        info: console.info.bind(console),
        warn: console.warn.bind(console),
        error: console.error.bind(console),
        success: console.log.bind(console),
      };
    }
    this.logger.info('Object visualizer initialized');
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.metadata.name}`);
  }
}
