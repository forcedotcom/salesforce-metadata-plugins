/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { useState, useCallback, useEffect } from 'react';
import type { FlowElement } from '../../types/FlowMetadata.js';

interface UseFlowHandlersProps {
  flowElements: FlowElement[];
  onElementSelect?: (element: FlowElement) => void;
}

export function useFlowHandlers({ flowElements, onElementSelect }: UseFlowHandlersProps) {
  const [selectedElement, setSelectedElement] = useState<FlowElement | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1.0);

  const zoomStep = 0.1;
  const minZoom = 0.5;
  const maxZoom = 2.0;

  const handleElementClick = useCallback(
    (elementName: string) => {
      const element = flowElements.find((e) => e.name === elementName);
      if (element) {
        setSelectedElement(element);
        if (onElementSelect) {
          onElementSelect(element);
        }
      }
    },
    [flowElements, onElementSelect]
  );

  const zoomIn = useCallback(() => {
    setZoomLevel((prev) => Math.min(prev + zoomStep, maxZoom));
  }, [maxZoom, zoomStep]);

  const zoomOut = useCallback(() => {
    setZoomLevel((prev) => Math.max(prev - zoomStep, minZoom));
  }, [minZoom, zoomStep]);

  const resetZoom = useCallback(() => {
    setZoomLevel(1.0);
  }, []);

  const closeDetails = useCallback(() => {
    setSelectedElement(null);
  }, []);

  // Apply zoom to diagram container
  useEffect(() => {
    const diagramContainer = document.getElementById('flow-diagram');
    if (diagramContainer) {
      diagramContainer.style.transform = `scale(${zoomLevel})`;
      diagramContainer.style.transformOrigin = 'top left';
    }
  }, [zoomLevel]);

  // Attach click handlers to Mermaid nodes after rendering
  const attachClickHandlers = useCallback(() => {
    const nodes = document.querySelectorAll('.mermaid .node');
    nodes.forEach((node) => {
      node.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const nodeLabel = target.querySelector('.nodeLabel')?.textContent;
        if (nodeLabel) {
          // Find element by label
          const element = flowElements.find((e) => e.label === nodeLabel || e.name === nodeLabel);
          if (element) {
            handleElementClick(element.name);
          }
        }
      });
    });
  }, [flowElements, handleElementClick]);

  return {
    selectedElement,
    zoomLevel,
    zoomIn,
    zoomOut,
    resetZoom,
    closeDetails,
    attachClickHandlers,
  };
}
