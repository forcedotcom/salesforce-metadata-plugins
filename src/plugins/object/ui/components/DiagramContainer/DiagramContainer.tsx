/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import './DiagramContainer.css';

interface DiagramContainerProps {
  diagramType: 'class' | 'erd';
  hasSelectedObject: boolean;
  classDiagramRef: React.RefObject<HTMLDivElement>;
  erdDiagramRef: React.RefObject<HTMLDivElement>;
}

export function DiagramContainer({
  diagramType,
  hasSelectedObject,
  classDiagramRef,
  erdDiagramRef,
}: DiagramContainerProps) {
  return (
    <div id="diagram-container" className={hasSelectedObject ? 'with-panel' : ''}>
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
  );
}

