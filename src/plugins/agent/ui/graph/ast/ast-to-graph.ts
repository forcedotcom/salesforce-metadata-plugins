/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * SPDX-License-Identifier: Apache-2.0
 * For full license text, see the LICENSE file in the repo root or https://www.apache.org/licenses/LICENSE-2.0
 */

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
} from '../../../extract/ast-to-graph.js';
