/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type { SalesforceFlow } from '../../../types/FlowMetadata';
import { FlowDiagramGeneratorService } from '../../../services/FlowDiagramGeneratorService';
import './FlowHeader.css';

interface FlowHeaderProps {
  flow: SalesforceFlow;
  fileName: string;
}

export function FlowHeader({ flow, fileName }: FlowHeaderProps) {
  const diagramGenerator = new FlowDiagramGeneratorService();
  const stats = diagramGenerator.calculateStats(flow);
  const metadata = flow?.metadata || {};
  const statusClass = (metadata.status || '').toLowerCase();
  const statusIcon = metadata.status === 'Active' ? '✓' : '○';

  return (
    <div id="flow-header">
      <h1>
        <div className="flow-icon">⚡</div>
        {metadata.label || 'Unknown Flow'}
      </h1>

      {metadata.description && (
        <div className="description">
          <p>{metadata.description}</p>
        </div>
      )}

      <div className="metadata">
        <div className="metadata-item">
          <span className="metadata-label">Status</span>
          <span className="metadata-value">
            <span className={`status-badge status-${statusClass}`}>
              {statusIcon} {metadata.status || 'Unknown'}
            </span>
          </span>
        </div>
        <div className="metadata-item">
          <span className="metadata-label">Process Type</span>
          <span className="metadata-value">{metadata.processType || 'Unknown'}</span>
        </div>
        <div className="metadata-item">
          <span className="metadata-label">API Version</span>
          <span className="metadata-value">{metadata.apiVersion || 'Unknown'}</span>
        </div>
        <div className="metadata-item">
          <span className="metadata-label">File Name</span>
          <span className="metadata-value">{fileName}</span>
        </div>
      </div>

      <div className="stats">
        <div className="stat-card">
          <div className="stat-value">{stats.screens}</div>
          <div className="stat-label">Screens</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.decisions}</div>
          <div className="stat-label">Decisions</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.operations}</div>
          <div className="stat-label">Ops</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.variables}</div>
          <div className="stat-label">Vars</div>
        </div>
        <div className="interaction-hint">👆 Click any element to see details</div>
      </div>
    </div>
  );
}

