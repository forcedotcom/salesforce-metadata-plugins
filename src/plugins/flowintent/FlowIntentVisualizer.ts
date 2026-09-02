/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow Intent Visualizer Plugin
 *
 * Renders a typed Flow Jam `IntentFlow` payload as an intent-flow diagram
 * (start → decisions/branches/loops → end, with grouped follow-up actions).
 *
 * Unlike the other plugins, FlowIntent is **payload-only**: it is never selected
 * by file path. The Flow Jam host already holds the structured payload and pushes
 * it in-memory via `sf.metadata.viz.showVisualizerData`, which the framework routes
 * through `getVisualizerPluginById('flowintent')` → `visualizeData(raw, pluginId)` →
 * the parser's `parseContent`. Accordingly the metadata declares honest
 * `filePatterns: []` + `payloadOnly: true` (which exempts it from the framework's
 * non-empty-`filePatterns` requirement), and `canHandle()` always returns `false`.
 * The UI is a Vite-built React app under `ui/` (auto-detected by the framework); there
 * is no `renderer` property.
 */

import {
  IVisualizationPlugin,
  MetadataPluginInfo,
  IPlatformContext,
  ILogger,
} from '@salesforce/metadata-core-sdk';
import { FlowIntentViewData, FLOW_INTENT_PLUGIN_ID } from './types/index.js';
import { FlowIntentParser } from './FlowIntentParser.js';

export class FlowIntentVisualizer implements IVisualizationPlugin<FlowIntentViewData> {
  private readonly pluginMetadata: MetadataPluginInfo = {
    id: FLOW_INTENT_PLUGIN_ID,
    name: 'Flow Intent Visualizer',
    displayName: 'Flow Intent (Pilot)',
    description:
      'Interactive diagram of a Flow Jam intent payload (pushed in-memory, not read from disk)',
    author: 'Agentic Flow Authoring Team',
    filePatterns: [],
    defaultEnabled: false,
    payloadOnly: true,
    priority: 10,
  };

  readonly parser: FlowIntentParser;

  private logger?: ILogger;

  constructor() {
    this.parser = new FlowIntentParser();
  }

  getMetadataPluginInfo(): MetadataPluginInfo {
    return this.pluginMetadata;
  }

  /**
   * FlowIntent is payload-only — reached only by id via `visualizeData`, never by
   * file path — so this always returns `false` (belt-and-suspenders with
   * `payloadOnly: true`, which already opts the plugin out of file selection).
   */
  canHandle(_filePath: string): boolean {
    return false;
  }

  async initialize(context: IPlatformContext): Promise<void> {
    this.logger = context.logger.createChild(this.getMetadataPluginInfo().id);
    this.logger.info('Flow Intent visualizer initialized');

    this.parser.setPlatformContext(context);
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.getMetadataPluginInfo().name}`);
  }
}
