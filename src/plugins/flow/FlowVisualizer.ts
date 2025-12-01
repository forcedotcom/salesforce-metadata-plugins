/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * Flow Visualizer Plugin
 *
 * Handles .flow-meta.xml files and displays interactive Mermaid flowcharts.
 * Provides visualization of Salesforce Flow automation logic including
 * elements, connectors, decisions, and assignments.
 *
 * @author Flow Team
 */

import {
  IVisualizationPlugin,
  PluginMetadata,
  IMetadataParser,
  IMetadataRenderer,
  WebviewMessage,
} from '@salesforce/metadata-core-sdk';
import { SalesforceFlow } from './types/FlowMetadata';
import { FlowParser } from './FlowParser';
import { FlowRenderer } from './FlowRenderer';

/**
 * FlowVisualizer implementation for Salesforce flow metadata
 */
export class FlowVisualizer implements IVisualizationPlugin<SalesforceFlow> {
  readonly metadata: PluginMetadata = {
    id: 'salesforce.flow',
    name: 'Salesforce Flow Visualizer',
    version: '1.0.0',
    description: 'Visualize Salesforce Flows with interactive Mermaid diagrams',
    author: 'Flow Team',
    filePatterns: ['.flow-meta.xml'],
    icon: 'symbol-event',
    tags: ['flow', 'automation', 'workflow', 'process'],
  };

  readonly parser: IMetadataParser<SalesforceFlow>;
  readonly renderer: IMetadataRenderer<SalesforceFlow>;

  private context: any; // IPlatformContext - set during initialize
  private logger: any; // ILogger - set during initialize

  constructor() {
    this.parser = new FlowParser();
    this.renderer = new FlowRenderer();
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
    this.logger.info('Flow visualizer initialized with interactive diagrams');
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.metadata.name}`);
  }

  async handleMessage(message: WebviewMessage): Promise<any> {
    switch (message.command) {
      case 'getFlowDetails':
        this.logger?.debug('Getting flow details:', message.payload);
        return { success: true, details: {} };

      case 'refreshFlow':
        this.logger?.info('Refreshing flow diagram');
        return { success: true };

      default:
        this.logger?.debug(`Received message: ${message.command}`, message.payload);
        return null;
    }
  }
}
