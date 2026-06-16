/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * SPDX-License-Identifier: Apache-2.0
 * For full license text, see the LICENSE file in the repo root or https://www.apache.org/licenses/LICENSE-2.0
 */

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
