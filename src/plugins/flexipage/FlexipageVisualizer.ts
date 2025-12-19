/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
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
  MetadataPluginInfo,
  IMetadataParser,
  IPlatformContext,
  ILogger,
} from '@salesforce/metadata-core-sdk';
import { SalesforceFlexipage } from './types/FlexipageMetadata.js';
import { FlexipageParser } from './FlexipageParser.js';

/**
 * FlexipageVisualizer implementation for Salesforce Lightning Page metadata
 */
export class FlexipageVisualizer implements IVisualizationPlugin<SalesforceFlexipage> {
  private readonly pluginMetadata: MetadataPluginInfo = {
    id: 'flexipage',
    name: 'Salesforce FlexiPage Visualizer',
    description: 'Visualize Salesforce FlexiPages with responsive layout preview',
    author: 'FlexiPage Team',
    filePatterns: ['.flexipage-meta.xml'],
  };

  readonly parser: IMetadataParser<SalesforceFlexipage>;

  private logger?: ILogger;

  constructor() {
    this.parser = new FlexipageParser();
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
    this.logger.info('FlexiPage visualizer initialized with responsive preview');

    // Pass context to parser
    (this.parser as any).setPlatformContext(context);
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.getMetadataPluginInfo().name}`);
  }
}
