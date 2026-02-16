/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { useEffect, useRef } from 'react';
import type { SalesforceFlow, FlowElement } from '../../types/FlowMetadata.js';
import { FlowDiagramGeneratorService } from '../../services/FlowDiagramGeneratorService.js';

/**
 * Get CSS variable value from the document
 */
function getCSSVariable(varName: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
}

/**
 * Create a semi-transparent fill color from a CSS variable
 */
function createFillColor(cssVar: string): string {
  const color = getCSSVariable(cssVar);
  // Use color-mix if supported, otherwise return the color as-is
  return `color-mix(in srgb, ${color} 20%, transparent)`;
}

/**
 * Apply colors to Mermaid nodes based on element type to match legend
 */
function applyNodeColors(elements: FlowElement[]) {
  // Color mapping using design system tokens
  const colorMap: { [key: string]: { fill: string; stroke: string } } = {
    start: {
      fill: createFillColor('--mv-status-positive'),
      stroke: getCSSVariable('--mv-status-positive'),
    },
    screen: { fill: createFillColor('--mv-accent-ui'), stroke: getCSSVariable('--mv-accent-ui') },
    decision: {
      fill: createFillColor('--mv-status-warning'),
      stroke: getCSSVariable('--mv-status-warning'),
    },
    recordCreate: {
      fill: createFillColor('--mv-accent-data'),
      stroke: getCSSVariable('--mv-accent-data'),
    },
    recordUpdate: {
      fill: createFillColor('--mv-accent-data'),
      stroke: getCSSVariable('--mv-accent-data'),
    },
    recordDelete: {
      fill: createFillColor('--mv-accent-data'),
      stroke: getCSSVariable('--mv-accent-data'),
    },
    recordLookup: {
      fill: createFillColor('--mv-accent-data'),
      stroke: getCSSVariable('--mv-accent-data'),
    },
    assignment: {
      fill: createFillColor('--mv-accent-logic'),
      stroke: getCSSVariable('--mv-accent-logic'),
    },
    loop: {
      fill: createFillColor('--mv-accent-system'),
      stroke: getCSSVariable('--mv-accent-system'),
    },
    wait: { fill: createFillColor('--mv-status-info'), stroke: getCSSVariable('--mv-status-info') },
    apex: {
      fill: createFillColor('--mv-status-negative'),
      stroke: getCSSVariable('--mv-status-negative'),
    },
  };

  // Create a map of element labels to types (for matching by label text)
  const labelToTypeMap = new Map<string, string>();
  elements.forEach((element) => {
    if (element && element.label) {
      labelToTypeMap.set(element.label, element.type);
    }
  });

  // Find all Mermaid nodes and apply colors by matching labels
  setTimeout(() => {
    const nodes = document.querySelectorAll('.mermaid .node');
    nodes.forEach((node) => {
      const nodeElement = node as HTMLElement;
      const nodeLabel = nodeElement.querySelector('.nodeLabel');
      if (!nodeLabel) return;

      const labelText = nodeLabel.textContent?.trim();
      if (!labelText) return;

      // Try to find matching element by label
      let elementType: string | undefined;
      for (const [label, type] of labelToTypeMap.entries()) {
        if (label === labelText || labelText.includes(label) || label.includes(labelText)) {
          elementType = type;
          break;
        }
      }

      // Fallback: check node classes for type hints
      if (!elementType) {
        const nodeClasses =
          (nodeElement as unknown as SVGElement).className?.baseVal ||
          (nodeElement.className as string);
        if (typeof nodeClasses === 'string') {
          if (nodeClasses.includes('start')) elementType = 'start';
          else if (nodeClasses.includes('screen')) elementType = 'screen';
          else if (nodeClasses.includes('decision')) elementType = 'decision';
          else if (nodeClasses.includes('record')) elementType = 'recordCreate';
          else if (nodeClasses.includes('assignment')) elementType = 'assignment';
        }
      }

      if (elementType && colorMap[elementType]) {
        const colors = colorMap[elementType];
        const shapes = nodeElement.querySelectorAll('rect, polygon, circle, ellipse, path');
        shapes.forEach((shape) => {
          const svgShape = shape as SVGElement;
          // Only apply if it's a shape that should be colored (not text paths)
          if (svgShape.tagName !== 'path' || svgShape.getAttribute('fill') !== 'none') {
            svgShape.setAttribute('fill', colors.fill);
            svgShape.setAttribute('stroke', colors.stroke);
            svgShape.setAttribute('stroke-width', '2');
          }
        });
      }
    });
  }, 200);
}

interface UseFlowDiagramRendererProps {
  mermaidLoaded: boolean;
  flow: SalesforceFlow;
  onDiagramRendered?: () => void;
}

export function useFlowDiagramRenderer({
  mermaidLoaded,
  flow,
  onDiagramRendered,
}: UseFlowDiagramRendererProps) {
  const diagramRef = useRef<HTMLDivElement>(null);
  const diagramRendered = useRef(false);

  // Initialize diagram generator
  const diagramGeneratorRef = useRef<FlowDiagramGeneratorService | null>(null);
  if (!diagramGeneratorRef.current) {
    diagramGeneratorRef.current = new FlowDiagramGeneratorService();
  }
  const diagramGenerator = diagramGeneratorRef.current;

  useEffect(() => {
    if (!mermaidLoaded || diagramRendered.current) return;

    // Wait for ref to be attached to DOM
    const checkAndRender = () => {
      if (!diagramRef.current) {
        // Retry after a short delay if ref is not ready
        setTimeout(checkAndRender, 100);
        return;
      }

      const renderDiagram = async () => {
        try {
          if (!diagramRef.current) return;

          const flowchart = diagramGenerator.generateMermaidFlowchart(flow);
          if (!flowchart || flowchart.trim().length === 0) {
            console.warn('Empty flowchart generated');
            return;
          }

          diagramRef.current.textContent = flowchart;
          if (window.mermaid) {
            await window.mermaid.run({ nodes: [diagramRef.current] });
          }

          // Apply colors to nodes after rendering to match legend
          applyNodeColors(flow.elements);

          diagramRendered.current = true;
          console.log('✓ Flow diagram rendered');

          if (onDiagramRendered) {
            onDiagramRendered();
          }
        } catch (error) {
          console.error('Error rendering flow diagram:', error);
          // Reset rendered flag on error so it can retry
          diagramRendered.current = false;
        }
      };

      renderDiagram();
    };

    // Small delay to ensure DOM is ready
    setTimeout(checkAndRender, 50);
  }, [mermaidLoaded, flow, diagramGenerator, onDiagramRendered]);

  return {
    diagramRef,
  };
}
