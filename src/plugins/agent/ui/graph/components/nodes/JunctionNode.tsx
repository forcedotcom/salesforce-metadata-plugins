/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { Handle, Position } from '@xyflow/react';

/**
 * Invisible 1×1 elbow node used by the grid layout to share a vertical trunk
 * across many subagents. Renders nothing visible — only the four handles, so
 * incoming/outgoing edges have an anchor on the right side of the trunk.
 */
export function JunctionNode() {
  return (
    <div className="agent-node-junction">
      <Handle type="target" position={Position.Top} id="top" />
      <Handle type="source" position={Position.Bottom} id="bottom" />
      <Handle type="source" position={Position.Right} id="right" />
      <Handle type="source" position={Position.Left} id="left" />
    </div>
  );
}
