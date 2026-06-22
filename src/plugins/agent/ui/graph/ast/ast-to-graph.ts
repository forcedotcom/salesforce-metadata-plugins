/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Re-export shim for the extraction module.
 *
 * The extraction logic itself lives in `src/plugins/agent/extract/` so it
 * survives Vite's `emptyOutDir` wipe of the webview build folder. The
 * webview only needs the TYPES — it never calls the extraction function
 * (the host pre-builds the graph and ships JSON over postMessage).
 */
export type {
  GraphNode,
  GraphEdge,
  GraphNodeData,
  GraphNodeType,
  MetaNodeData,
  StartAgentNodeData,
  SubagentNodeData,
  JunctionNodeData,
  MetaGraphNode,
  StartAgentGraphNode,
  SubagentGraphNode,
  JunctionGraphNode,
} from '../../../extract/ast-to-graph.js';
