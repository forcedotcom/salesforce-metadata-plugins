/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * Flow Diagram Generator Helper
 *
 * Generates Mermaid flowcharts and complete HTML for Flow visualization.
 */

import { SalesforceFlow, FlowElement, FlowRule } from './types/FlowMetadata';
import * as Handlebars from 'handlebars';
import * as fs from 'fs';
import * as path from 'path';

export class FlowDiagramGeneratorHelper {
  /**
   * Resolve path for webview assets (works in both dev and production)
   */
  private resolveWebviewPath(filename: string): string {
    // Try local path first (for development)
    const localPath = path.join(__dirname, 'webview', filename);
    if (fs.existsSync(localPath)) {
      return localPath;
    }

    // Fall back to production path (from dist root)
    const prodPath = path.join(__dirname, 'visualizers', 'flow', 'webview', filename);
    if (fs.existsSync(prodPath)) {
      return prodPath;
    }

    throw new Error(`Could not find webview file: ${filename}`);
  }

  /**
   * Generate Mermaid flowchart diagram
   */
  generateMermaidDiagram(flow: SalesforceFlow): string {
    let diagram = 'flowchart TD\n';

    // Generate nodes for all elements
    flow.elements.forEach((element) => {
      const nodeId = this.sanitizeId(element.name);
      const nodeLabel = this.escapeLabel(element.label);

      // Different shapes for different element types
      switch (element.type) {
        case 'start':
          diagram += `    ${nodeId}([${nodeLabel}])\n`;
          break;
        case 'screen':
          diagram += `    ${nodeId}["  ${nodeLabel}  "]\n`; // Rectangular box with padding
          break;
        case 'decision':
          diagram += `    ${nodeId}{${nodeLabel}}\n`;
          break;
        case 'recordCreate':
          diagram += `    ${nodeId}["📝 Create: ${nodeLabel}"]\n`; // Changed from cylinder to rectangle with icon
          break;
        case 'recordUpdate':
          diagram += `    ${nodeId}["✏️ Update: ${nodeLabel}"]\n`; // Changed from cylinder to rectangle with icon
          break;
        case 'recordLookup':
          diagram += `    ${nodeId}["🔍 Lookup: ${nodeLabel}"]\n`; // Changed from cylinder to rectangle with icon
          break;
        case 'assignment':
          diagram += `    ${nodeId}[==${nodeLabel}==]\n`;
          break;
        default:
          diagram += `    ${nodeId}[${nodeLabel}]\n`;
      }
    });

    diagram += '\n';

    // Generate connections
    flow.elements.forEach((element) => {
      const fromId = this.sanitizeId(element.name);

      if (element.type === 'decision' && element.rules) {
        // Decision with multiple paths
        element.rules.forEach((rule) => {
          if (rule.connector) {
            const toId = this.sanitizeId(rule.connector);
            const ruleLabel = this.escapeLabel(rule.label);
            diagram += `    ${fromId} -->|${ruleLabel}| ${toId}\n`;
          }
        });

        // Default connector
        if (element.defaultConnector) {
          const toId = this.sanitizeId(element.defaultConnector);
          diagram += `    ${fromId} -.->|Default| ${toId}\n`;
        }
      } else if (element.connector) {
        // Simple connector
        const toId = this.sanitizeId(element.connector);
        diagram += `    ${fromId} --> ${toId}\n`;
      }
    });

    // Professional styling - colors will be applied by JavaScript for borders
    diagram += '\n';
    diagram +=
      '    classDef startClass fill:#2d3748,stroke:#10b981,color:#fff,font-weight:600,font-size:15px\n';
    diagram +=
      '    classDef screenClass fill:#2d3748,stroke:#3b82f6,color:#fff,font-weight:600,font-size:15px\n';
    diagram +=
      '    classDef decisionClass fill:#2d3748,stroke:#f59e0b,color:#fff,font-weight:600,font-size:12px\n';
    diagram +=
      '    classDef recordClass fill:#2d3748,stroke:#8b5cf6,color:#fff,font-weight:600,font-size:14px\n';
    diagram +=
      '    classDef assignmentClass fill:#2d3748,stroke:#06b6d4,color:#fff,font-weight:600,font-size:14px\n';

    diagram += '\n';
    diagram += '    linkStyle default stroke:#64748b,fill:none\n';

    diagram += '\n';

    // Apply classes
    flow.elements.forEach((element) => {
      const nodeId = this.sanitizeId(element.name);
      switch (element.type) {
        case 'start':
          diagram += `    class ${nodeId} startClass\n`;
          break;
        case 'screen':
          diagram += `    class ${nodeId} screenClass\n`;
          break;
        case 'decision':
          diagram += `    class ${nodeId} decisionClass\n`;
          break;
        case 'recordCreate':
        case 'recordUpdate':
        case 'recordLookup':
          diagram += `    class ${nodeId} recordClass\n`;
          break;
        case 'assignment':
          diagram += `    class ${nodeId} assignmentClass\n`;
          break;
      }
    });

    return diagram;
  }

