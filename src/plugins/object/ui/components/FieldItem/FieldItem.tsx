/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type { SalesforceField } from '../../../../../types/SalesforceObjectMetadata';
import './FieldItem.css';

interface FieldItemProps {
  field: SalesforceField;
}

export function FieldItem({ field }: FieldItemProps) {
  const isRequired = field.required;
  const isRelationship = field.type === 'MasterDetail' || field.type === 'Lookup';

  return (
    <div className="field-item">
      <div className="field-name">
        {field.fullName}
        {isRequired && <span className="required-badge">REQUIRED</span>}
      </div>
      <div className="field-type">{field.type}</div>
      {field.description && (
        <div className="field-detail">
          <strong>Description:</strong> {field.description}
        </div>
      )}
      {field.length && (
        <div className="field-detail">
          <strong>Length:</strong> {field.length}
        </div>
      )}
      {field.referenceTo && (
        <div className="field-detail">
          <strong>References:</strong> {field.referenceTo}
        </div>
      )}
      {isRelationship && (
        <div className="relationship-badge">
          {field.type} → {field.referenceTo || 'N/A'}
        </div>
      )}
    </div>
  );
}

