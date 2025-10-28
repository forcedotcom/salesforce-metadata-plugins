/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

import {
  BaseRenderer,
  VisualizationContext,
  ExternalDependencies,
} from 'salesforce-metadata-visualizer-core/sdk';
import { LwcComponent } from '../types/LwcComponent';

/**
 * Renderer for LWC Component previews
 * Generates HTML with an iframe that loads the component from LWR server
 */
export class LwcPreviewRenderer extends BaseRenderer<LwcComponent> {
  private visualizer: any; // Reference to LwcComponentVisualizer for calling preparePreview

  constructor(visualizer?: any) {
    super('LwcPreviewRenderer');
    this.visualizer = visualizer;
  }

  /**
   * Build the body HTML (required by IMetadataRenderer)
   */
  async buildBodyHtml(data: LwcComponent, context: VisualizationContext): Promise<string> {
    // Prepare the preview (start LWR server, sync component) if not already done
    if (this.visualizer && !data.previewUrl) {
      this.logger.info('Preview URL not set, preparing preview...');
      try {
        await this.visualizer.preparePreview(data);
      } catch (error) {
        this.logger.error('Failed to prepare LWC preview', error as Error);
        return `
          <div class="error-container">
            <h3>⚠️ Failed to Start LWC Preview</h3>
            <p>${error instanceof Error ? error.message : 'Unknown error'}</p>
            <p><strong>Component:</strong> ${data.name}</p>
            <p>Check the Output panel (View → Output → select "Salesforce Metadata Visualizer") for detailed logs.</p>
          </div>
        `;
      }
    }

    const { name, previewUrl, metadata } = data;

    return `
  <!-- Toolbar -->
  <div class="toolbar">
    <div class="toolbar-left">
      <div class="component-name">${name}</div>
      <div class="status-badge" id="status-badge">
        <span class="status-indicator"></span>
        <span id="status-text">Initializing</span>
      </div>
    </div>
    <div class="toolbar-right">
      <button class="btn btn-secondary" id="refresh-btn" title="Refresh Preview">
        <span>↻ Refresh</span>
      </button>
      <button class="btn btn-secondary" id="open-browser-btn" title="Open in Browser">
        <span>🔗 Open in Browser</span>
      </button>
    </div>
  </div>

  <!-- Component Info (if metadata exists) -->
  ${
    metadata
      ? `
  <div class="component-info">
    ${metadata.masterLabel ? `<strong>${metadata.masterLabel}</strong> • ` : ''}
    ${metadata.description || 'Lightning Web Component'}
    ${metadata.isExposed ? ' • <em>Exposed</em>' : ''}
  </div>
  `
      : ''
  }

  <!-- Preview Container -->
  <div class="preview-container">
    <div class="loading-overlay" id="loading-overlay">
      <div class="spinner"></div>
      <div class="loading-text">Loading component preview...</div>
    </div>
    
    ${
      previewUrl
        ? `<iframe 
        id="preview-iframe"
        class="preview-iframe" 
        src="${previewUrl}"
        sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups"
      ></iframe>`
        : `<div class="error-message">
        ⚠️ Preview URL not available. Make sure the LWR server is running.
      </div>`
    }
  </div>
    `.trim();
  }

