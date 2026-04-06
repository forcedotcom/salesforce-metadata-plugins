/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow Visualizer Plugin
 *
 * Handles .flow-meta.xml files and displays interactive Flow diagrams using React Flow.
 * Provides visualization of Salesforce Flow automation logic including nodes,
 * transitions, decisions, and error handling paths.
 *
 * @author Flow Team
 */

import {
  IVisualizationPlugin,
  MetadataPluginInfo,
  IMetadataParser,
  IPlatformContext,
  ILogger,
} from '@salesforce/metadata-core-sdk';
import { FlowMetadata } from './types/FlowMetadata.js';
import { FlowParser } from './FlowParser.js';

/**
 * FlowVisualizer implementation for Salesforce Flow metadata
 */
export class FlowVisualizer implements IVisualizationPlugin<FlowMetadata> {
  private readonly pluginMetadata: MetadataPluginInfo = {
    id: 'flow',
    name: 'Salesforce Flow Visualizer',
    description: 'Interactive visualization of Salesforce Flows using React Flow canvas',
    author: 'Flow Team',
    filePatterns: ['.flow-meta.xml'],
    priority: 5,
  };

  readonly parser: IMetadataParser<FlowMetadata>;

  private logger?: ILogger;

  constructor() {
    this.parser = new FlowParser(this.pluginMetadata);
  }

  /**
   * Get plugin metadata information.
   * Framework calls this during plugin registration.
   */
  getMetadataPluginInfo(): MetadataPluginInfo {
    return this.pluginMetadata;
  }

  /**
   * Check if this plugin can handle the given file
   */
  canHandle(filePath: string): boolean {
    return this.getMetadataPluginInfo().filePatterns.some((pattern: string) => {
      if (pattern.startsWith('*')) {
        return filePath.endsWith(pattern.slice(1));
      }
      return filePath === pattern || filePath.endsWith(pattern);
    });
  }

  /**
   * Initialize the plugin with platform context
   */
  async initialize(context: IPlatformContext): Promise<void> {
    this.logger = context.logger.createChild(this.getMetadataPluginInfo().id);
    this.logger.info('Flow visualizer initialized');

    // Set platform context on the parser
    (this.parser as FlowParser).setPlatformContext(context);
  }

  /**
   * Cleanup when plugin is disposed
   */
  dispose?(): void {
    this.logger?.info(`Disposing ${this.getMetadataPluginInfo().name}`);
  }
}
