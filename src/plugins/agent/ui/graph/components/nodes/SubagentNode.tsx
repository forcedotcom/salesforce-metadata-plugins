/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * SPDX-License-Identifier: Apache-2.0
 * For full license text, see the LICENSE file in the repo root or https://www.apache.org/licenses/LICENSE-2.0
 */

import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { GraphNode } from '../../ast/ast-to-graph';

export function SubagentNode({ data }: NodeProps<GraphNode>) {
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
