/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useEffect, useRef } from 'react';
import './DiagramContainer.css';

interface DiagramContainerProps {
  diagramType: 'class' | 'erd';
  hasSelectedObject: boolean;
  classDiagramRef: React.RefObject<HTMLDivElement>;
  erdDiagramRef: React.RefObject<HTMLDivElement>;
  onPanStart?: () => void;
  onPanEnd?: () => void;
}

export function DiagramContainer({
  diagramType,
  hasSelectedObject,
  classDiagramRef,
  erdDiagramRef,
  onPanStart,
  onPanEnd,
}: DiagramContainerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isPanningRef = useRef(false);
  const startPanRef = useRef({ x: 0, y: 0 });
  const scrollStartRef = useRef({ left: 0, top: 0 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      // Don't pan if clicking on diagram nodes (entity boxes or class groups)
      if (
        target.closest('.er.entityBox') ||
        target.closest('g.classGroup') ||
        target.closest('g[id*="classId"]')
      ) {
        return;
      }
      // Start panning when clicking on container or empty diagram area
      if (
        target === container ||
        target.closest('#class-diagram') ||
        target.closest('#erd-diagram')
      ) {
        isPanningRef.current = true;
        startPanRef.current = { x: e.clientX, y: e.clientY };
        scrollStartRef.current = { left: container.scrollLeft, top: container.scrollTop };
        container.style.cursor = 'grabbing';
        onPanStart?.();
        e.preventDefault();
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isPanningRef.current) return;
      const deltaX = e.clientX - startPanRef.current.x;
      const deltaY = e.clientY - startPanRef.current.y;
      container.scrollLeft = scrollStartRef.current.left - deltaX;
      container.scrollTop = scrollStartRef.current.top - deltaY;
      e.preventDefault();
    };

    const handleMouseUp = () => {
      if (isPanningRef.current) {
        isPanningRef.current = false;
        container.style.cursor = 'grab';
        onPanEnd?.();
      }
    };

    const handleMouseLeave = () => {
      if (isPanningRef.current) {
        isPanningRef.current = false;
        container.style.cursor = 'grab';
        onPanEnd?.();
      }
    };

    container.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    container.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      container.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      container.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [onPanStart, onPanEnd]);

  return (
    <div
      id="diagram-container"
      ref={containerRef}
      className={hasSelectedObject ? 'with-panel' : ''}
    >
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

