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

import { SalesforceFlow } from './types/FlowMetadata';

export class FlowDiagramGeneratorHelper {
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

  getContextForHandlebar(flow: SalesforceFlow, fileName: string) {
    // Generate Mermaid diagram
    const mermaidDiagram = this.generateMermaidDiagram(flow);

    // Prepare context object for the template
    return {
      flowData: flow,
      flowLabel: flow.metadata.label,
      description: flow.metadata.description || null,
      status: flow.metadata.status,
      statusClass: flow.metadata.status.toLowerCase(),
      statusIcon: flow.metadata.status === 'Active' ? '✓' : '○',
      processType: flow.metadata.processType,
      apiVersion: flow.metadata.apiVersion,
      fileName: fileName,
      stats: {
        screens: this.countElementsByType(flow, 'screen'),
        decisions: this.countElementsByType(flow, 'decision'),
        operations: this.countRecordOperations(flow),
        variables: flow.variables.length,
      },
      mermaidDiagram: mermaidDiagram,
    };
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
}
