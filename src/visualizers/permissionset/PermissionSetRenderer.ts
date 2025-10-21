/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/
import {
  BaseRenderer,
  VisualizationContext,
  RenderOptions,
} from 'salesforce-metadata-visualizer/sdk';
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
}