  /**
   * Build CSS styles
   */
  buildStyles(): string {
    return `
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
      background-color: var(--vscode-editor-background);
      color: var(--vscode-editor-foreground);
      height: 100vh;
      display: flex;
      flex-direction: column;
    }

    .toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 16px;
      background-color: var(--vscode-editorGroupHeader-tabsBackground);
      border-bottom: 1px solid var(--vscode-editorGroup-border);
    }

    .toolbar-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .toolbar-right {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .component-name {
      font-size: 14px;
      font-weight: 600;
      color: var(--vscode-foreground);
    }

    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 8px;
      font-size: 11px;
      border-radius: 3px;
      background-color: var(--vscode-badge-background);
      color: var(--vscode-badge-foreground);
    }

    .status-badge.loading {
      background-color: var(--vscode-statusBarItem-warningBackground);
    }

    .status-badge.ready {
      background-color: var(--vscode-statusBarItem-prominentBackground);
    }

    .status-indicator {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background-color: currentColor;
    }

    .btn {
      padding: 4px 12px;
      font-size: 12px;
      border: 1px solid var(--vscode-button-border);
      background-color: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      border-radius: 3px;
      cursor: pointer;
      transition: background-color 0.1s;
    }

    .btn:hover {
      background-color: var(--vscode-button-hoverBackground);
    }

    .btn-secondary {
      background-color: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground);
    }

    .btn-secondary:hover {
      background-color: var(--vscode-button-secondaryHoverBackground);
    }

    .preview-container {
      flex: 1;
      position: relative;
      overflow: hidden;
    }

    .preview-iframe {
      width: 100%;
      height: 100%;
      border: none;
      background-color: #fff;
    }

    .loading-overlay {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background-color: var(--vscode-editor-background);
      z-index: 10;
    }

    .loading-overlay.hidden {
      display: none;
    }

    .spinner {
      width: 40px;
      height: 40px;
      border: 3px solid var(--vscode-progressBar-background);
      border-top-color: var(--vscode-focusBorder);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    .loading-text {
      margin-top: 16px;
      font-size: 14px;
      color: var(--vscode-descriptionForeground);
    }

    .error-message {
      color: var(--vscode-errorForeground);
      padding: 16px;
      text-align: center;
    }

    .component-info {
      padding: 12px 16px;
      background-color: var(--vscode-editorWidget-background);
      border-bottom: 1px solid var(--vscode-editorWidget-border);
      font-size: 12px;
      color: var(--vscode-descriptionForeground);
    }

    .error-container {
      padding: 20px;
      color: var(--vscode-errorForeground);
      background-color: var(--vscode-editor-background);
    }

    .error-container h3 {
      margin-bottom: 12px;
      font-size: 16px;
    }

    .error-container p {
      margin: 8px 0;
      line-height: 1.5;
    }

    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
    `;
  }

  /**
   * Build JavaScript
   */
  buildScripts(): string {
    return `
    const vscode = acquireVsCodeApi();
    const statusBadge = document.getElementById('status-badge');
    const statusText = document.getElementById('status-text');
    const loadingOverlay = document.getElementById('loading-overlay');
    const previewIframe = document.getElementById('preview-iframe');
    const refreshBtn = document.getElementById('refresh-btn');
    const openBrowserBtn = document.getElementById('open-browser-btn');

    // Update status
    function updateStatus(status, message) {
      statusBadge.className = 'status-badge ' + status;
      statusText.textContent = message;
    }

    // Handle iframe load
    if (previewIframe) {
      previewIframe.addEventListener('load', function() {
        loadingOverlay.classList.add('hidden');
        updateStatus('ready', 'Ready');
      });

      previewIframe.addEventListener('error', function() {
        loadingOverlay.classList.add('hidden');
        updateStatus('error', 'Error');
      });
    } else {
      loadingOverlay.classList.add('hidden');
      updateStatus('error', 'No Preview URL');
    }

    // Refresh button
    refreshBtn.addEventListener('click', function() {
      updateStatus('loading', 'Refreshing...');
      loadingOverlay.classList.remove('hidden');
      
      vscode.postMessage({
        command: 'refresh',
        payload: {}
      });
      
      // Reload iframe
      if (previewIframe) {
        previewIframe.src = previewIframe.src;
      }
    });

    // Open in browser button
    openBrowserBtn.addEventListener('click', function() {
      if (previewIframe) {
        vscode.postMessage({
          command: 'openInBrowser',
          payload: { url: previewIframe.src }
        });
      }
    });

    // Handle messages from extension
    window.addEventListener('message', function(event) {
      const message = event.data;
      if (message.command === 'refreshPreview' && previewIframe) {
        updateStatus('loading', 'Refreshing...');
        loadingOverlay.classList.remove('hidden');
        previewIframe.src = previewIframe.src;
      }
    });

    // Initial status
    updateStatus('loading', 'Loading...');
    `;
  }

  /**
   * Get external dependencies (required by IMetadataRenderer)
   */
  getExternalDependencies(): ExternalDependencies {
    return {
      preconnects: [],
      stylesheets: [],
      scripts: [],
    };
  }
}
