/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useState, useCallback, useMemo, useRef } from 'react';
import type { SalesforceObject, SalesforceObjectWithWorkspaceContext } from '../../../types/SalesforceObjectMetadata';
import { DiagramGeneratorService } from '../../../services/DiagramGeneratorService';
import { DiagramToggle } from '../DiagramToggle/DiagramToggle';
import { DiagramContainer } from '../DiagramContainer/DiagramContainer';
import { FieldDetailsPanel } from '../FieldDetailsPanel/FieldDetailsPanel';
import { Legend } from '../Legend/Legend';
import { ZoomControls } from '../ZoomControls/ZoomControls';
import { useMermaid } from '../../hooks/useMermaid';
import { useDiagramRenderer } from '../../hooks/useDiagramRenderer';
import { useDiagramHandlers } from '../../hooks/useDiagramHandlers';
import { createObjectDataMap } from '../../utils/objectDataMap';
import { highlightSelectedObject, clearSelectionHighlights } from '../../utils/fieldDetailsHighlight';
import './ObjectVisualization.css';

interface VisualizationProps {
  data: SalesforceObjectWithWorkspaceContext;
  context: {
    filePath: string;
    fileName: string;
  };
}

export default function ObjectVisualization({ data }: VisualizationProps) {
  // Extract allObjects and highlightedObject from data (attached by parser)
  // These are guaranteed to exist since parser always includes workspace context
  const allObjects = data.allObjects;
  const highlightedObject = data.highlightedObject;
  const [diagramType, setDiagramType] = useState<'class' | 'erd'>('class');
  const [selectedObject, setSelectedObject] = useState<SalesforceObject | null>(null);

  // Initialize diagram generator
  const diagramGeneratorRef = useRef<DiagramGeneratorService | null>(null);
  if (!diagramGeneratorRef.current) {
    diagramGeneratorRef.current = new DiagramGeneratorService();
  }
  const diagramGenerator = diagramGeneratorRef.current;

  // Create object data map for lookup
  const objectDataMap = useMemo(
    () => createObjectDataMap(allObjects, diagramGenerator),
    [allObjects, diagramGenerator]
  );

  // Load Mermaid library
  const mermaidLoaded = useMermaid();

  // Handle object selection
  const showFieldDetails = useCallback(
    (objectName: string) => {
      const obj = objectDataMap[objectName];
      if (!obj) {
        // Try case-insensitive lookup
        const lowerName = objectName.toLowerCase();
        const found = Object.keys(objectDataMap).find((key) => key.toLowerCase() === lowerName);
        if (found) {
          setSelectedObject(objectDataMap[found]);
          highlightSelectedObject(objectDataMap[found].name);
          return;
        }
        console.error('[Object Visualization] Object not found:', objectName);
        console.log('[Object Visualization] Available objects:', Object.keys(objectDataMap));
        return;
      }

      console.log('[Object Visualization] Showing field details for:', obj.name);
      setSelectedObject(obj);
      highlightSelectedObject(obj.name);
    },
    [objectDataMap]
  );

  // Attach click handlers and zoom hook
  const {
    attachClickHandlers,
    zoomLevel,
    zoomIn,
    zoomOut,
    resetZoom,
  } = useDiagramHandlers({
    objectDataMap,
    highlightedObject,
    onObjectSelect: showFieldDetails,
  });

  // Handle diagrams rendered callback
  const handleDiagramsRendered = useCallback(() => {
    // Attach click handlers after both diagrams are rendered (wait 1 second)
    setTimeout(() => {
      attachClickHandlers('class');
      attachClickHandlers('erd');
    }, 1000);
  }, [attachClickHandlers]);

  // Render diagrams
  const { classDiagramRef, erdDiagramRef } = useDiagramRenderer({
    mermaidLoaded,
    allObjects,
    highlightedObject,
    onDiagramsRendered: handleDiagramsRendered,
  });

  // Switch diagram type
  const switchDiagram = useCallback(
    (type: 'class' | 'erd') => {
      setDiagramType(type);
      // Re-attach click handlers after switching (wait for diagram to be visible)
      setTimeout(() => {
        attachClickHandlers(type);
      }, 200);
    },
    [attachClickHandlers]
  );

  // Close field details panel
  const closeFieldDetails = useCallback(() => {
    setSelectedObject(null);
    clearSelectionHighlights();
  }, []);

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
      <DiagramToggle diagramType={diagramType} onSwitch={switchDiagram} />

      <DiagramContainer
        diagramType={diagramType}
        hasSelectedObject={!!selectedObject}
        classDiagramRef={classDiagramRef}
        erdDiagramRef={erdDiagramRef}
        onPanStart={handlePanStart}
        onPanEnd={handlePanEnd}
      />

      <ZoomControls
        zoomLevel={zoomLevel}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onResetZoom={resetZoom}
      />

      <FieldDetailsPanel selectedObject={selectedObject} onClose={closeFieldDetails} />

      <Legend diagramType={diagramType} highlightedObject={highlightedObject} />
    </div>
  );
}
