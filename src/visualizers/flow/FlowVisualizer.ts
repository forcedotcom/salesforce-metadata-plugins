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

import * as vscode from 'vscode';
import {
  BaseVisualizer,
  PluginMetadata,
  IMetadataParser,
  IMetadataRenderer,
  WebviewMessage,
  VisualizerAction,
} from 'salesforce-metadata-visualizer/sdk';
import { IPlatformContext } from 'salesforce-metadata-visualizer';
import { SalesforceFlow } from './types/FlowMetadata';
import { FlowParser } from './FlowParser';
import { FlowRenderer } from './FlowRenderer';

/**
 * FlowVisualizer implementation for Salesforce flow metadata
 */
export class FlowVisualizer extends BaseVisualizer<SalesforceFlow> {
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

  constructor() {
    super();
    this.parser = new FlowParser();
    this.renderer = new FlowRenderer();
  }

  async initialize(context: IPlatformContext): Promise<void> {
    await super.initialize(context);
    this.logger.info('Flow visualizer initialized with interactive diagrams');
  }

  async handleMessage(message: WebviewMessage): Promise<any> {
    switch (message.command) {
      case 'getFlowDetails':
        this.logger.debug('Getting flow details:', message.payload);
        return { success: true, details: {} };

      case 'refreshFlow':
        this.logger.info('Refreshing flow diagram');
        return { success: true };

      default:
        return super.handleMessage(message);
    }
  }

  getActions(): VisualizerAction[] {
    return [
      {
        id: 'zoomInFlow',
        label: 'Zoom In',
        icon: 'zoom-in',
        tooltip: 'Zoom in on the flow diagram',
        handler: async () => {
          vscode.window.showInformationMessage('Use zoom controls in the diagram!');
        },
      },
      {
        id: 'zoomOutFlow',
        label: 'Zoom Out',
        icon: 'zoom-out',
        tooltip: 'Zoom out on the flow diagram',
        handler: async () => {
          vscode.window.showInformationMessage('Use zoom controls in the diagram!');
        },
      },
    ];
  }
}
