import * as vscode from 'vscode';
import type { MetadataEditorPlugin } from 'salesforce-metadata-visualizer';
import { FlowMetadataEditor } from './editor';

/**
 * Flow Metadata Editor Plugin
 * 
 * This plugin provides a custom visual editor for Salesforce Flow metadata files
 */
export class FlowEditorPlugin implements MetadataEditorPlugin {
  public readonly id = 'flow';
  public readonly displayName = 'Flow Metadata Editor';
  public readonly filePattern = '*.flow-meta.xml';
  public readonly viewType = 'salesforce.flowEditor';
  public readonly priority = 'default' as const; // Option since flows are complex

  public readonly metadata = {
    version: '1.0.0',
    author: 'Salesforce Automation Team',
    description: 'Visual metadata editor for Salesforce Flows with element visualization and metadata management',
    team: 'Automation Platform',
  };

  /**
   * Register the Flow metadata editor with VS Code
   */
  public register(context: vscode.ExtensionContext): vscode.Disposable {
    const provider = new FlowMetadataEditor();
    const providerRegistration = vscode.window.registerCustomEditorProvider(
      this.viewType,
      provider,
      {
        webviewOptions: {
          retainContextWhenHidden: true,
        },
        supportsMultipleEditorsPerDocument: false,
      }
    );
    return providerRegistration;
  }

  /**
   * Get a provider instance for generic routing
   */
  public getProvider(): vscode.CustomTextEditorProvider {
    return new FlowMetadataEditor();
  }
}

