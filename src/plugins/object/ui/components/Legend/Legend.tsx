/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import './Legend.css';

interface LegendProps {
  diagramType: 'class' | 'erd';
  highlightedObject?: string;
}

export function Legend({ diagramType, highlightedObject }: LegendProps) {
  if (diagramType === 'class') {
    return (
      <div id="legend">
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
      </div>
    );
  }

  return (
    <div id="legend">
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
    </div>
  );
}

