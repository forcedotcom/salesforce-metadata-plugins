/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import './DiagramToggle.css';

interface DiagramToggleProps {
  diagramType: 'class' | 'erd';
  onSwitch: (type: 'class' | 'erd') => void;
}

export function DiagramToggle({ diagramType, onSwitch }: DiagramToggleProps) {
  return (
    <div id="diagram-toggle">
      <button
        className={`toggle-btn ${diagramType === 'class' ? 'active' : ''}`}
        onClick={() => onSwitch('class')}
        data-diagram="class"
      >
        📦 Class Diagram (Simple View)
      </button>
      <button
        className={`toggle-btn ${diagramType === 'erd' ? 'active' : ''}`}
        onClick={() => onSwitch('erd')}
        data-diagram="erd"
      >
        📊 Entity Relationship Diagram
      </button>
      <button>
        Dummy button
      </button>
    </div>
  );
}

