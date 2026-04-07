/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { FlowNodeData } from '../../../types/FlowMetadata';
import { NODE_TYPE_CONFIG } from './FlowNodeConfig.js';
import './FlowNode.css';

export function FlowNode({ data, selected }: NodeProps<FlowNodeData>) {
  const config = NODE_TYPE_CONFIG[data.type];
  const isEnd = data.type === 'End';
  const isStart = data.type === 'FlowStart';
  const isDiamond = config?.shape === 'diamond';

  // Node types that can have fault connectors
  const canHaveFault = [
    'RecordLookup',
    'RecordCreate',
    'RecordUpdate',
    'RecordDelete',
    'ActionCall',
    'ApexPluginCall',
    'Wait',
  ].includes(data.type);

  // Special rendering for END nodes
  if (isEnd) {
    return (
      <div className="flow-node-end">
        <Handle type="target" position={Position.Top} className="flow-node-handle" />
        <div className="flow-node-end-circle">
          <div className="flow-node-end-square" />
        </div>
      </div>
    );
  }

  // Get icon component
  const IconComponent = config?.icon;
  const color = config?.color || '#6b7280';

  return (
    <div className={`flow-node flow-node-collapsed ${selected ? 'flow-node-selected' : ''}`}>
      <Handle type="target" position={Position.Top} className="flow-node-handle" />

      <div className="flow-node-body">
        {/* Icon container - square, circle, or diamond */}
        <div
          className={`flow-node-icon-container ${isDiamond ? 'flow-node-icon-diamond' : config?.shape === 'circle' ? 'flow-node-icon-circle' : 'flow-node-icon-square'}`}
          style={{ backgroundColor: color }}
        >
          {IconComponent && <IconComponent />}
        </div>

        {/* Node label */}
        <div className="flow-node-label-container">
          <div className="flow-node-label">{data.label}</div>
          <div className="flow-node-type-label">{data.type}</div>
        </div>
      </div>

      {!isEnd && <Handle type="source" position={Position.Bottom} className="flow-node-handle" />}

      {/* Fault connector handle on the right side for nodes that support it */}
      {canHaveFault && (
        <Handle
          type="source"
          position={Position.Right}
          id="fault"
          className="flow-node-handle flow-node-fault-handle"
        />
      )}
    </div>
  );
}
