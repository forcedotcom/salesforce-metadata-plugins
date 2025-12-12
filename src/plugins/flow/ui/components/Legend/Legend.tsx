/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import './Legend.css';

export function Legend() {
  return (
    <div id="legend">
      <div className="legend-item">
        <div className="legend-icon legend-start"></div>
        <span>Start</span>
      </div>
      <div className="legend-item">
        <div className="legend-icon legend-screen"></div>
        <span>Screen</span>
      </div>
      <div className="legend-item">
        <div className="legend-icon legend-decision"></div>
        <span>Decision</span>
      </div>
      <div className="legend-item">
        <div className="legend-icon legend-record"></div>
        <span>Record Operations</span>
      </div>
      <div className="legend-item">
        <div className="legend-icon legend-assignment"></div>
        <span>Assignment</span>
      </div>
    </div>
  );
}

