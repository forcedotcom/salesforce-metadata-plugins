/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Agent Script Visualizer Plugin
 *
 * Handles `.agent` text-DSL files and renders the agent as an interactive
 * React Flow overview graph (meta → start_agent → subagents) using the local
 * node components in `ui/graph/components/nodes/`.
 */

import {
  IVisualizationPlugin,
  MetadataPluginInfo,
  IMetadataParser,
  IPlatformContext,
  ILogger,
} from '@salesforce/metadata-core-sdk';
import { AgentScriptData } from './types/AgentScriptData.js';
import { AgentParser } from './AgentParser.js';
import { matchesFilePattern } from '../../shared/utils/patternMatcher.js';

export class AgentVisualizer implements IVisualizationPlugin<AgentScriptData> {
  private readonly pluginMetadata: MetadataPluginInfo = {
    id: 'agent',
    name: 'Salesforce Agent Script Visualizer',
    description: 'Interactive topic graph for AgentScript (.agent) files',
    author: 'Agent Team',
    filePatterns: ['.agent'],
    priority: 10,
  };

  readonly parser: IMetadataParser<AgentScriptData>;

  private logger?: ILogger;

  constructor() {
    this.parser = new AgentParser();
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
    this.logger.info('Agent visualizer initialized');

    (
      this.parser as unknown as { setPlatformContext?(ctx: IPlatformContext): void }
    ).setPlatformContext?.(context);
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.getMetadataPluginInfo().name}`);
  }
}
