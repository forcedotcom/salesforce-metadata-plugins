/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * DevOps Center Visualizer Plugin
 *
 * Shows DevOps Center work items as a Kanban board, one column per status, like
 * the board in DevOps Center itself. A payload with `view: 'pipeline'` shows one
 * pipeline's stages instead, like its Pipeline Stages tab. The data comes from
 * the org, not from a file: a host extension fetches a snapshot and pushes it in-memory with
 * `sf.metadata.viz.showVisualizerData`, then pushes changes with
 * `sf.metadata.viz.updateVisualizerData`. So the plugin is payload-only:
 * `filePatterns: []`, `payloadOnly: true`, and `canHandle()` always returns false.
 * Payload plugins stay off until `salesforce.metadataVisualizer.advanced.payloadPlugins`
 * lists this id. The UI is the Vite-built React app under `ui/`.
 */

import {
  IVisualizationPlugin,
  MetadataPluginInfo,
  IPlatformContext,
  ILogger,
} from '@salesforce/metadata-core-sdk';
import { DevOpsCenterViewData, DEVOPS_CENTER_PLUGIN_ID } from './types/index.js';
import { DevOpsCenterParser } from './DevOpsCenterParser.js';

export class DevOpsCenterVisualizer implements IVisualizationPlugin<DevOpsCenterViewData> {
  private readonly pluginMetadata: MetadataPluginInfo = {
    id: DEVOPS_CENTER_PLUGIN_ID,
    name: 'DevOps Center Visualizer',
    displayName: 'DevOps Center',
    description: 'Work items, projects and pipeline stages pushed in-memory by a host extension',
    author: 'DevOps Center Team',
    filePatterns: [],
    defaultEnabled: false,
    payloadOnly: true,
    priority: 10,
  };

  readonly parser: DevOpsCenterParser;

  private logger?: ILogger;

  constructor() {
    this.parser = new DevOpsCenterParser();
  }

  getMetadataPluginInfo(): MetadataPluginInfo {
    return this.pluginMetadata;
  }

  /** Payload-only: reached by id through `visualizeData`, never by file path. */
  canHandle(_filePath: string): boolean {
    return false;
  }

  async initialize(context: IPlatformContext): Promise<void> {
    this.logger = context.logger.createChild(this.getMetadataPluginInfo().id);
    this.logger.info('DevOps Center visualizer initialized');

    this.parser.setPlatformContext(context);
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.getMetadataPluginInfo().name}`);
  }
}
