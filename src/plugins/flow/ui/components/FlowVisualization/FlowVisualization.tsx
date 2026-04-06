/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { FlowCanvas } from '../FlowCanvas/FlowCanvas';
import { FlowMetadata } from '../../../types/FlowMetadata';
import './FlowVisualization.css';

interface FlowVisualizationProps {
  data: FlowMetadata;
}

export default function FlowVisualization({ data }: FlowVisualizationProps) {
  return (
    <div className="flow-visualization">
      <div className="flow-header">
        <h2>{data.label || data.name}</h2>
        {data.processType && <span className="process-type">{data.processType}</span>}
      </div>
      <FlowCanvas data={data} />
    </div>
  );
}
