import * as vscode from 'vscode';
import { FlowMetadataParser } from './parser.js';
import { FlowMetadataWriter } from './writer.js';
import type { SalesforceFlow, FlowMetadata } from './types.js';

/**
 * Custom editor provider for Salesforce Flow metadata files
 */
export class FlowMetadataEditor implements vscode.CustomTextEditorProvider {
  private parser: FlowMetadataParser;
  private writer: FlowMetadataWriter;

  constructor() {
    this.parser = new FlowMetadataParser();
    this.writer = new FlowMetadataWriter();
  }

  /**
   * Called when the custom editor is opened
   */
  async resolveCustomTextEditor(
    document: vscode.TextDocument,
    webviewPanel: vscode.WebviewPanel,
    _token: vscode.CancellationToken
  ): Promise<void> {
    // Setup webview options
    webviewPanel.webview.options = {
      enableScripts: true,
    };

    // Parse the flow metadata file
    const flow = this.parser.parseXML(document.getText());

    if (!flow) {
      webviewPanel.webview.html = this.getErrorHtml('Failed to parse Flow metadata file');
      return;
    }

    // Get flow name from file path
    const flowName = this.getFlowName(document.uri.fsPath);

    // Set initial HTML content
    webviewPanel.webview.html = this.getHtmlForWebview(flow, flowName);

    // Handle messages from the webview
    const messageListener = webviewPanel.webview.onDidReceiveMessage(async (message) => {
      switch (message.type) {
        case 'saveMetadata':
          await this.updateDocument(document, message.metadata);
          break;
        case 'info':
          vscode.window.showInformationMessage(message.text);
          break;
      }
    });

    // Update webview when document changes externally
    const changeDocumentSubscription = vscode.workspace.onDidChangeTextDocument((e) => {
      if (e.document.uri.toString() === document.uri.toString()) {
        const updatedFlow = this.parser.parseXML(e.document.getText());
        if (updatedFlow) {
          webviewPanel.webview.postMessage({
            type: 'update',
            flow: updatedFlow,
          });
        }
      }
    });

    // Cleanup
    webviewPanel.onDidDispose(() => {
      messageListener.dispose();
      changeDocumentSubscription.dispose();
    });
  }

  /**
   * Extract flow name from file path
   */
  private getFlowName(filePath: string): string {
    const fileName = filePath.split('/').pop() || '';
    return fileName.replace('.flow-meta.xml', '');
  }

  /**
   * Update the document with new metadata
   */
  private async updateDocument(
    document: vscode.TextDocument,
    metadata: FlowMetadata
  ): Promise<void> {
    try {
      // Parse current flow
      const flow = this.parser.parseXML(document.getText());
      if (!flow) {
        vscode.window.showErrorMessage('Failed to parse current flow');
        return;
      }

      // Update metadata
      flow.metadata = metadata;

      // Generate updated XML (preserving flow elements)
      const xml = this.writer.updateMetadata(flow, document.getText());

      const edit = new vscode.WorkspaceEdit();
      const fullRange = new vscode.Range(
        document.positionAt(0),
        document.positionAt(document.getText().length)
      );

      edit.replace(document.uri, fullRange, xml);

      const success = await vscode.workspace.applyEdit(edit);

      if (success) {
        await document.save();
        vscode.window.showInformationMessage('✅ Flow metadata saved successfully!');
      } else {
        vscode.window.showErrorMessage('❌ Failed to save flow metadata');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error('Error saving flow metadata:', error);
      vscode.window.showErrorMessage(`❌ Failed to save: ${errorMessage}`);
    }
  }

  /**
   * Generate HTML for the webview
   */
  private getHtmlForWebview(flow: SalesforceFlow, flowName: string): string {
    const elementsByType = this.groupElementsByType(flow);
    
    return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Flow Metadata Editor</title>
        <style>
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
          }

          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
            padding: 20px;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
            color: #e0e0e0;
            min-height: 100vh;
          }

          .container {
            max-width: 1200px;
            margin: 0 auto;
          }

          .header {
            background: linear-gradient(135deg, rgba(124, 58, 237, 0.1) 0%, rgba(99, 102, 241, 0.1) 100%);
            border: 2px solid rgba(124, 58, 237, 0.3);
            border-radius: 12px;
            padding: 24px;
            margin-bottom: 24px;
          }

          h1 {
            color: #a78bfa;
            font-size: 28px;
            margin-bottom: 8px;
            display: flex;
            align-items: center;
            gap: 12px;
          }

