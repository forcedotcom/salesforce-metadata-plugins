/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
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
import { SalesforceFlexipage } from './types/FlexipageMetadata';
import { FlexipageParser } from './FlexipageParser';
import { FlexipageRenderer } from './FlexipageRenderer';

/**
 * FlexipageVisualizer implementation for Salesforce Lightning Page metadata
 */
export class FlexipageVisualizer extends BaseVisualizer<SalesforceFlexipage> {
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

  constructor() {
    super();
    this.parser = new FlexipageParser();
    this.renderer = new FlexipageRenderer();
  }

  async initialize(context: IPlatformContext): Promise<void> {
    await super.initialize(context);
    this.logger.info('FlexiPage visualizer initialized with responsive preview');
  }

  async handleMessage(message: WebviewMessage): Promise<any> {
    switch (message.command) {
      case 'getFlexipageDetails':
        this.logger.debug('Getting flexipage details:', message.payload);
        return { success: true, details: {} };

      case 'refreshFlexipage':
        this.logger.info('Refreshing flexipage preview');
        return { success: true };

      default:
        return super.handleMessage(message);
    }
  }

  getActions(): VisualizerAction[] {
    return [
      {
        id: 'switchFormFactor',
        label: 'Switch Form Factor',
        icon: 'device-mobile',
        tooltip: 'Switch between Desktop, Tablet, and Mobile views',
        handler: async () => {
          vscode.window.showInformationMessage('Use form factor buttons in the preview!');
        },
      },
    ];
  }
}
