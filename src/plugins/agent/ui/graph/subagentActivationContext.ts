/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { createContext } from 'react';
import type { SubagentNodeData } from '../../extract/ast-to-graph.js';

/**
 * Context for opening the detail overlay from a subagent node. React Flow's
 * `onNodeClick` only fires on pointer events, so the node component reaches
 * for this callback to handle keyboard activation (Enter / Space). The
 * provider lives in `<Graph>` and forwards to the same handler `onNodeClick`
 * uses, so click and keyboard paths converge.
 */
export const SubagentActivationContext = createContext<((data: SubagentNodeData) => void) | null>(
  null
);
