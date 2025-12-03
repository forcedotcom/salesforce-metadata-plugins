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
  PluginMetadata,
  IMetadataParser,
  IMetadataRenderer,
  IPlatformContext,
  ILogger,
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

  private logger?: ILogger;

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

  async initialize(context: IPlatformContext): Promise<void> {
    // Setup visualizer-specific logger
    this.logger = context.logger.createChild(this.metadata.id);
    this.logger.info('FlexiPage visualizer initialized with responsive preview');

    // Pass context to parser and renderer
    (this.parser as any).setPlatformContext(context);
    (this.renderer as any).setPlatformContext(context);
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.metadata.name}`);
  }
}