          .flow-name {
            color: #c4b5fd;
            font-weight: 400;
            font-size: 16px;
          }

          .tabs {
            display: flex;
            gap: 8px;
            margin-bottom: 24px;
            background: rgba(0, 0, 0, 0.2);
            padding: 8px;
            border-radius: 12px;
          }

          .tab {
            padding: 12px 24px;
            background: transparent;
            border: 2px solid transparent;
            border-radius: 8px;
            color: #a0a0a0;
            cursor: pointer;
            font-weight: 600;
            transition: all 0.3s ease;
          }

          .tab:hover {
            color: #a78bfa;
            background: rgba(124, 58, 237, 0.1);
          }

          .tab.active {
            background: linear-gradient(135deg, rgba(124, 58, 237, 0.2) 0%, rgba(99, 102, 241, 0.2) 100%);
            border-color: #a78bfa;
            color: #a78bfa;
          }

          .tab-content {
            display: none;
          }

          .tab-content.active {
            display: block;
          }

          .section {
            background: rgba(255, 255, 255, 0.05);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 12px;
            padding: 24px;
            margin-bottom: 20px;
          }

          .section-title {
            color: #a78bfa;
            font-size: 18px;
            margin-bottom: 16px;
            font-weight: 600;
          }

          .form-group {
            margin-bottom: 20px;
          }

          label {
            display: block;
            color: #a0a0a0;
            font-size: 13px;
            margin-bottom: 8px;
            font-weight: 500;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }

          input[type="number"],
          input[type="text"],
          select,
          textarea {
            width: 100%;
            padding: 12px 16px;
            background: rgba(0, 0, 0, 0.3);
            border: 2px solid rgba(255, 255, 255, 0.1);
            border-radius: 8px;
            color: #e0e0e0;
            font-size: 14px;
            transition: all 0.3s ease;
            font-family: inherit;
          }

          textarea {
            min-height: 100px;
            resize: vertical;
          }

          input:focus,
          select:focus,
          textarea:focus {
            outline: none;
            border-color: #a78bfa;
            background: rgba(0, 0, 0, 0.4);
          }

          .save-btn {
            background: linear-gradient(135deg, #a78bfa 0%, #8b5cf6 100%);
            color: #0f3460;
            border: none;
            padding: 16px 32px;
            border-radius: 8px;
            font-size: 16px;
            font-weight: 700;
            cursor: pointer;
            width: 100%;
            transition: all 0.3s ease;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-top: 20px;
          }

          .save-btn:hover {
            transform: translateY(-3px);
            box-shadow: 0 8px 20px rgba(124, 58, 237, 0.4);
          }

          .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 16px;
            margin-bottom: 24px;
          }

          .stat-card {
            background: linear-gradient(135deg, rgba(124, 58, 237, 0.1) 0%, rgba(99, 102, 241, 0.1) 100%);
            border: 1px solid rgba(124, 58, 237, 0.3);
            border-radius: 12px;
            padding: 20px;
            text-align: center;
          }

          .stat-number {
            font-size: 32px;
            font-weight: 700;
            color: #a78bfa;
            margin-bottom: 8px;
          }

          .stat-label {
            color: #a0a0a0;
            font-size: 14px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }

          .element-list {
            display: grid;
            gap: 12px;
          }

          .element-item {
            background: rgba(0, 0, 0, 0.3);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 8px;
            padding: 16px;
          }

