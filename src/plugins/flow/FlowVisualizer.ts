/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow Visualizer Plugin
 *
 * Handles `.flow-meta.xml` files and renders the flow as a Flow Builder–style
 * flowchart (start → screens, decisions, record operations, actions, …) with a
 * right-side fault lane, collapsible branches/groups, an element inspector, and
 * a docked Flow Information panel.
 */

import {
  IVisualizationPlugin,
  MetadataPluginInfo,
  IPlatformContext,
  ILogger,
} from '@salesforce/metadata-core-sdk';
import { FlowModel } from './types/FlowData.js';
import { FlowParser } from './FlowParser.js';
import { matchesFilePattern } from '../../shared/utils/patternMatcher.js';

export class FlowVisualizer implements IVisualizationPlugin<FlowModel> {
  private readonly pluginMetadata: MetadataPluginInfo = {
    id: 'flow',
    name: 'Salesforce Flow Visualizer',
    displayName: 'Flow',
    description: 'Interactive diagram of Salesforce Flow (.flow-meta.xml) elements and connectors',
    author: 'Metadata Visualizer Team',
    filePatterns: ['.flow-meta.xml'],
    priority: 10,
  };

  readonly parser: FlowParser;

  private logger?: ILogger;

  constructor() {
    this.parser = new FlowParser();
  }

  getMetadataPluginInfo(): MetadataPluginInfo {
    return this.pluginMetadata;
  }

  canHandle(filePath: string): boolean {
    return this.getMetadataPluginInfo().filePatterns.some((pattern: string) =>
      matchesFilePattern(filePath, pattern)
    );
  }

  async initialize(context: IPlatformContext): Promise<void> {
    this.logger = context.logger.createChild(this.getMetadataPluginInfo().id);
    this.logger.info('Flow visualizer initialized');

    this.parser.setPlatformContext(context);
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.getMetadataPluginInfo().name}`);
  }
}
