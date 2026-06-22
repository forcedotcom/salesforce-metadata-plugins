/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { JunctionNode } from './JunctionNode';
import { MetaInfoNode } from './MetaInfoNode';
import { StartAgentNode } from './StartAgentNode';
import { SubagentNode } from './SubagentNode';

export { JunctionNode, MetaInfoNode, StartAgentNode, SubagentNode };

/** Node type registry for React Flow. */
export const graphNodeTypes = {
  meta: MetaInfoNode,
  'start-agent': StartAgentNode,
  subagent: SubagentNode,
  junction: JunctionNode,
} as const;
