/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { StartAgentGraphNode } from '../../ast/ast-to-graph';

export function StartAgentNode({ data }: NodeProps<StartAgentGraphNode>) {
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
