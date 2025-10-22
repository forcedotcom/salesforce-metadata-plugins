/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * Object Visualizer Plugin
 *
 * Handles .object-meta.xml files and displays ERD and Class diagrams.
 * Provides interactive visualization of Salesforce object metadata including
 * fields, relationships, and validation rules.
 *
 * @author Object Team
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
import { SalesforceObject } from './types/SalesforceObjectMetadata';
import { ObjectParser } from './ObjectParser';
import { ObjectRenderer } from './ObjectRenderer';

/**
 * ObjectVisualizer implementation for Salesforce object metadata
 */
export class ObjectVisualizer extends BaseVisualizer<SalesforceObject> {
  readonly metadata: PluginMetadata = {
    id: 'salesforce.object',
    name: 'Salesforce Object Visualizer',
    version: '1.0.0',
    description: 'Visualize Salesforce Objects with ERD and Class diagrams',
    author: 'Object Team',
    filePatterns: ['.object-meta.xml'],
    icon: 'symbol-class',
    tags: ['object', 'erd', 'datamodel', 'fields', 'relationships'],
  };

  readonly parser: IMetadataParser<SalesforceObject>;
  readonly renderer: IMetadataRenderer<SalesforceObject>;

  constructor() {
    super();
    this.parser = new ObjectParser();
    this.renderer = new ObjectRenderer(this.parser as ObjectParser);
  }

  async initialize(context: IPlatformContext): Promise<void> {
    await super.initialize(context);
    this.logger.info('Object visualizer initialized');
  }

  async handleMessage(message: WebviewMessage): Promise<any> {
    switch (message.command) {
      case 'getObjectDetails':
        this.logger.debug('Getting object details:', message.payload);
        // This would return the parsed data for the webview
        return { success: true, details: {} };

      case 'refreshERD':
        this.logger.info('Refreshing ERD diagram');
        // This would trigger a re-parse and re-render
        return { success: true };

      default:
        return super.handleMessage(message);
    }
  }

  getActions(): VisualizerAction[] {
    return [
      {
        id: 'showERD',
        label: 'Show ERD',
        icon: 'graph',
        tooltip: 'Show Entity Relationship Diagram for this object',
        handler: async () => {
          vscode.window.showInformationMessage('Showing ERD (already visible!)');
        },
      },
      {
        id: 'showClassDiagram',
        label: 'Show Class Diagram',
        icon: 'symbol-class',
        tooltip: 'Show Class Diagram for this object',
        handler: async () => {
          vscode.window.showInformationMessage('Showing Class Diagram (switch using toggle!)');
        },
      },
    ];
  }
}
