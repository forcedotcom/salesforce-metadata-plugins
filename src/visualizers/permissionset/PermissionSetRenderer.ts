import {
  BaseRenderer,
  VisualizationContext,
  RenderOptions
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
    
    // Generate the permission set view HTML
    const html = this.panel.generatePermissionSetView(data, data.filePath);
    
    // Wrap in the standard HTML template
    return this.wrapInHtml(html);
  }

  /**
   * Get custom styles (not needed - styles are embedded in the panel)
   */
  getStyles(): string {
    return '';
  }

  /**
   * Get custom scripts (not needed - scripts are embedded in the panel)
   */
  getScripts(): string {
    return '';
  }
}
