/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * SPDX-License-Identifier: Apache-2.0
 * For full license text, see the LICENSE file in the repo root or https://www.apache.org/licenses/LICENSE-2.0
 */

import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { GraphNode } from '../../ast/ast-to-graph';

export function StartAgentNode({ data }: NodeProps<GraphNode>) {
  return (
    <div className="agent-node-start">
      <Handle type="target" position={Position.Top} id="top" />

      <span className="agent-node-start__icon" aria-hidden>
        #
      </span>
      <div className="agent-node-start__heading">
        <div className="agent-node-start__title">{data.label}</div>
        <div className="agent-node-start__subtitle">Start Agent</div>
      </div>
      
      {data.description && (
              <div className="agent-node-popover">{data.description}</div>
            )}
      <Handle type="source" position={Position.Bottom} id="bottom" />
    </div>
  );
}
