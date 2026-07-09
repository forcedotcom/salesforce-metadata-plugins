/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Parsed result of a namespaced reference like `@variables.foo.bar`.
 */
export interface RefSpec {
  /** The namespace (`variables`, `actions`, `subagent`, etc.) */
  namespace: string;
  /** The root identifier after the namespace (`foo` in `@variables.foo.bar`) */
  root: string;
  /** The full dotted path after the namespace (`foo.bar` in `@variables.foo.bar`) */
  path: string;
}

/**
 * Parse a `@namespace.path` reference into its components.
 *
 * Returns null for non-namespaced strings (no leading `@` or no dot).
 *
 * Examples:
 * - `@variables.foo` → `{namespace: 'variables', root: 'foo', path: 'foo'}`
 * - `@variables.row.field` → `{namespace: 'variables', root: 'row', path: 'row.field'}`
 * - `@actions.send_email` → `{namespace: 'actions', root: 'send_email', path: 'send_email'}`
 * - `plain text` → `null`
 * - `@nonamespace` → `null` (missing dot)
 */
export function parseNamespacedRef(s: string): RefSpec | null {
  if (!s.startsWith('@')) {
    return null;
  }
  const dot = s.indexOf('.');
  if (dot < 0) {
    return null;
  }
  const namespace = s.slice(1, dot);
  const path = s.slice(dot + 1);
  const root = path.split('.')[0];
  return { namespace, root, path };
}
