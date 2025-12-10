/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useState, useEffect, useRef, useCallback } from 'react';
import type {
  SalesforceObject,
  SalesforceObjectWithWorkspaceContext,
  SalesforceField,
} from '../../types/SalesforceObjectMetadata';
import { DiagramGeneratorService } from '../../services/DiagramGeneratorService';
import './Visualization.css';

// Declare Mermaid on window
declare global {
  interface Window {
    mermaid: {
      initialize: (config: Record<string, unknown>) => void;
      run: (options: { nodes: NodeListOf<Element> | Element[] }) => Promise<void>;
    };
  }
}

interface VisualizationProps {
  data: SalesforceObjectWithWorkspaceContext;
  context: {
    filePath: string;
    fileName: string;
    theme?: 'light' | 'dark';
  };
}

export default function Visualization({ data }: VisualizationProps) {
  // Extract allObjects and highlightedObject from data (attached by parser)
  // These are guaranteed to exist since parser always includes workspace context
  const allObjects = data.allObjects;
  const highlightedObject = data.highlightedObject;
  const [diagramType, setDiagramType] = useState<'class' | 'erd'>('class');
  const [selectedObject, setSelectedObject] = useState<SalesforceObject | null>(null);
  const [mermaidLoaded, setMermaidLoaded] = useState(false);
  const classDiagramRef = useRef<HTMLDivElement>(null);
  const erdDiagramRef = useRef<HTMLDivElement>(null);
  const classDiagramRendered = useRef(false);
  const erdDiagramRendered = useRef(false);
  const clickHandlerAttached = useRef<{ class: boolean; erd: boolean }>({ class: false, erd: false });
  
  // Initialize diagram generator inside component to avoid module-level initialization issues
  const diagramGeneratorRef = useRef<DiagramGeneratorService | null>(null);
  if (!diagramGeneratorRef.current) {
    diagramGeneratorRef.current = new DiagramGeneratorService();
  }
  const diagramGenerator = diagramGeneratorRef.current;

  // Create objectDataMap for easier lookup (like old code) - MUST be before showFieldDetails
  const objectDataMap = React.useMemo(() => {
    const map: { [key: string]: SalesforceObject } = {};
    allObjects.forEach((obj) => {
      const sanitized = diagramGenerator.sanitizeForMermaid(obj.name);
      // Store with sanitized name (primary key)
      map[sanitized] = obj;
      // Also store with original name if different
      if (sanitized !== obj.name) {
        map[obj.name] = obj;
      }
      // Store without __c suffix for standard objects or alternate matching
      const withoutSuffix = obj.name.replace(/__c$/, '');
      if (withoutSuffix !== sanitized && withoutSuffix !== obj.name) {
        map[withoutSuffix] = obj;
      }
      // Store lowercase variants for case-insensitive matching
      map[sanitized.toLowerCase()] = obj;
      map[obj.name.toLowerCase()] = obj;
    });
    return map;
  }, [allObjects, diagramGenerator]);

  // Load Mermaid library
  useEffect(() => {
    if (window.mermaid) {
      setMermaidLoaded(true);
      initializeMermaid();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js';
    script.onload = () => {
      setMermaidLoaded(true);
      initializeMermaid();
    };
    script.onerror = () => {
      console.error('Failed to load Mermaid library');
    };
    document.head.appendChild(script);

    return () => {
      // Cleanup if needed
    };
  }, []);

  // Show field details for an object (like old code's showFieldDetails function)
  const showFieldDetails = useCallback(
    (objectName: string) => {
      const obj = objectDataMap[objectName];
      if (!obj) {
        // Try case-insensitive lookup
        const lowerName = objectName.toLowerCase();
        const found = Object.keys(objectDataMap).find((key) => key.toLowerCase() === lowerName);
        if (found) {
          setSelectedObject(objectDataMap[found]);
          return;
        }
        console.error('[Object Visualization] Object not found:', objectName);
        console.log('[Object Visualization] Available objects:', Object.keys(objectDataMap));
        return;
      }

      console.log('[Object Visualization] Showing field details for:', obj.name);
      setSelectedObject(obj);

      // Find and highlight the box element (like old code)
      const allERDGroups = document.querySelectorAll('#erd-diagram [id*="entity-"]');
      const allClassGroups = document.querySelectorAll('#class-diagram [id*="classId"]');
      let foundBox: Element | null = null;

      // Try ERD diagram first
      for (const group of allERDGroups) {
        const groupId = group.getAttribute('id') || '';
        const box = group.querySelector('.er.entityBox');

        if (!box) continue;

        const match = groupId.match(/entity-([^-]+)/);
        if (!match) continue;

        const extracted = match[1];
        const isMatch =
          extracted === objectName ||
          extracted.toLowerCase() === objectName.toLowerCase() ||
          extracted.replace(/_/g, '').toLowerCase() === objectName.replace(/_/g, '').toLowerCase();

        if (isMatch) {
          box.removeAttribute('style');
          (box as HTMLElement).style.setProperty('fill', '#4a90e2', 'important');
          (box as HTMLElement).style.setProperty('stroke', '#5da3f5', 'important');
          (box as HTMLElement).style.setProperty('stroke-width', '3px', 'important');
          (box as HTMLElement).style.setProperty('filter', 'drop-shadow(0 0 10px rgba(74, 144, 226, 0.7))', 'important');
          foundBox = box;
          console.log('✓ Selected object highlighted in ERD (blue):', objectName);
          break;
        }
      }

      // Also try Class diagram
      if (!foundBox) {
        for (const group of allClassGroups) {
          const groupId = group.getAttribute('id') || '';
          const box = group.querySelector('rect');

          if (!box) continue;

          const extracted = groupId.replace(/^classId-/i, '');
          const isMatch =
            extracted === objectName ||
            extracted.toLowerCase() === objectName.toLowerCase() ||
            extracted.replace(/_/g, '').toLowerCase() === objectName.replace(/_/g, '').toLowerCase() ||
            extracted + '__c' === objectName ||
            (extracted + '__c').toLowerCase() === objectName.toLowerCase();

          if (isMatch) {
            box.removeAttribute('style');
            box.removeAttribute('data-selected');
            box.setAttribute('fill', '#4a90e2');
            box.setAttribute('stroke', '#5da3f5');
            box.setAttribute('stroke-width', '3');
            box.setAttribute('filter', 'drop-shadow(0 0 10px rgba(74, 144, 226, 0.7))');
            box.setAttribute('data-selected', 'true');
            foundBox = box;
            console.log('✓ Selected object highlighted in Class Diagram (blue):', objectName);
            break;
          }
        }
      }
    },
    [objectDataMap]
  );


  // Attach click handlers (like old code - attach directly to SVG elements)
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
        // For ERD: Find all entity groups and attach handlers (like old code)
        const entityGroups = diagramElement.querySelectorAll('[id*="entity-"]');
        console.log(`[Object Visualization] Found ${entityGroups.length} entity groups for ERD`);

        entityGroups.forEach((entityGroup) => {
          const id = entityGroup.getAttribute('id') || '';
          if (!id.includes('entity-')) return;

          // Extract entity name
          const match = id.match(/entity-([^-]+)/);
          if (!match) return;

          const extracted = match[1];
          let entityName: string | null = null;

          // Try to find in objectDataMap (like old code)
          if (objectDataMap[extracted]) {
            entityName = extracted;
          } else if (objectDataMap[extracted.toLowerCase()]) {
            entityName = extracted.toLowerCase();
          } else {
            // Try more flexible matching
            for (const key of Object.keys(objectDataMap)) {
              if (
                key.toLowerCase() === extracted.toLowerCase() ||
                key.replace(/_/g, '').toLowerCase() === extracted.replace(/_/g, '').toLowerCase()
              ) {
                entityName = key;
                break;
              }
            }
          }

          if (!entityName) {
            console.warn(`[Object Visualization] No match found for entity: ${extracted}`);
            return;
          }

          const entityBox = entityGroup.querySelector('.er.entityBox');
          if (!entityBox) return;

          // Apply highlighting if this is the current object
          // Use strict matching: only match against entityName (the resolved object name from data map)
          if (highlightedObject && entityName) {
            // Strict match: entityName must exactly match highlightedObject (case-insensitive)
            const isCurrentObject =
              entityName === highlightedObject || entityName.toLowerCase() === highlightedObject.toLowerCase();

            if (isCurrentObject) {
              console.log(
                `[Object Visualization] ✓ Highlighting current object on load: ${entityName}, ID: ${id}, highlightedObject: ${highlightedObject}`
              );

              // Apply subtle purple glow with lighter border (like old code)
              (entityBox as HTMLElement).style.setProperty('fill', '#2d3748', 'important');
              (entityBox as HTMLElement).style.setProperty('stroke', '#a78bfa', 'important');
              (entityBox as HTMLElement).style.setProperty('stroke-width', '2px', 'important');
              (entityBox as HTMLElement).style.setProperty(
                'filter',
                'drop-shadow(0 0 6px rgba(168, 85, 247, 0.4)) drop-shadow(0 0 12px rgba(168, 85, 247, 0.2))',
                'important'
              );
              (entityBox as HTMLElement).style.setProperty('animation', 'glow 3s ease-in-out infinite', 'important');
            }
          }

          // Make clickable
          (entityBox as HTMLElement).style.cursor = 'pointer';
          (entityGroup as HTMLElement).style.cursor = 'pointer';

          // Add click handlers
          const clickHandler = (e: Event) => {
            e.stopPropagation();
            console.log('🖱️ Clicked ERD entity:', entityName);
            showFieldDetails(entityName!);
          };

          entityBox.addEventListener('click', clickHandler);
          entityGroup.addEventListener('click', clickHandler);
        });

        clickHandlerAttached.current[diagramType] = true;
      } else {
        // For Class Diagram: Find all class groups and attach handlers (like old code)
        const svg = diagramElement.querySelector('svg');
        if (!svg) {
          console.warn(`[Object Visualization] SVG not found in Class Diagram`);
          return;
        }

        // Try multiple selectors (like old code)
        let classElements = svg.querySelectorAll('g.classGroup');
        console.log(`[Object Visualization] Found ${classElements.length} g.classGroup elements`);

        if (classElements.length === 0) {
          classElements = svg.querySelectorAll('g[id*="classId"]');
          console.log(`[Object Visualization] Found ${classElements.length} g[id*="classId"] elements`);
        }

        if (classElements.length === 0) {
          classElements = svg.querySelectorAll('g[id^="classId"]');
          console.log(`[Object Visualization] Found ${classElements.length} g[id^="classId"] elements`);
        }

        if (classElements.length === 0) {
          console.warn(`[Object Visualization] No class elements found in Class Diagram`);
          return;
        }

        classElements.forEach((classGroup) => {
          const id = classGroup.getAttribute('id') || '';
          console.log(`[Object Visualization] Processing Class ID: ${id}`);

          // Extract class name from ID - try multiple patterns (like old code)
          let className: string | null = null;
          let extracted: string | null = null;

          // Pattern 1: classId-ClassName
          const match = id.match(/classId-(.+)/);
          if (match && match[1]) {
            extracted = match[1];
          }

          // Pattern 2: just use the whole id after removing common prefixes
          if (!extracted) {
            extracted = id.replace(/^(classId-|class-|id-)/i, '');
          }

          if (!extracted) {
            console.warn(`[Object Visualization] Could not extract class name from ID: ${id}`);
            return;
          }

          console.log(`[Object Visualization] Extracted: ${extracted}`);

          // Try to find matching object in objectDataMap (like old code)
          // 1. Try exact match
          if (objectDataMap[extracted]) {
            className = extracted;
            console.log(`[Object Visualization] ✓ Exact match: ${className}`);
          }
          // 2. Try with __c suffix
          else if (objectDataMap[extracted + '__c']) {
            className = extracted + '__c';
            console.log(`[Object Visualization] ✓ Match with __c suffix: ${className}`);
          }
          // 3. Try lowercase
          else if (objectDataMap[extracted.toLowerCase()]) {
            className = extracted.toLowerCase();
            console.log(`[Object Visualization] ✓ Lowercase match: ${className}`);
          }
          // 4. Try fuzzy matching
          else {
            for (const key of Object.keys(objectDataMap)) {
              const keyLower = key.toLowerCase();
              const extractedLower = extracted.toLowerCase();
              const keyNoUnderscore = keyLower.replace(/_/g, '');
              const extractedNoUnderscore = extractedLower.replace(/_/g, '');

              // Try various matching patterns (like old code)
              if (
                keyLower === extractedLower ||
                keyNoUnderscore === extractedNoUnderscore ||
                keyLower === extractedLower + '__c' ||
                keyLower.replace(/__c$/, '') === extractedLower ||
                keyLower.includes(extractedLower) ||
                extractedLower.includes(keyLower.replace(/__c$/, ''))
              ) {
                className = key;
                console.log(`[Object Visualization] ✓ Fuzzy match: ${className} from key: ${key}`);
                break;
              }
            }
          }

          if (!className) {
            console.warn(`[Object Visualization] ❌ No match found for: ${id}`);
            return;
          }

          // Find the class box (rectangle) within this group
          const classBox = classGroup.querySelector('rect');

          if (!classBox) {
            console.warn(`[Object Visualization] ❌ No rect found for: ${className}`);
            return;
          }

          // Apply highlighting if this is the current file object
          // Use strict matching: only match against className (the resolved object name from data map)
          if (highlightedObject && className) {
            // Strict match: className must exactly match highlightedObject (case-insensitive)
            const isCurrentObject =
              className === highlightedObject || className.toLowerCase() === highlightedObject.toLowerCase();

            if (isCurrentObject) {
              console.log(
                `[Object Visualization] ✅ Highlighting current file object in Class Diagram: ${className}, ID: ${id}, highlightedObject: ${highlightedObject}`
              );

              // Apply subtle purple glow with lighter border (like old code)
              (classBox as unknown as HTMLElement).style.setProperty('fill', '#2d3748', 'important');
              (classBox as unknown as HTMLElement).style.setProperty('stroke', '#a78bfa', 'important');
              (classBox as unknown as HTMLElement).style.setProperty('stroke-width', '2px', 'important');
              (classBox as unknown as HTMLElement).style.setProperty(
                'filter',
                'drop-shadow(0 0 6px rgba(168, 85, 247, 0.4)) drop-shadow(0 0 12px rgba(168, 85, 247, 0.2))',
                'important'
              );
              (classBox as unknown as HTMLElement).style.setProperty('animation', 'glow 3s ease-in-out infinite', 'important');
            }
          }

          console.log(`[Object Visualization] ✅ Adding click handler for class: ${className}`);

          // Make the box and group clickable
          (classBox as unknown as HTMLElement).style.cursor = 'pointer';
          (classGroup as HTMLElement).style.cursor = 'pointer';

          // Add click handlers (like old code)
          const clickHandler = (e: Event) => {
            e.stopPropagation();
            console.log(`🖱️ Clicked Class Diagram entity: ${className}`);
            showFieldDetails(className!);
          };

          classBox.addEventListener('click', clickHandler);
          classGroup.addEventListener('click', clickHandler);
        });

        clickHandlerAttached.current[diagramType] = true;
      }
    },
    [objectDataMap, showFieldDetails, highlightedObject]
  );


  // Initialize Mermaid configuration
  const initializeMermaid = () => {
    if (!window.mermaid) return;

    window.mermaid.initialize({
      startOnLoad: false,
      theme: 'dark',
      themeVariables: {
        primaryColor: '#2d3748',
        primaryTextColor: '#e0e0e0',
        primaryBorderColor: '#4a5568',
        lineColor: '#667eea',
        secondaryColor: '#1a202c',
        tertiaryColor: '#2d3748',
        fontSize: '14px',
        fontFamily: 'Segoe UI, -apple-system, BlinkMacSystemFont, Roboto, sans-serif',
      },
      er: {
        fontSize: 14,
        useMaxWidth: true,
        diagramPadding: 30,
        entityPadding: 15,
        minEntityWidth: 100,
        minEntityHeight: 75,
        wrap: true,
      },
      class: {
        useMaxWidth: true,
        wrap: true,
        diagramPadding: 30,
      },
    });
  };


  // Render diagrams when Mermaid is loaded (render BOTH like old code)
  useEffect(() => {
    if (!mermaidLoaded || !window.mermaid) return;

    const renderDiagrams = async () => {
      try {
        // Render Class Diagram first (it's visible by default)
        if (classDiagramRef.current && !classDiagramRendered.current) {
          const classDiagram = diagramGenerator.generateMermaidClassDiagram(allObjects, highlightedObject);
          classDiagramRef.current.textContent = classDiagram;
          await window.mermaid.run({ nodes: [classDiagramRef.current] });
          classDiagramRendered.current = true;
          console.log('✓ Class diagram initialized (default/visible)');
        }

        // Render ERD Diagram (hidden initially but still render it)
        if (erdDiagramRef.current && !erdDiagramRendered.current) {
          const erdDiagram = diagramGenerator.generateMermaidERD(allObjects, highlightedObject);
          erdDiagramRef.current.textContent = erdDiagram;
          // Temporarily make visible to render, then hide (like old code)
          erdDiagramRef.current.classList.add('active');
          erdDiagramRef.current.style.visibility = 'hidden';
          erdDiagramRef.current.style.position = 'absolute';
          erdDiagramRef.current.style.zIndex = '-1';
          
          await window.mermaid.run({ nodes: [erdDiagramRef.current] });
          
          // Clean up temporary styles
          erdDiagramRef.current.classList.remove('active');
          erdDiagramRef.current.style.visibility = '';
          erdDiagramRef.current.style.position = '';
          erdDiagramRef.current.style.zIndex = '';
          
          erdDiagramRendered.current = true;
          console.log('✓ ERD diagram initialized (hidden)');
        }

        // Attach click handlers after both diagrams are rendered (like old code - wait 1 second)
        setTimeout(() => {
          attachClickHandlers('class');
          attachClickHandlers('erd');
        }, 1000);
      } catch (error) {
        console.error('Error rendering diagrams:', error);
      }
    };

    renderDiagrams();
  }, [mermaidLoaded, allObjects, highlightedObject, attachClickHandlers, diagramGenerator]);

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
  const closeFieldDetails = () => {
    setSelectedObject(null);
    // Clear selection highlight
    document.querySelectorAll('[data-selected="true"]').forEach((el) => {
      el.removeAttribute('data-selected');
      el.removeAttribute('style');
    });
  };

  // Generate field details HTML
  const renderFieldDetails = (obj: SalesforceObject) => {
    const isStandardObject = !obj.name.endsWith('__c');

    if (isStandardObject) {
      return (
        <div className="standard-object-message">
          <div className="info-icon">ℹ️</div>
          <h3>Standard Object</h3>
          <p>Standard field previews are not available in this view.</p>
          <p>
            Please check <strong>Object Manager</strong> in your Salesforce org to view all standard fields and their
            configurations.
          </p>
          <div className="help-text">
            <strong>💡 Tip:</strong> Navigate to Setup → Object Manager → {obj.name} to see all field details.
          </div>
        </div>
      );
    }

    if (!obj.fields || obj.fields.length === 0) {
      return <div className="no-fields">No fields found for this object.</div>;
    }

    return (
      <div className="field-list">
        {obj.fields.map((field, idx) => (
          <FieldItem key={idx} field={field} />
        ))}
      </div>
    );
  };

  return (
    <div id="main-container">
      {/* Diagram Toggle Buttons */}
      <div id="diagram-toggle">
        <button
          className={`toggle-btn ${diagramType === 'class' ? 'active' : ''}`}
          onClick={() => switchDiagram('class')}
          data-diagram="class"
        >
          📦 Class Diagram (Simple View)
        </button>
        <button
          className={`toggle-btn ${diagramType === 'erd' ? 'active' : ''}`}
          onClick={() => switchDiagram('erd')}
          data-diagram="erd"
        >
          📊 Entity Relationship Diagram
        </button>
      </div>

      {/* Diagram Container */}
      <div id="diagram-container" className={selectedObject ? 'with-panel' : ''}>
        {/* Class Diagram */}
        <div
          id="class-diagram"
          ref={classDiagramRef}
          className={`mermaid diagram-view ${diagramType === 'class' ? 'active' : ''}`}
        />

        {/* ERD Diagram */}
        <div
          id="erd-diagram"
          ref={erdDiagramRef}
          className={`mermaid diagram-view ${diagramType === 'erd' ? 'active' : ''}`}
        />
      </div>

      {/* Field Details Panel */}
      <div id="field-details-panel" className={selectedObject ? 'open' : ''}>
        <button className="close-button" onClick={closeFieldDetails}>
          ✕ Close
        </button>
        {selectedObject && (
          <div className="panel-content">
            <div className="panel-header">
              <h2>{selectedObject.name}</h2>
              {selectedObject.label && <div className="object-label">{selectedObject.label}</div>}
            </div>
            {renderFieldDetails(selectedObject)}
          </div>
        )}
      </div>

      {/* Legend */}
      <div id="legend">
        {diagramType === 'class' ? (
          <div id="class-legend" className="legend-content active">
            <div className="legend-item">
              <div className="legend-line"></div>
              <span>Relationship (1:many)</span>
            </div>
            <div className="legend-item">
              <div className="legend-box"></div>
              <span>Class (Click to view fields)</span>
            </div>
            <div className="legend-item">
              <div className="legend-box selected"></div>
              <span>Selected Class</span>
            </div>
            {highlightedObject && (
              <div className="legend-item">
                <div className="legend-box highlighted"></div>
                <span>Current File</span>
              </div>
            )}
            <div className="legend-item">
              <span style={{ marginLeft: 0 }}>
                <strong>+ </strong>Required field
              </span>
            </div>
            <div className="legend-item">
              <span style={{ marginLeft: 0 }}>
                <strong>- </strong>Optional field
              </span>
            </div>
          </div>
        ) : (
          <div id="erd-legend" className="legend-content active">
            <div className="legend-item">
              <div className="legend-line"></div>
              <span>Relationship</span>
            </div>
            <div className="legend-item">
              <div className="legend-box"></div>
              <span>Object (Click to view fields)</span>
            </div>
            <div className="legend-item">
              <div className="legend-box selected"></div>
              <span>Selected Object</span>
            </div>
            {highlightedObject && (
              <div className="legend-item">
                <div className="legend-box highlighted"></div>
                <span>Current File</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// Field Item Component
function FieldItem({ field }: { field: SalesforceField }) {
  const isRequired = field.required;
  const isRelationship = field.type === 'MasterDetail' || field.type === 'Lookup';

  return (
    <div className="field-item">
      <div className="field-name">
        {field.fullName}
        {isRequired && <span className="required-badge">REQUIRED</span>}
      </div>
      <div className="field-type">{field.type}</div>
      {field.description && (
        <div className="field-detail">
          <strong>Description:</strong> {field.description}
        </div>
      )}
      {field.length && (
        <div className="field-detail">
          <strong>Length:</strong> {field.length}
        </div>
      )}
      {field.referenceTo && (
        <div className="field-detail">
          <strong>References:</strong> {field.referenceTo}
        </div>
      )}
      {isRelationship && (
        <div className="relationship-badge">
          {field.type} → {field.referenceTo || 'N/A'}
        </div>
      )}
    </div>
  );
}

