/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/
import {
  BaseRenderer,
  VisualizationContext,
  RenderOptions,
  VisualizerActionConfig,
} from 'salesforce-metadata-visualizer-core/sdk';
import { PermissionSetMetadata } from './types/PermissionSetMetadata';
import { PermissionSetPanel } from './PermissionSetPanelHelper';

/**
 * Renderer for Salesforce permission sets
 *
 * Owned by: PermissionSet Team
 */
export class PermissionSetRenderer extends BaseRenderer<PermissionSetMetadata> {
  private panel: PermissionSetPanel;
  private currentData?: PermissionSetMetadata;

  constructor() {
    super('PermissionSetRenderer');
    this.panel = new PermissionSetPanel();
  }

  async render(
    data: PermissionSetMetadata,
    context: VisualizationContext,
    options?: RenderOptions
  ): Promise<string> {
    this.logger.info(`Rendering permission set: ${data.name}`);

    // Store for use by getScripts()
    this.currentData = data;

    // Generate only content (for mode-based rendering)
    const content = this.panel.generateContent(data, data.filePath);

    return content;
  }

  /**
   * Get CSS styles for the visualization
   */
  getStyles(): string {
    return this.panel.getStyles();
  }

  /**
   * Get JavaScript for interactivity
   */
  getScripts(): string {
    if (!this.currentData) {
      return '';
    }
    return this.panel.getScripts(this.currentData);
  }

  /**
   * Get actions configuration for header/footer rendering
   *
   * Easy Mode: Full editing capabilities with Save/Reset
   * Pro Code: Read-only view with Validate option
   */
  getActions(data: PermissionSetMetadata, context: VisualizationContext): VisualizerActionConfig {
    return {
      headerActions: [
        {
          id: 'save',
          label: 'Save',
          icon: '💾',
          tooltip: 'Save permission set changes',
          variant: 'primary',
          visibleInModes: ['easyMode'],
          placement: 'header',
          handler: async (ctx: any) => {
            // Post message to webview to trigger save
            ctx.platformData?.panel?.webview.postMessage({ command: 'triggerSave' });
          },
        },
        {
          id: 'reset',
          label: 'Reset',
          icon: '↩️',
          tooltip: 'Reset to last saved state',
          variant: 'secondary',
          visibleInModes: ['easyMode'],
          placement: 'header',
          handler: async (ctx: any) => {
            // Post message to webview to trigger reset
            ctx.platformData?.panel?.webview.postMessage({ command: 'triggerReset' });
          },
        },
      ],
      footerActions: [],
    };
  }
}
