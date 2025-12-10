/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { SalesforceFlow, FlowElement } from '../types/FlowMetadata';

export class FlowDiagramGeneratorService {
  /**
   * Generate Mermaid flowchart diagram from Salesforce Flow
   * @param flow The parsed Salesforce Flow data
   */
  public generateMermaidFlowchart(flow: SalesforceFlow): string {
    let mermaid = 'flowchart TD\n';

    // Define class styles matching legend colors
    mermaid += '    classDef start fill:#10b98120,stroke:#10b981,stroke-width:2px\n';
    mermaid += '    classDef screen fill:#3b82f620,stroke:#3b82f6,stroke-width:2px\n';
    mermaid += '    classDef decision fill:#f59e0b20,stroke:#f59e0b,stroke-width:2px\n';
    mermaid += '    classDef record fill:#8b5cf620,stroke:#8b5cf6,stroke-width:2px\n';
    mermaid += '    classDef assignment fill:#06b6d420,stroke:#06b6d4,stroke-width:2px\n';
    mermaid += '    classDef loop fill:#ec489920,stroke:#ec4899,stroke-width:2px\n';
    mermaid += '    classDef wait fill:#a855f720,stroke:#a855f7,stroke-width:2px\n';
    mermaid += '    classDef apex fill:#ef444420,stroke:#ef4444,stroke-width:2px\n';
    mermaid += '\n';

    // Ensure elements array exists
    const elements = flow?.elements || [];
    if (elements.length === 0) {
      return mermaid + '    Start["No Flow Elements"]\n';
    }

    // Build node map for quick lookup
    const nodeMap = new Map<string, FlowElement>();
    elements.forEach((element) => {
      if (element && element.name) {
        nodeMap.set(element.name, element);
      }
    });

    // Add all nodes with appropriate styling based on type
    elements.forEach((element) => {
      if (!element || !element.name) {
        return;
      }
      const nodeId = this.sanitizeForMermaid(element.name);
      const label = this.escapeLabel(element.label || element.name);
      const nodeClass = this.getNodeClass(element.type);

      // Use {} for decision nodes (diamond shape), [] for other nodes (rectangle)
      if (element.type === 'decision') {
        mermaid += `    ${nodeId}{"${label}"}\n`;
      } else {
        mermaid += `    ${nodeId}["${label}"]\n`;
      }

      // Apply class styling
      if (nodeClass) {
        mermaid += `    class ${nodeId} ${nodeClass}\n`;
      }
    });

    // Add connections/edges
    elements.forEach((element) => {
      if (!element || !element.name) {
        return;
      }
      const fromNodeId = this.sanitizeForMermaid(element.name);

      // Handle connector (main path)
      if (element.connector) {
        const toNodeId = this.sanitizeForMermaid(element.connector);
        mermaid += `    ${fromNodeId} --> ${toNodeId}\n`;
      }

      // Handle decision rules (branches)
      if (element.rules && element.rules.length > 0) {
        element.rules.forEach((rule) => {
          if (rule.connector) {
            const toNodeId = this.sanitizeForMermaid(rule.connector);
            const ruleLabel = this.escapeLabel(rule.label || rule.name);
            mermaid += `    ${fromNodeId} -->|"${ruleLabel}"| ${toNodeId}\n`;
          }
        });
      }

      // Handle default connector for decisions
      if (element.defaultConnector && element.type === 'decision') {
        const toNodeId = this.sanitizeForMermaid(element.defaultConnector);
        mermaid += `    ${fromNodeId} -->|"Default"| ${toNodeId}\n`;
      }
    });

    return mermaid;
  }

  /**
   * Sanitize node name for Mermaid (remove special characters)
   */
  private sanitizeForMermaid(name: string): string {
    return name.replace(/[^a-zA-Z0-9_]/g, '_');
  }

  /**
   * Escape label text for Mermaid (handle quotes and special chars)
   */
  private escapeLabel(label: string): string {
    return label.replace(/"/g, '&quot;').replace(/\n/g, ' ');
  }

  /**
   * Get Mermaid node class name based on element type (for classDef styling)
   */
  private getNodeClass(type: string): string {
    const classes: { [key: string]: string } = {
      start: 'start',
      screen: 'screen',
      decision: 'decision',
      recordCreate: 'record',
      recordUpdate: 'record',
      recordDelete: 'record',
      recordLookup: 'record',
      assignment: 'assignment',
      loop: 'loop',
      wait: 'wait',
      apex: 'apex',
    };

    return classes[type] || '';
  }

  /**
   * Calculate flow statistics
   */
  public calculateStats(flow: SalesforceFlow): {
    screens: number;
    decisions: number;
    operations: number;
    variables: number;
  } {
    const elements = flow?.elements || [];
    const variables = flow?.variables || [];

    const screens = elements.filter((e) => e && e.type === 'screen').length;
    const decisions = elements.filter((e) => e && e.type === 'decision').length;
    const operations = elements.filter(
      (e) =>
        e &&
        (e.type === 'recordCreate' ||
          e.type === 'recordUpdate' ||
          e.type === 'recordDelete' ||
          e.type === 'recordLookup')
    ).length;

    return { screens, decisions, operations, variables: variables.length };
  }
}