          .element-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 8px;
          }

          .element-name {
            color: #a78bfa;
            font-weight: 600;
            font-size: 16px;
          }

          .element-type {
            background: rgba(124, 58, 237, 0.2);
            color: #c4b5fd;
            padding: 4px 12px;
            border-radius: 4px;
            font-size: 12px;
            font-weight: 600;
          }

          .element-label {
            color: #b0b0b0;
            font-size: 14px;
          }

          .empty-state {
            text-align: center;
            padding: 60px 20px;
            color: #606060;
          }

          .empty-state-icon {
            font-size: 48px;
            margin-bottom: 16px;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🔄 Flow Metadata Editor</h1>
            <div class="flow-name">${flowName}</div>
          </div>

          <div class="tabs">
            <button class="tab active" data-tab="metadata">Metadata</button>
            <button class="tab" data-tab="overview">Overview</button>
            <button class="tab" data-tab="elements">Elements</button>
            <button class="tab" data-tab="variables">Variables</button>
          </div>

          <!-- Metadata Tab -->
          <div id="metadata-tab" class="tab-content active">
            <div class="section">
              <h2 class="section-title">Flow Information</h2>
              
              <div class="form-group">
                <label for="label">Label</label>
                <input type="text" id="label" value="${this.escapeHtml(flow.metadata.label)}" />
              </div>

              <div class="form-group">
                <label for="description">Description</label>
                <textarea id="description">${this.escapeHtml(flow.metadata.description || '')}</textarea>
              </div>

              <div class="form-group">
                <label for="apiVersion">API Version</label>
                <input type="text" id="apiVersion" value="${flow.metadata.apiVersion}" />
              </div>

              <div class="form-group">
                <label for="processType">Process Type</label>
                <select id="processType">
                  <option value="Flow" ${flow.metadata.processType === 'Flow' ? 'selected' : ''}>Flow</option>
                  <option value="AutoLaunchedFlow" ${flow.metadata.processType === 'AutoLaunchedFlow' ? 'selected' : ''}>Auto-Launched Flow</option>
                  <option value="Workflow" ${flow.metadata.processType === 'Workflow' ? 'selected' : ''}>Workflow</option>
                  <option value="ActionPlan" ${flow.metadata.processType === 'ActionPlan' ? 'selected' : ''}>Action Plan</option>
                  <option value="JourneyBuilderIntegration" ${flow.metadata.processType === 'JourneyBuilderIntegration' ? 'selected' : ''}>Journey Builder</option>
                </select>
              </div>

              <div class="form-group">
                <label for="status">Status</label>
                <select id="status">
                  <option value="Draft" ${flow.metadata.status === 'Draft' ? 'selected' : ''}>Draft</option>
                  <option value="Active" ${flow.metadata.status === 'Active' ? 'selected' : ''}>Active</option>
                  <option value="Obsolete" ${flow.metadata.status === 'Obsolete' ? 'selected' : ''}>Obsolete</option>
                  <option value="InvalidDraft" ${flow.metadata.status === 'InvalidDraft' ? 'selected' : ''}>Invalid Draft</option>
                </select>
              </div>
            </div>

            <button class="save-btn" onclick="saveMetadata()">💾 Save Metadata</button>
          </div>

          <!-- Overview Tab -->
          <div id="overview-tab" class="tab-content">
            <div class="stats-grid">
              <div class="stat-card">
                <div class="stat-number">${flow.elements.length}</div>
                <div class="stat-label">Total Elements</div>
              </div>
              <div class="stat-card">
                <div class="stat-number">${flow.variables.length}</div>
                <div class="stat-label">Variables</div>
              </div>
              <div class="stat-card">
                <div class="stat-number">${flow.choices.length}</div>
                <div class="stat-label">Choices</div>
              </div>
              <div class="stat-card">
                <div class="stat-number">${flow.metadata.status}</div>
                <div class="stat-label">Status</div>
              </div>
            </div>

            ${this.generateElementTypesSummary(elementsByType)}
          </div>

          <!-- Elements Tab -->
          <div id="elements-tab" class="tab-content">
            ${this.generateElementsList(flow)}
          </div>

          <!-- Variables Tab -->
          <div id="variables-tab" class="tab-content">
            ${this.generateVariablesList(flow)}
          </div>
        </div>

        <script>
          const vscode = acquireVsCodeApi();

          // Tab switching
          document.querySelectorAll('.tab').forEach(tab => {
            tab.addEventListener('click', () => {
              const tabName = tab.dataset.tab;
              
              // Update active tab
              document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
              tab.classList.add('active');
              
              // Update active content
              document.querySelectorAll('.tab-content').forEach(content => {
                content.classList.remove('active');
              });
              document.getElementById(tabName + '-tab').classList.add('active');
            });
          });

          function saveMetadata() {
            const metadata = {
              label: document.getElementById('label').value,
              description: document.getElementById('description').value,
              apiVersion: document.getElementById('apiVersion').value,
              processType: document.getElementById('processType').value,
              status: document.getElementById('status').value,
            };

            vscode.postMessage({
              type: 'saveMetadata',
              metadata: metadata
            });
          }

          // Listen for updates from VS Code
          window.addEventListener('message', (event) => {
            const message = event.data;
            if (message.type === 'update') {
              const flow = message.flow;
              document.getElementById('label').value = flow.metadata.label;
              document.getElementById('description').value = flow.metadata.description || '';
              document.getElementById('apiVersion').value = flow.metadata.apiVersion;
              document.getElementById('processType').value = flow.metadata.processType;
              document.getElementById('status').value = flow.metadata.status;
            }
          });
        </script>
      </body>
      </html>
    `;
  }

  /**
   * Group elements by type for overview
   */
  private groupElementsByType(flow: SalesforceFlow): Record<string, number> {
    const grouped: Record<string, number> = {};
    flow.elements.forEach((element) => {
      grouped[element.type] = (grouped[element.type] || 0) + 1;
    });
    return grouped;
  }

  /**
   * Generate element types summary HTML
   */
  private generateElementTypesSummary(elementsByType: Record<string, number>): string {
    if (Object.keys(elementsByType).length === 0) {
      return '<div class="empty-state"><div class="empty-state-icon">📭</div><div>No elements in this flow</div></div>';
    }

    const items = Object.entries(elementsByType)
      .map(
        ([type, count]) => `
      <div class="stat-card">
        <div class="stat-number">${count}</div>
        <div class="stat-label">${this.formatElementType(type)}</div>
      </div>
    `
      )
      .join('');

    return `
      <div class="section">
        <h2 class="section-title">Elements by Type</h2>
        <div class="stats-grid">${items}</div>
      </div>
    `;
  }

  /**
   * Generate elements list HTML
   */
  private generateElementsList(flow: SalesforceFlow): string {
    if (flow.elements.length === 0) {
      return '<div class="empty-state"><div class="empty-state-icon">📭</div><div>No elements in this flow</div></div>';
    }

    const items = flow.elements
      .map(
        (element) => `
      <div class="element-item">
        <div class="element-header">
          <div class="element-name">${this.escapeHtml(element.name)}</div>
          <div class="element-type">${this.formatElementType(element.type)}</div>
        </div>
        <div class="element-label">${this.escapeHtml(element.label)}</div>
      </div>
    `
      )
      .join('');

    return `
      <div class="section">
        <h2 class="section-title">Flow Elements (${flow.elements.length})</h2>
        <div class="element-list">${items}</div>
      </div>
    `;
  }

  /**
   * Generate variables list HTML
   */
  private generateVariablesList(flow: SalesforceFlow): string {
    if (flow.variables.length === 0) {
      return '<div class="empty-state"><div class="empty-state-icon">📦</div><div>No variables defined</div></div>';
    }

    const items = flow.variables
      .map(
        (variable) => `
      <div class="element-item">
        <div class="element-header">
          <div class="element-name">${this.escapeHtml(variable.name)}</div>
          <div class="element-type">${variable.dataType}</div>
        </div>
        <div class="element-label">
          ${this.escapeHtml(variable.label)}
          ${variable.isInput ? ' • Input' : ''}
          ${variable.isOutput ? ' • Output' : ''}
          ${variable.isCollection ? ' • Collection' : ''}
        </div>
      </div>
    `
      )
      .join('');

    return `
      <div class="section">
        <h2 class="section-title">Variables (${flow.variables.length})</h2>
        <div class="element-list">${items}</div>
      </div>
    `;
  }

  /**
   * Format element type for display
   */
  private formatElementType(type: string): string {
    return type
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (str) => str.toUpperCase())
      .trim();
  }

  /**
   * Escape HTML special characters
   */
  private escapeHtml(text: string): string {
    const div = { textContent: text } as any;
    return div.innerHTML || '';
  }

  /**
   * Generate error HTML
   */
  private getErrorHtml(errorMessage: string): string {
    return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Error</title>
        <style>
          body {
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
            color: #e0e0e0;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            display: flex;
            align-items: center;
            justify-content: center;
            height: 100vh;
            margin: 0;
            padding: 20px;
          }
          .error-container {
            background: rgba(244, 67, 54, 0.1);
            border: 2px solid #f44336;
            border-radius: 12px;
            padding: 30px;
            text-align: center;
            max-width: 500px;
          }
          .error-icon {
            font-size: 48px;
            margin-bottom: 20px;
          }
          h1 {
            color: #f44336;
            margin: 0 0 10px 0;
            font-size: 24px;
          }
          p {
            color: #e0e0e0;
            margin: 0;
            font-size: 16px;
          }
        </style>
      </head>
      <body>
        <div class="error-container">
          <div class="error-icon">⚠️</div>
          <h1>Error</h1>
          <p>${errorMessage}</p>
        </div>
      </body>
      </html>
    `;
  }
}

