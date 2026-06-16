/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Structural type for the parsed `.agent` AST (the `ast` of the `Document`
 * returned by `@sf-agentscript/agentforce`'s `parse`). We use a loose shape here
 * rather than the package's deeply-generic, schema-inferred AST type because
 * the visualizer only reads a handful of well-known top-level keys — config,
 * start_agent, subagent, topic — by duck-typing, and coupling to the full
 * inferred type would be brittle without buying us anything.
 */
export interface AgentScriptAST {
  config?: unknown;
  start_agent?: unknown;
  subagent?: unknown;
  /** Deprecated v65 keyword for `subagent`. */
  topic?: unknown;
}
