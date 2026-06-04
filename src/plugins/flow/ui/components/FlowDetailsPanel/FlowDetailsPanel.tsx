/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { FlowNodeData } from '../../../types/FlowMetadata';
import './FlowDetailsPanel.css';

interface FlowDetailsPanelProps {
  node: FlowNodeData | null;
  onClose: () => void;
}

export function FlowDetailsPanel({ node, onClose }: FlowDetailsPanelProps) {
  if (!node) {
    return null;
  }

  return (
    <div className="flow-details-panel">
      <div className="flow-details-header">
        <div className="flow-details-title">
          <span className="flow-details-icon">{node.icon}</span>
          <div>
            <div className="flow-details-type">{node.type}</div>
            <div className="flow-details-label">{node.label}</div>
          </div>
        </div>
        <button className="flow-details-close" onClick={onClose} title="Close">
          ✕
        </button>
      </div>

      <div className="flow-details-content">
        {/* Description */}
        {node.description && (
          <div className="flow-details-section">
            <div className="flow-details-section-title">Description</div>
            <div className="flow-details-description">{node.description}</div>
          </div>
        )}

        {/* Details */}
        {node.details && Object.keys(node.details).length > 0 && (
          <div className="flow-details-section">
            <div className="flow-details-section-title">Details</div>

            {/* Content lines (for most node types) */}
            {node.details.contentLines && Array.isArray(node.details.contentLines) && (
              <div className="flow-details-content-lines">
                {node.details.contentLines.map((line: string, index: number) => (
                  <div key={index} className="flow-details-content-line">
                    {line}
                  </div>
                ))}
              </div>
            )}

            {/* Sections (for Decision rules) */}
            {node.details.sections && Array.isArray(node.details.sections) && (
              <div className="flow-details-sections">
                {node.details.sections.map((section: any, index: number) => (
                  <div key={index} className="flow-details-section-item">
                    <div className="flow-details-section-label">Rule: {section.label}</div>
                    {section.lines.map((line: string, lineIndex: number) => (
                      <div key={lineIndex} className="flow-details-section-line">
                        {line}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {/* Simple key-value pairs (fallback for basic nodes) */}
            {!node.details.contentLines && !node.details.sections && (
              <div className="flow-details-properties">
                {node.details.object && (
                  <div className="flow-details-property">
                    <span className="flow-details-property-label">Object:</span>
                    <span className="flow-details-property-value">{node.details.object}</span>
                  </div>
                )}
                {node.details.actionName && (
                  <div className="flow-details-property">
                    <span className="flow-details-property-label">Action:</span>
                    <span className="flow-details-property-value">{node.details.actionName}</span>
                  </div>
                )}
                {node.details.actionType && (
                  <div className="flow-details-property">
                    <span className="flow-details-property-label">Type:</span>
                    <span className="flow-details-property-value">{node.details.actionType}</span>
                  </div>
                )}
                {node.details.flowName && (
                  <div className="flow-details-property">
                    <span className="flow-details-property-label">Flow:</span>
                    <span className="flow-details-property-value">{node.details.flowName}</span>
                  </div>
                )}
                {node.details.collectionReference && (
                  <div className="flow-details-property">
                    <span className="flow-details-property-label">Collection:</span>
                    <span className="flow-details-property-value">
                      {node.details.collectionReference}
                    </span>
                  </div>
                )}
                {node.details.iterationOrder && (
                  <div className="flow-details-property">
                    <span className="flow-details-property-label">Order:</span>
                    <span className="flow-details-property-value">
                      {node.details.iterationOrder}
                    </span>
                  </div>
                )}
                {node.details.inputReference && (
                  <div className="flow-details-property">
                    <span className="flow-details-property-label">Input:</span>
                    <span className="flow-details-property-value">
                      {node.details.inputReference}
                    </span>
                  </div>
                )}
                {node.details.apexClass && (
                  <div className="flow-details-property">
                    <span className="flow-details-property-label">Apex Class:</span>
                    <span className="flow-details-property-value">{node.details.apexClass}</span>
                  </div>
                )}
                {node.details.fieldCount !== undefined && (
                  <div className="flow-details-property">
                    <span className="flow-details-property-label">Fields:</span>
                    <span className="flow-details-property-value">{node.details.fieldCount}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Empty state */}
        {!node.description && (!node.details || Object.keys(node.details).length === 0) && (
          <div className="flow-details-empty">
            No additional details available for this element.
          </div>
        )}
      </div>
    </div>
  );
}