  /**
   * Generate complete HTML for flow visualization using Handlebars templates
   */
  generateHTML(flow: SalesforceFlow, flowFileName: string): string {
    // Register Handlebars helper for JSON serialization
    Handlebars.registerHelper('json', function (context) {
      return JSON.stringify(context);
    });

    // Load template files
    const templateSource = fs.readFileSync(this.resolveWebviewPath('template.hbs'), 'utf-8');
    const styles = fs.readFileSync(this.resolveWebviewPath('styles.css'), 'utf-8');
    const script = fs.readFileSync(this.resolveWebviewPath('script.js'), 'utf-8');

    // Compile the template
    const template = Handlebars.compile(templateSource);

    // Generate Mermaid diagram
    const mermaidDiagram = this.generateMermaidDiagram(flow);

    // Prepare context object for the template
    const context = {
      flowData: flow,
      flowLabel: flow.metadata.label,
      description: flow.metadata.description || null,
      status: flow.metadata.status,
      statusClass: flow.metadata.status.toLowerCase(),
      statusIcon: flow.metadata.status === 'Active' ? '✓' : '○',
      processType: flow.metadata.processType,
      apiVersion: flow.metadata.apiVersion,
      fileName: flowFileName,
      stats: {
        screens: this.countElementsByType(flow, 'screen'),
        decisions: this.countElementsByType(flow, 'decision'),
        operations: this.countRecordOperations(flow),
        variables: flow.variables.length,
      },
      mermaidDiagram: mermaidDiagram,
    };

    // Render the template with context
    const bodyContent = template(context);

    // Get external dependencies
    const deps = this.getExternalDependencies();

    // Format preconnects
    const preconnectLinks = deps.preconnects
      .map(
        (pc) => `<link rel="preconnect" href="${pc.href}"${pc.crossorigin ? ' crossorigin' : ''}>`
      )
      .join('\n    ');

    // Format stylesheets
    const stylesheetLinks = deps.stylesheets
      .map((href) => `<link href="${href}" rel="stylesheet">`)
      .join('\n    ');

    // Format scripts
    const scriptTags = deps.scripts.map((src) => `<script src="${src}"></script>`).join('\n    ');

    // Return complete HTML document
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Flow Diagram - ${this.escapeHtml(flowFileName)}</title>
    ${preconnectLinks}
    ${stylesheetLinks}
    ${scriptTags}
    <style>
${styles}
    </style>
</head>
<body>
${bodyContent}
    <script>
${script}
    </script>
</body>
</html>`;
  }

  /**
   * Sanitize node IDs for Mermaid
   */
  private sanitizeId(id: string): string {
    return id.replace(/[^a-zA-Z0-9_]/g, '_');
  }

  /**
   * Escape labels for Mermaid
   */
  private escapeLabel(label: string): string {
    return label.replace(/"/g, '&quot;');
  }

  /**
   * Escape HTML
   */
  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  /**
   * Count elements by type
   */
  private countElementsByType(flow: SalesforceFlow, type: string): number {
    return flow.elements.filter((e) => e.type === type).length;
  }

  /**
   * Count record operations
   */
  private countRecordOperations(flow: SalesforceFlow): number {
    return flow.elements.filter(
      (e) => e.type === 'recordCreate' || e.type === 'recordUpdate' || e.type === 'recordLookup'
    ).length;
  }

  /**
   * Generate only content HTML (for mode-based rendering)
   * This extracts content from the full HTML for use with mode chrome
   */
  generateContent(flow: SalesforceFlow, flowFileName: string): string {
    // For now, use the full HTML and extract body content
    // This is a simpler approach that avoids code duplication
    const fullHTML = this.generateHTML(flow, flowFileName);

    // Extract body content
    const bodyMatch = fullHTML.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    if (bodyMatch && bodyMatch[1]) {
      return bodyMatch[1];
    }

    // Fallback: return full HTML if extraction fails
    return fullHTML;
  }

  /**
   * Get CSS styles (for mode-based rendering)
   */
  getStyles(): string {
    // Read the external stylesheet
    const stylesPath = path.join(__dirname, 'visualizers', 'flow', 'webview', 'styles.css');
    return fs.readFileSync(stylesPath, 'utf-8');
  }

  /**
   * Get JavaScript (for mode-based rendering)
   */
  getScripts(flow: SalesforceFlow): string {
    // Read the external script and inject flow data
    const scriptPath = path.join(__dirname, 'visualizers', 'flow', 'webview', 'script.js');
    const script = fs.readFileSync(scriptPath, 'utf-8');

    // Prepend flow data declaration
    return `const flowData = ${JSON.stringify(flow)};\n\n${script}`;
  }

  /**
   * Get external dependencies (third-party scripts, stylesheets, and preconnects)
   * Returns an object with URLs for each dependency type
   */
  getExternalDependencies(): {
    preconnects: Array<{ href: string; crossorigin?: boolean }>;
    stylesheets: string[];
    scripts: string[];
  } {
    return {
      preconnects: [
        { href: 'https://fonts.googleapis.com' },
        { href: 'https://fonts.gstatic.com', crossorigin: true },
      ],
      stylesheets: [
        'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap',
      ],
      scripts: ['https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js'],
    };
  }
}
