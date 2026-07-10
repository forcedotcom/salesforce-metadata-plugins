/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { GraphNode, GraphEdge } from '../extract/ast-to-graph.js';

/**
 * Agent script payload handed from the host to the webview.
 *
 * The host parses the `.agent` source via the JS-only browser bundle of
 * `@sf-agentscript/agentforce` (works in Node and webviews alike), runs the
 * AST → graph extraction, and ships the resulting plain-JSON graph
 * payload. The webview just runs dagre + React Flow — no parser, no AST,
 * tiny bundle.
 *
 * Only successful parses produce this shape — when the parser reports
 * `hasErrors`, `AgentParser.parse()` throws a `Parsing` error with the
 * diagnostic messages so the host surfaces a real failure instead of
 * shipping an empty graph.
 */
export interface AgentScriptData {
  /** Original `.agent` file path (used for context in the UI). */
  filePath: string;
  /** Pre-extracted overview graph (host-built, JSON-safe). */
  graph: {
    nodes: GraphNode[];
    edges: GraphEdge[];
  };
}
