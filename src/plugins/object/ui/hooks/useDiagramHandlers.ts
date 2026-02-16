/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { useCallback, useEffect, useRef, useState } from 'react';
import type { SalesforceObject } from '../../types/SalesforceObjectMetadata.js';
import { colorTokens, resolveTokens } from '@salesforce/metadata-core-sdk/design-system';

interface UseDiagramHandlersProps {
  objectDataMap: { [key: string]: SalesforceObject };
  highlightedObject: string;
  onObjectSelect: (objectName: string) => void;
}

const ZOOM_STEP = 0.1;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.0;

export function useDiagramHandlers({
  objectDataMap,
  highlightedObject,
  onObjectSelect,
}: UseDiagramHandlersProps) {
  const [zoomLevel, setZoomLevel] = useState(1.0);
  const clickHandlerAttached = useRef<{ class: boolean; erd: boolean }>({
    class: false,
    erd: false,
  });

  const zoomIn = useCallback(() => {
    setZoomLevel((prev) => Math.min(prev + ZOOM_STEP, MAX_ZOOM));
  }, []);

  const zoomOut = useCallback(() => {
    setZoomLevel((prev) => Math.max(prev - ZOOM_STEP, MIN_ZOOM));
  }, []);

  const resetZoom = useCallback(() => {
    setZoomLevel(1.0);
  }, []);

  // Apply zoom to both diagram containers
  useEffect(() => {
    const classDiagram = document.getElementById('class-diagram');
    const erdDiagram = document.getElementById('erd-diagram');
    if (classDiagram) {
      classDiagram.style.transform = `scale(${zoomLevel})`;
      classDiagram.style.transformOrigin = 'top left';
    }
    if (erdDiagram) {
      erdDiagram.style.transform = `scale(${zoomLevel})`;
      erdDiagram.style.transformOrigin = 'top left';
    }
  }, [zoomLevel]);

  const attachClickHandlers = useCallback(
    (diagramType: 'class' | 'erd') => {
      const diagramId = diagramType === 'class' ? 'class-diagram' : 'erd-diagram';
      const diagramElement = document.getElementById(diagramId);
      if (!diagramElement) {
        console.warn(`[Object Visualization] Diagram element not found: ${diagramId}`);
        return;
      }

      // Only attach handler once per diagram type
      if (clickHandlerAttached.current[diagramType]) {
        return;
      }

      if (diagramType === 'erd') {
        attachERDHandlers(diagramElement, objectDataMap, highlightedObject, onObjectSelect);
        clickHandlerAttached.current[diagramType] = true;
      } else {
        attachClassDiagramHandlers(
          diagramElement,
          objectDataMap,
          highlightedObject,
          onObjectSelect
        );
        clickHandlerAttached.current[diagramType] = true;
      }
    },
    [objectDataMap, highlightedObject, onObjectSelect]
  );

  return {
    attachClickHandlers,
    zoomLevel,
    zoomIn,
    zoomOut,
    resetZoom,
  };
}

function attachERDHandlers(
  diagramElement: HTMLElement,
  objectDataMap: { [key: string]: SalesforceObject },
  highlightedObject: string,
  onObjectSelect: (objectName: string) => void
) {
  const entityGroups = diagramElement.querySelectorAll('[id*="entity-"]');
  console.log(`[Object Visualization] Found ${entityGroups.length} entity groups for ERD`);

  entityGroups.forEach((entityGroup) => {
    const id = entityGroup.getAttribute('id') || '';
    if (!id.includes('entity-')) return;

    const match = id.match(/entity-([^-]+)/);
    if (!match) return;

    const extracted = match[1];
    const entityName = findObjectName(extracted, objectDataMap);

    if (!entityName) {
      console.warn(`[Object Visualization] No match found for entity: ${extracted}`);
      return;
    }

    const entityBox = entityGroup.querySelector('.er.entityBox');
    if (!entityBox) return;

    // Apply highlighting if this is the current object
    if (highlightedObject && entityName) {
      const isCurrentObject =
        entityName === highlightedObject ||
        entityName.toLowerCase() === highlightedObject.toLowerCase();

      if (isCurrentObject) {
        console.log(
          `[Object Visualization] ✓ Highlighting current object on load: ${entityName}, ID: ${id}, highlightedObject: ${highlightedObject}`
        );
        highlightElement(entityBox as HTMLElement, 'current');
      }
    }

    // Make clickable
    (entityBox as HTMLElement).style.cursor = 'pointer';
    (entityGroup as HTMLElement).style.cursor = 'pointer';

    // Add click handlers
    const clickHandler = (e: Event) => {
      e.stopPropagation();
      console.log('🖱️ Clicked ERD entity:', entityName);
      onObjectSelect(entityName);
    };

    entityBox.addEventListener('click', clickHandler);
    entityGroup.addEventListener('click', clickHandler);
  });
}

