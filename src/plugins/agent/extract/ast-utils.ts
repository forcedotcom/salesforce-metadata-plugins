/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Structural type for the parsed `.agent` AST (the `ast` of the `Document`
 * returned by `@sf-agentscript/agentforce`'s `parse`). We use a loose shape
 * here rather than the package's deeply-generic, schema-inferred AST type
 * because the visualizer only reads a handful of well-known top-level keys
 * by duck-typing, and coupling to the full inferred type would be brittle
 * without buying us anything.
 *
 * Each top-level key is typed as `AstBlock | undefined` so consumers see
 * "this might be missing or might be the parser's CST/parsed-block shape"
 * rather than `unknown` — the runtime guards in `ast-to-graph.ts` still
 * verify the duck-typed `NamedMap` shape before iterating.
 */

/**
 * A leaf field as the parser emits it: `{ value: T, ...metadata }`. The
 * extractor only reads `.value` and treats anything else as missing.
 */
export interface AstField<T = unknown> {
  value?: T;
}

/**
 * A parsed block (the per-entry value inside a NamedMap). The extractor
 * reads `label`, `description`, `actions`, and `reasoning` — all are
 * optional and individually guarded at runtime.
 */
export type AstBlock = Record<string, unknown>;

/**
 * The named-collection container the parser emits for `start_agent` /
 * `subagent` / `topic` blocks (`CollectionBlockNode`). We don't import the
 * parser's class here — duck-typing in `isNamedMapLike` is the runtime
 * source of truth.
 */
export interface AstNamedMap<V = AstBlock> {
  has(key: string): boolean;
  get(key: string): V | undefined;
  keys(): IterableIterator<string>;
  [Symbol.iterator](): IterableIterator<[string, V]>;
}

export interface AgentScriptAST {
  /** Optional source-name annotation the host can attach for fallback labels. */
  __sourceName?: string;
  config?: AstBlock;
  /**
   * Top-level `system:` block (sibling of `config`). Carries the agent-level
   * `instructions` template plus `messages.welcome` / `messages.error`.
   */
  system?: AstBlock;
  /** Top-level `variables:` block — each entry's value is the typed declaration. */
  variables?: AstNamedMap;
  start_agent?: AstNamedMap;
  subagent?: AstNamedMap;
  /** Deprecated v65 keyword for `subagent`. */
  topic?: AstNamedMap;
}
