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
  MetadataPluginInfo,
  IMetadataParser,
  IPlatformContext,
  ILogger,
} from '@salesforce/metadata-core-sdk';
import { SalesforceFlow } from './types/FlowMetadata.js';
import { FlowParser } from './FlowParser.js';

/**
 * FlowVisualizer implementation for Salesforce flow metadata
 */
export class FlowVisualizer implements IVisualizationPlugin<SalesforceFlow> {
  private readonly pluginMetadata: MetadataPluginInfo = {
    id: 'flow',
    name: 'Salesforce Flow Visualizer',
    description: 'Visualize Salesforce Flows with interactive Mermaid diagrams',
    author: 'Flow Team',
    filePatterns: ['.flow-meta.xml'],
  };

  readonly parser: IMetadataParser<SalesforceFlow>;

  private logger?: ILogger;
  private debugEnabled = false;

  constructor() {
    this.parser = new FlowParser();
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
    // Example to show the usage of featue-flag/advanced settings. Plugins team
    // can define a key in Users settings.json in "salesforce.metadataVisualizer.advanced" and use it here
    this.debugEnabled = context.pluginSettings?.['flow.debug'] === true;

    if (this.debugEnabled) {
      this.logger.info('Flow visualizer initialized with interactive diagrams');
    }

    // Pass context to parser
    (this.parser as any).setPlatformContext(context);
    (this.parser as any).setDebugEnabled(this.debugEnabled);
  }

  dispose?(): void {
    if (this.debugEnabled) {
      this.logger?.info(`Disposing ${this.getMetadataPluginInfo().name}`);
    }
  }
}
