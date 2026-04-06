/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { FlowNodeData } from '../../../types/FlowMetadata';
import './FlowNode.css';

/**
 * Color mapping for different flow node types (matching flow-lens)
 * Pink: #F9548A - Data operations (Record CRUD)
 * Orange: #DD7A00 - Logic and control (Assignment, Decision, Loop)
 * Navy: #344568 - Code execution (Actions, Subflows, Orchestration)
 * Blue: #1B96FF - User interaction (Screens)
 */
const NODE_COLORS: Record<string, string> = {
  FlowStart: '#10b981',
  Assignment: '#DD7A00',
  Decision: '#DD7A00',
  Loop: '#DD7A00',
  RecordLookup: '#F9548A',
  RecordCreate: '#F9548A',
  RecordUpdate: '#F9548A',
  RecordDelete: '#F9548A',
  RecordRollback: '#F9548A',
  ActionCall: '#344568',
  ApexPluginCall: '#344568',
  Subflow: '#344568',
  OrchestratedStage: '#344568',
  CustomError: '#344568',
  Screen: '#1B96FF',
  CollectionProcessor: '#6b7280',
  Transform: '#6b7280',
  Wait: '#6b7280',
  Step: '#6b7280',
  End: '#6b7280',
};

export function FlowNode({ data, selected }: NodeProps<FlowNodeData>) {
  const backgroundColor = NODE_COLORS[data.type] || '#6b7280';
  const isEnd = data.type === 'End';
  const isStart = data.type === 'FlowStart';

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

  return (
    <div
      className={`flow-node flow-node-collapsed ${selected ? 'flow-node-selected' : ''}`}
      style={{ borderColor: backgroundColor }}
    >
      <Handle type="target" position={Position.Top} className="flow-node-handle" />

      <div className="flow-node-header" style={{ backgroundColor }}>
        <span className="flow-node-icon">{data.icon}</span>
        <span className="flow-node-type">{data.type}</span>
      </div>

      <div className="flow-node-content">
        <div className="flow-node-label">{data.label}</div>
      </div>

      {!isEnd && !isStart && <Handle type="source" position={Position.Bottom} className="flow-node-handle" />}
      {isStart && <Handle type="source" position={Position.Bottom} className="flow-node-handle" />}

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
