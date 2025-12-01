/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * FlexiPage Visualizer Plugin
 *
 * Handles .flexipage-meta.xml files and displays responsive layout previews.
 * Provides visualization of Salesforce Lightning Page layouts including
 * regions, components, and responsive breakpoints.
 *
 * @author FlexiPage Team
 */

import {
  IVisualizationPlugin,
  PluginMetadata,
  IMetadataParser,
  IMetadataRenderer,
  WebviewMessage,
} from '@salesforce/metadata-core-sdk';
import { SalesforceFlexipage } from './types/FlexipageMetadata';
import { FlexipageParser } from './FlexipageParser';
import { FlexipageRenderer } from './FlexipageRenderer';

/**
 * FlexipageVisualizer implementation for Salesforce Lightning Page metadata
 */
export class FlexipageVisualizer implements IVisualizationPlugin<SalesforceFlexipage> {
  readonly metadata: PluginMetadata = {
    id: 'salesforce.flexipage',
    name: 'Salesforce FlexiPage Visualizer',
    version: '1.0.0',
    description: 'Visualize Salesforce FlexiPages with responsive layout preview',
    author: 'FlexiPage Team',
    filePatterns: ['.flexipage-meta.xml'],
    icon: 'layout',
    tags: ['flexipage', 'layout', 'lightning', 'responsive', 'ui'],
  };

  readonly parser: IMetadataParser<SalesforceFlexipage>;
  readonly renderer: IMetadataRenderer<SalesforceFlexipage>;

  private context: any; // IPlatformContext - set during initialize
  private logger: any; // ILogger - set during initialize

  constructor() {
    this.parser = new FlexipageParser();
    this.renderer = new FlexipageRenderer();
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
    this.logger.info('FlexiPage visualizer initialized with responsive preview');
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.metadata.name}`);
  }

  async handleMessage(message: WebviewMessage): Promise<any> {
    switch (message.command) {
      case 'getFlexipageDetails':
        this.logger?.debug('Getting flexipage details:', message.payload);
        return { success: true, details: {} };

      case 'refreshFlexipage':
        this.logger?.info('Refreshing flexipage preview');
        return { success: true };

      default:
        this.logger?.debug(`Received message: ${message.command}`, message.payload);
        return null;
    }
  }
}
