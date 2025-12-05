/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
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
  IPlatformContext,
  ILogger,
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

  private logger?: ILogger;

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

  async initialize(context: IPlatformContext): Promise<void> {
    // Setup visualizer-specific logger
    this.logger = context.logger.createChild(this.metadata.id);
    this.logger.info('Flow visualizer initialized with interactive diagrams');

    // Pass context to parser and renderer
    (this.parser as any).setPlatformContext(context);
    (this.renderer as any).setPlatformContext(context);
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.metadata.name}`);
  }
}
