/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useCallback } from 'react';
import type { SalesforceFlow } from '../../../types/FlowMetadata';
import { FlowHeader } from '../FlowHeader/FlowHeader';
import { FlowDiagram } from '../FlowDiagram/FlowDiagram';
import { ZoomControls } from '../ZoomControls/ZoomControls';
import { Legend } from '../Legend/Legend';
import { DetailsPanel } from '../DetailsPanel/DetailsPanel';
import { useMermaid } from '../../hooks/useMermaid';
import { useFlowDiagramRenderer } from '../../hooks/useFlowDiagramRenderer';
import { useFlowHandlers } from '../../hooks/useFlowHandlers';
import './FlowVisualization.css';

interface FlowVisualizationProps {
  data: SalesforceFlow;
  context: {
    filePath: string;
    fileName: string;
  };
}

export default function FlowVisualization({ data, context }: FlowVisualizationProps) {
  const mermaidLoaded = useMermaid();

  // Ensure data has required properties with defaults
  const flowElements = data?.elements || [];
  const flowMetadata = data?.metadata || {
    label: 'Unknown Flow',
    status: 'Unknown',
    processType: 'Unknown',
    apiVersion: 'Unknown',
  };

  const {
    selectedElement,
    zoomLevel,
    zoomIn,
    zoomOut,
    resetZoom,
    closeDetails,
    attachClickHandlers,
  } = useFlowHandlers({
    flowElements,
    onElementSelect: (element) => {
      console.log('[Flow Visualization] Selected element:', element.name);
    },
  });

  const handleDiagramsRendered = useCallback(() => {
    setTimeout(() => {
      attachClickHandlers();
    }, 1000);
  }, [attachClickHandlers]);

  // Create a safe flow object with all required properties
  const safeFlow: SalesforceFlow = {
    metadata: flowMetadata,
    elements: flowElements,
    variables: Array.isArray(data?.variables) ? data.variables : [],
    choices: Array.isArray(data?.choices) ? data.choices : [],
    startElement: data?.startElement,
  };

  const { diagramRef } = useFlowDiagramRenderer({
    mermaidLoaded,
    flow: safeFlow,
    onDiagramRendered: handleDiagramsRendered,
  });

  const handlePanStart = useCallback(() => {
    const container = document.getElementById('diagram-container');
    if (container) {
      container.classList.add('panning');
    }
  }, []);

  const handlePanEnd = useCallback(() => {
    const container = document.getElementById('diagram-container');
    if (container) {
      container.classList.remove('panning');
    }
  }, []);

  return (
    <div id="main-container">
      <FlowHeader flow={safeFlow} fileName={context?.fileName || 'Unknown'} />
      <FlowDiagram
        diagramRef={diagramRef}
        hasSelectedElement={!!selectedElement}
        onPanStart={handlePanStart}
        onPanEnd={handlePanEnd}
      />
      <ZoomControls zoomLevel={zoomLevel} onZoomIn={zoomIn} onZoomOut={zoomOut} onResetZoom={resetZoom} />
      <Legend />
      <DetailsPanel selectedElement={selectedElement} onClose={closeDetails} />
    </div>
  );
}

