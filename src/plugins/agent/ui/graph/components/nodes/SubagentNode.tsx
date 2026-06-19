/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { SubagentGraphNode } from '../../ast/ast-to-graph';

export function SubagentNode({ data }: NodeProps<SubagentGraphNode>) {
  const actionsCount = data.actionsCount ?? 0;

  return (
    <div className="agent-node-subagent">
      <Handle type="target" position={Position.Top} id="top" />

      <div className="agent-node-subagent__row">
        <span className="agent-node-subagent__icon" aria-hidden>
          #
        </span>
        <div className="agent-node-subagent__heading">
          <div className="agent-node-subagent__title">{data.label}</div>
          <div className="agent-node-subagent__subtitle">subagent</div>
        </div>
      </div>
      
      <div className="agent-node-subagent__action-pill">
        ▶ {actionsCount} {actionsCount === 1 ? 'Action' : 'Actions'}
      </div>

     {data.description && (
        <div className="agent-node-popover">{data.description}</div>
      )}

    </div>
  );
}
