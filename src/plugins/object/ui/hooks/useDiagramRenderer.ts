/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { useEffect, useRef } from 'react';
import type { SalesforceObject } from '../../types/SalesforceObjectMetadata.js';
import { DiagramGeneratorService } from '../../services/DiagramGeneratorService.js';
import { ErrorBuilder, ErrorCategory } from '@salesforce/metadata-core-sdk';

interface UseDiagramRendererProps {
  mermaidLoaded: boolean;
  allObjects: SalesforceObject[];
  highlightedObject: string;
  onDiagramsRendered?: () => void;
}

export function useDiagramRenderer({
  mermaidLoaded,
  allObjects,
  highlightedObject,
  onDiagramsRendered,
}: UseDiagramRendererProps) {
  const classDiagramRef = useRef<HTMLDivElement>(null);
  const erdDiagramRef = useRef<HTMLDivElement>(null);
  const classDiagramRendered = useRef(false);
  const erdDiagramRendered = useRef(false);

  // Initialize diagram generator
  const diagramGeneratorRef = useRef<DiagramGeneratorService | null>(null);
  if (!diagramGeneratorRef.current) {
    diagramGeneratorRef.current = new DiagramGeneratorService();
  }
  const diagramGenerator = diagramGeneratorRef.current;

  useEffect(() => {
    if (!mermaidLoaded) return;

    const renderDiagrams = async () => {
      try {
        // Render Class Diagram first (it's visible by default)
        if (classDiagramRef.current && !classDiagramRendered.current) {
          const classDiagram = diagramGenerator.generateMermaidClassDiagram(
            allObjects,
            highlightedObject
          );
          classDiagramRef.current.textContent = classDiagram;
          if (window.mermaid) {
            await window.mermaid.run({ nodes: [classDiagramRef.current] });
          }
          classDiagramRendered.current = true;
          console.log('✓ Class diagram initialized (default/visible)');
        }

        // Render ERD Diagram (hidden initially but still render it)
        if (erdDiagramRef.current && !erdDiagramRendered.current) {
          const erdDiagram = diagramGenerator.generateMermaidERD(allObjects, highlightedObject);
          erdDiagramRef.current.textContent = erdDiagram;
          // Temporarily make visible to render, then hide
          erdDiagramRef.current.classList.add('active');
          erdDiagramRef.current.style.visibility = 'hidden';
          erdDiagramRef.current.style.position = 'absolute';
          erdDiagramRef.current.style.zIndex = '-1';

          if (window.mermaid) {
            await window.mermaid.run({ nodes: [erdDiagramRef.current] });
          }

          // Clean up temporary styles
          erdDiagramRef.current.classList.remove('active');
          erdDiagramRef.current.style.visibility = '';
          erdDiagramRef.current.style.position = '';
          erdDiagramRef.current.style.zIndex = '';

          erdDiagramRendered.current = true;
          console.log('✓ ERD diagram initialized (hidden)');
        }

        // Notify that diagrams are rendered
        if (onDiagramsRendered) {
          onDiagramsRendered();
        }
      } catch (error) {
        console.error('Error rendering diagrams:', error);

        // Report rendering error to framework
        ErrorBuilder.create()
          .category(ErrorCategory.Rendering)
          .message(
            `Failed to render object diagrams: ${error instanceof Error ? error.message : String(error)}`
          )
          .stackTrace(error instanceof Error ? error.stack : undefined)
          .context({
            objectCount: allObjects.length,
            highlightedObject,
            mermaidLoaded,
          })
          .send();
      }
    };

    renderDiagrams();
  }, [mermaidLoaded, allObjects, highlightedObject, diagramGenerator, onDiagramsRendered]);

  return {
    classDiagramRef,
    erdDiagramRef,
  };
}
