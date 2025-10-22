/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/
import * as vscode from 'vscode';
import {
  BaseVisualizer,
  PluginMetadata,
  IMetadataParser,
  IMetadataRenderer,
  IMetadataEditor,
  WebviewMessage,
  VisualizerAction,
} from 'salesforce-metadata-visualizer/sdk';
import { IPlatformContext } from 'salesforce-metadata-visualizer';
import { PermissionSetParser } from './PermissionSetParser';
import { PermissionSetRenderer } from './PermissionSetRenderer';
import { PermissionSetEditor } from './PermissionSetEditor';
import { PermissionSetMetadata } from './types/PermissionSetMetadata';

/**
 * PermissionSet Visualizer Plugin
 *
 * Handles .permissionset-meta.xml files with visualization and editing capabilities.
 * Provides interactive management of Salesforce permission sets including
 * object permissions, field permissions, user permissions, and access settings.
 *
 * Features: ✅ Visualization + ✅ Editing
 *
 * @author PermissionSet Team
 */
export class PermissionSetVisualizer extends BaseVisualizer<PermissionSetMetadata> {
  readonly metadata: PluginMetadata = {
    id: 'salesforce.permissionset',
    name: 'Salesforce PermissionSet Visualizer',
    version: '1.0.0',
    description: 'Visualize and edit permission sets and access levels',
    author: 'PermissionSet Team',
    filePatterns: ['.permissionset-meta.xml'],
    icon: 'shield',
    tags: ['permissionset', 'security', 'access'],
  };

  readonly parser: IMetadataParser<PermissionSetMetadata>;
  readonly renderer: IMetadataRenderer<PermissionSetMetadata>;
  readonly editor: IMetadataEditor<PermissionSetMetadata>;

  constructor() {
    super();
    this.parser = new PermissionSetParser();
    this.renderer = new PermissionSetRenderer();
    this.editor = new PermissionSetEditor();
  }

  async initialize(context: IPlatformContext): Promise<void> {
    await super.initialize(context);
    this.logger.info('PermissionSet visualizer initialized with editing support');
  }

  async handleMessage(message: WebviewMessage): Promise<any> {
    switch (message.command) {
      case 'savePermissionSet':
        return this.handleSave(message.payload);

      case 'getPermissionSetDetails':
        return this.handleGetDetails(message.payload);

      default:
        return super.handleMessage(message);
    }
  }

  private async handleSave(payload: any): Promise<any> {
    this.logger.info('Saving permission set:', payload.filePath);

    try {
      await this.editor.applyChanges(payload.filePath, payload.data);
      vscode.window.showInformationMessage('✅ Permission set saved successfully');
      return { success: true };
    } catch (error) {
      this.logger.error('Error saving permission set:', error);
      vscode.window.showErrorMessage(`❌ Failed to save permission set: ${error}`);
      return { success: false, error: String(error) };
    }
  }

  private async handleGetDetails(payload: any): Promise<any> {
    this.logger.debug('Getting permission set details:', payload);
    return { success: true, details: {} };
  }

  getActions(): VisualizerAction[] {
    return [
      {
        id: 'edit',
        label: 'Edit Permission Set',
        icon: 'edit',
        tooltip: 'Edit permission set (inline editing in panel)',
        handler: async () => {
          // Editing is handled by the webview panel
          vscode.window.showInformationMessage('Edit mode active - make changes in the panel');
        },
      },
      {
        id: 'validate',
        label: 'Validate Permissions',
        icon: 'check',
        tooltip: 'Validate permission set configuration',
        handler: async () => {
          vscode.window.showInformationMessage('Permission set validation is not yet implemented.');
        },
      },
    ];
  }
}
