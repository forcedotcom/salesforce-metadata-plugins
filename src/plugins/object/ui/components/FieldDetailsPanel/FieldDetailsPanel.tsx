/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type { SalesforceObject, SalesforceField } from '../../../../../types/SalesforceObjectMetadata';
import { FieldItem } from '../FieldItem/FieldItem';
import './FieldDetailsPanel.css';

interface FieldDetailsPanelProps {
  selectedObject: SalesforceObject | null;
  onClose: () => void;
}

export function FieldDetailsPanel({ selectedObject, onClose }: FieldDetailsPanelProps) {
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
    <div id="field-details-panel" className={selectedObject ? 'open' : ''}>
      <button className="close-button" onClick={onClose}>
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
  );
}

