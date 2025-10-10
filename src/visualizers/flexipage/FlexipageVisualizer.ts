/**
 * FlexiPage Visualizer Plugin
 * Handles .flexipage-meta.xml files and displays responsive previews
 *
 * Owned by: FlexiPage Team
 * Migrated from existing implementation
 */

import * as vscode from 'vscode';
import {
  BaseVisualizer,
  PluginMetadata,
  IMetadataParser,
  IVisualizationRenderer,
  WebviewMessage,
  VisualizerAction
} from 'salesforce-metadata-visualizer/sdk';
import { SalesforceFlexipage } from './types/FlexipageMetadata';
import { FlexipageParser } from './FlexipageParser';
import { FlexipageRenderer } from './FlexipageRenderer';

/**
 * FlexiPage Visualizer Plugin
 * Handles .flexipage-meta.xml files and displays responsive layout previews
 *
 * Owned by: FlexiPage Team
 * Migrated from existing implementation
 */
export class FlexipageVisualizer extends BaseVisualizer<SalesforceFlexipage> {
  readonly metadata: PluginMetadata = {
    id: 'salesforce.flexipage',
    name: 'Salesforce FlexiPage Visualizer',
    version: '1.0.0',
    description: 'Visualize Salesforce FlexiPages with responsive layout preview',
    author: 'FlexiPage Team',
    filePatterns: ['.flexipage-meta.xml'],
    priority: 125,
    icon: 'layout',
    tags: ['flexipage', 'layout', 'lightning', 'responsive', 'ui']
  };

  readonly parser: IMetadataParser<SalesforceFlexipage>;
  readonly renderer: IVisualizationRenderer<SalesforceFlexipage>;

  constructor() {
    super();
    this.parser = new FlexipageParser();
    this.renderer = new FlexipageRenderer();
  }

  async initialize(context: vscode.ExtensionContext): Promise<void> {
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
        }
      }
    ];
  }
}
