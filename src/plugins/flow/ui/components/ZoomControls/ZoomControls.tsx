/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import './ZoomControls.css';

interface ZoomControlsProps {
  zoomLevel: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
}

export function ZoomControls({ zoomLevel, onZoomIn, onZoomOut, onResetZoom }: ZoomControlsProps) {
  return (
    <div id="zoom-controls">
      <button className="zoom-btn" onClick={onZoomIn} title="Zoom In">
        +
      </button>
      <div className="zoom-level">{Math.round(zoomLevel * 100)}%</div>
      <button className="zoom-btn" onClick={onZoomOut} title="Zoom Out">
        −
      </button>
      <button className="zoom-btn" onClick={onResetZoom} title="Reset Zoom" style={{ fontSize: '16px' }}>
        ⟲
      </button>
    </div>
  );
}

