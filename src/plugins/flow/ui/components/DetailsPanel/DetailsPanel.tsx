/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type { FlowElement } from '../../../types/FlowMetadata';
import './DetailsPanel.css';

interface DetailsPanelProps {
  selectedElement: FlowElement | null;
  onClose: () => void;
}

export function DetailsPanel({ selectedElement, onClose }: DetailsPanelProps) {
  if (!selectedElement) {
    return null;
  }

  return (
    <div id="details-panel" className="open">
      <button className="close-button" onClick={onClose}>
        ✕ Close
      </button>
      <h2>
        {selectedElement.label}
        <span className="element-type-badge">{selectedElement.type}</span>
      </h2>

      <div className="detail-section">
        <div className="detail-label">Type</div>
        <div className="detail-value">{selectedElement.type}</div>
      </div>

      <div className="detail-section">
        <div className="detail-label">Name</div>
        <div className="detail-value">{selectedElement.name}</div>
      </div>

      {selectedElement.description && (
        <div className="detail-section">
          <div className="detail-label">Description</div>
          <div className="detail-value">{selectedElement.description}</div>
        </div>
      )}

      {selectedElement.fields && selectedElement.fields.length > 0 && (
        <div className="detail-section">
          <div className="detail-label">Fields</div>
          {selectedElement.fields.map((field: any, index: number) => (
            <div key={index} className="field-item">
              <div className="field-name">{field.name || field.fieldPath}</div>
              <div className="field-type">{field.dataType || 'Unknown'}</div>
            </div>
          ))}
        </div>
      )}

      {selectedElement.rules && selectedElement.rules.length > 0 && (
        <div className="detail-section">
          <div className="detail-label">Rules</div>
          {selectedElement.rules.map((rule, index) => (
            <div key={index} className="rule-item">
              <div className="rule-label">{rule.label || rule.name}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