function attachClassDiagramHandlers(
  diagramElement: HTMLElement,
  objectDataMap: { [key: string]: SalesforceObject },
  highlightedObject: string,
  onObjectSelect: (objectName: string) => void
) {
  const svg = diagramElement.querySelector('svg');
  if (!svg) {
    console.warn(`[Object Visualization] SVG not found in Class Diagram`);
    return;
  }

  let classElements = svg.querySelectorAll('g.classGroup');
  if (classElements.length === 0) {
    classElements = svg.querySelectorAll('g[id*="classId"]');
  }
  if (classElements.length === 0) {
    classElements = svg.querySelectorAll('g[id^="classId"]');
  }

  if (classElements.length === 0) {
    console.warn(`[Object Visualization] No class elements found in Class Diagram`);
    return;
  }

  classElements.forEach((classGroup) => {
    const id = classGroup.getAttribute('id') || '';
    const extracted = extractClassName(id);
    if (!extracted) {
      console.warn(`[Object Visualization] Could not extract class name from ID: ${id}`);
      return;
    }

    const className = findObjectName(extracted, objectDataMap);
    if (!className) {
      console.warn(`[Object Visualization] ❌ No match found for: ${id}`);
      return;
    }

    const classBox = classGroup.querySelector('rect');
    if (!classBox) {
      console.warn(`[Object Visualization] ❌ No rect found for: ${className}`);
      return;
    }

    // Apply highlighting if this is the current file object
    if (highlightedObject && className) {
      const isCurrentObject =
        className === highlightedObject ||
        className.toLowerCase() === highlightedObject.toLowerCase();

      if (isCurrentObject) {
        console.log(
          `[Object Visualization] ✅ Highlighting current file object in Class Diagram: ${className}, ID: ${id}, highlightedObject: ${highlightedObject}`
        );
        highlightElement(classBox as HTMLElement, 'current');
      }
    }

    // Make the box and group clickable
    (classBox as HTMLElement).style.cursor = 'pointer';
    (classGroup as HTMLElement).style.cursor = 'pointer';

    // Add click handlers
    const clickHandler = (e: Event) => {
      e.stopPropagation();
      console.log(`🖱️ Clicked Class Diagram entity: ${className}`);
      onObjectSelect(className);
    };

    classBox.addEventListener('click', clickHandler);
    classGroup.addEventListener('click', clickHandler);
  });
}

function findObjectName(
  extracted: string,
  objectDataMap: { [key: string]: SalesforceObject }
): string | null {
  // Try exact match
  if (objectDataMap[extracted]) {
    return extracted;
  }
  // Try lowercase
  if (objectDataMap[extracted.toLowerCase()]) {
    return extracted.toLowerCase();
  }
  // Try with __c suffix
  if (objectDataMap[extracted + '__c']) {
    return extracted + '__c';
  }
  // Try fuzzy matching
  for (const key of Object.keys(objectDataMap)) {
    const keyLower = key.toLowerCase();
    const extractedLower = extracted.toLowerCase();
    const keyNoUnderscore = keyLower.replace(/_/g, '');
    const extractedNoUnderscore = extractedLower.replace(/_/g, '');

    if (
      keyLower === extractedLower ||
      keyNoUnderscore === extractedNoUnderscore ||
      keyLower === extractedLower + '__c' ||
      keyLower.replace(/__c$/, '') === extractedLower ||
      keyLower.includes(extractedLower) ||
      extractedLower.includes(keyLower.replace(/__c$/, ''))
    ) {
      return key;
    }
  }
  return null;
}

function extractClassName(id: string): string | null {
  // Pattern 1: classId-ClassName
  const match = id.match(/classId-(.+)/);
  if (match && match[1]) {
    return match[1];
  }
  // Pattern 2: just use the whole id after removing common prefixes
  return id.replace(/^(classId-|class-|id-)/i, '') || null;
}

function highlightElement(element: HTMLElement, type: 'current' | 'selected') {
  const tokens = resolveTokens(colorTokens);

  if (type === 'current') {
    // Using node and data accent tokens for theme-aware highlighting
    element.style.setProperty('fill', tokens.node.bg, 'important');
    element.style.setProperty('stroke', tokens.edge.active, 'important');
    element.style.setProperty('stroke-width', '5px', 'important');
    element.style.setProperty(
      'filter',
      `drop-shadow(0 0 6px ${tokens.shadows.light}) drop-shadow(0 0 12px ${tokens.shadows.light})`,
      'important'
    );
    element.style.setProperty('animation', 'glow 3s ease-in-out infinite', 'important');
  } else if (type === 'selected') {
    element.removeAttribute('style');
    element.removeAttribute('data-selected');
    // Using node selected state tokens
    element.setAttribute('fill', tokens.node.bgSelected);
    element.setAttribute('stroke', tokens.interactive.focusBorder);
    element.setAttribute('stroke-width', '3');
    element.setAttribute('filter', `drop-shadow(0 0 10px ${tokens.interactive.focus})`);
    element.setAttribute('data-selected', 'true');
  }
}
