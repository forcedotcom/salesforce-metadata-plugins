/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Zero-dependency runtime validator for the {@link IntentFlow} contract.
 *
 * A JSON Schema covers structural shape, but a few invariants are not
 * expressible in Draft-07 alone:
 *   - **referential integrity** — every edge endpoint and group member must name
 *     an existing node `id`;
 *   - **id uniqueness** — node `id`s (and group `id`s) must be unique.
 *
 * This validator enforces both the structural shape AND those cross-references,
 * with no runtime deps, so the Flow Jam host and the visualizer plugin can guard
 * a payload before use without bundling ajv.
 *
 * Tracking: @W-23729683@
 */

import { FLOW_TYPES, INTENT_NODE_TYPES, EDGE_KINDS, type IntentFlow } from './IntentFlow.js';

/** A single validation problem, with a JSON-path-ish pointer to the offending location. */
export interface IntentFlowValidationError {
  /** Location of the problem, e.g. `"edges[2].to"` or `"nodes[0].id"`. */
  path: string;
  /** Human-readable description of what is wrong. */
  message: string;
}

/** Result of {@link validateIntentFlow}. */
export interface IntentFlowValidationResult {
  valid: boolean;
  errors: IntentFlowValidationError[];
}

const NODE_TYPES = new Set<string>(INTENT_NODE_TYPES);
const EDGE_KIND_SET = new Set<string>(EDGE_KINDS);
const FLOW_TYPE_SET = new Set<string>(FLOW_TYPES);

/**
 * Own keys that must never appear on an untrusted payload. `JSON.parse` turns a
 * literal `"__proto__"` into an OWN data property (not a prototype mutation), but
 * carrying `__proto__` / `constructor` / `prototype` as own keys is a
 * prototype-pollution smell and never appears on a legitimate IntentFlow — so we
 * reject fail-loud rather than pass the object through untouched.
 */
const FORBIDDEN_OWN_KEYS = ['__proto__', 'constructor', 'prototype'] as const;

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0;
}

/**
 * Validate an unknown value against the {@link IntentFlow} contract.
 *
 * Collects ALL problems rather than throwing on the first — callers get a
 * complete picture. Returns `{ valid: true, errors: [] }` on success.
 *
 * @param value - the parsed JSON (or any value) to validate.
 */
export function validateIntentFlow(value: unknown): IntentFlowValidationResult {
  const errors: IntentFlowValidationError[] = [];
  const err = (path: string, message: string) => errors.push({ path, message });

  if (!isObject(value)) {
    return { valid: false, errors: [{ path: '', message: 'IntentFlow must be a JSON object.' }] };
  }

  // --- prototype-pollution guard ---
  // Reject dangerous OWN keys up front (see FORBIDDEN_OWN_KEYS). Use
  // getOwnPropertyNames so a JSON.parse'd own `__proto__` is seen regardless of
  // enumerability.
  const ownKeys = Object.getOwnPropertyNames(value);
  for (const key of FORBIDDEN_OWN_KEYS) {
    if (ownKeys.includes(key)) {
      err(key, `forbidden key: "${key}" must not appear as an own property.`);
    }
  }

  // --- flowLabel ---
  if (!isNonEmptyString(value.flowLabel)) {
    err('flowLabel', 'must be a non-empty string.');
  }

  // --- flowDescription (optional) ---
  if (value.flowDescription !== undefined && typeof value.flowDescription !== 'string') {
    err('flowDescription', 'must be a string when present.');
  }

  // --- flowType (optional) ---
  if (value.flowType !== undefined) {
    if (typeof value.flowType !== 'string' || !FLOW_TYPE_SET.has(value.flowType)) {
      err(
        'flowType',
        `must be one of ${FLOW_TYPES.map((t) => `"${t}"`).join(' | ')} when present.`
      );
    }
  }

  // --- intentSummary (optional) ---
  if (value.intentSummary !== undefined) {
    if (!Array.isArray(value.intentSummary)) {
      err('intentSummary', 'must be an array of strings when present.');
    } else {
      value.intentSummary.forEach((entry, i) => {
        if (typeof entry !== 'string') {
          err(`intentSummary[${i}]`, 'must be a string.');
        }
      });
    }
  }

  // --- nodes ---
  const nodeIds = new Set<string>();
  if (!Array.isArray(value.nodes)) {
    err('nodes', 'must be an array.');
  } else {
    if (value.nodes.length === 0) {
      err('nodes', 'must contain at least one node.');
    }
    value.nodes.forEach((node, i) => {
      const p = `nodes[${i}]`;
      if (!isObject(node)) {
        err(p, 'must be an object.');
        return;
      }
      if (!isNonEmptyString(node.id)) {
        err(`${p}.id`, 'must be a non-empty string.');
      } else if (nodeIds.has(node.id)) {
        err(`${p}.id`, `duplicate node id "${node.id}".`);
      } else {
        nodeIds.add(node.id);
      }
      if (!isNonEmptyString(node.label)) {
        err(`${p}.label`, 'must be a non-empty string.');
      }
      if (!isNonEmptyString(node.type) || !NODE_TYPES.has(node.type)) {
        err(`${p}.type`, `must be one of ${INTENT_NODE_TYPES.map((t) => `"${t}"`).join(' | ')}.`);
      }
      if (node.intent !== undefined && typeof node.intent !== 'string') {
        err(`${p}.intent`, 'must be a string when present.');
      }
    });
  }

  // --- edges (structure + referential integrity) ---
  if (!Array.isArray(value.edges)) {
    err('edges', 'must be an array.');
  } else {
    value.edges.forEach((edge, i) => {
      const p = `edges[${i}]`;
      if (!isObject(edge)) {
        err(p, 'must be an object.');
        return;
      }
      for (const endpoint of ['from', 'to'] as const) {
        const ref = edge[endpoint];
        if (!isNonEmptyString(ref)) {
          err(`${p}.${endpoint}`, 'must be a non-empty string.');
        } else if (nodeIds.size > 0 && !nodeIds.has(ref)) {
          err(`${p}.${endpoint}`, `references unknown node id "${ref}".`);
        }
      }
      if (edge.label !== undefined && typeof edge.label !== 'string') {
        err(`${p}.label`, 'must be a string when present.');
      }
      if (
        edge.kind !== undefined &&
        (typeof edge.kind !== 'string' || !EDGE_KIND_SET.has(edge.kind))
      ) {
        err(
          `${p}.kind`,
          `must be one of ${EDGE_KINDS.map((k) => `"${k}"`).join(' | ')} when present.`
        );
      }
    });
  }

  // --- groups (optional; structure + referential integrity) ---
  if (value.groups !== undefined) {
    if (!Array.isArray(value.groups)) {
      err('groups', 'must be an array when present.');
    } else {
      const groupIds = new Set<string>();
      value.groups.forEach((group, i) => {
        const p = `groups[${i}]`;
        if (!isObject(group)) {
          err(p, 'must be an object.');
          return;
        }
        if (!isNonEmptyString(group.id)) {
          err(`${p}.id`, 'must be a non-empty string.');
        } else if (groupIds.has(group.id)) {
          err(`${p}.id`, `duplicate group id "${group.id}".`);
        } else {
          groupIds.add(group.id);
        }
        if (!isNonEmptyString(group.description)) {
          err(`${p}.description`, 'must be a non-empty string.');
        }
        if (!Array.isArray(group.memberNodeIds)) {
          err(`${p}.memberNodeIds`, 'must be an array.');
        } else {
          group.memberNodeIds.forEach((ref, j) => {
            if (!isNonEmptyString(ref)) {
              err(`${p}.memberNodeIds[${j}]`, 'must be a non-empty string.');
            } else if (nodeIds.size > 0 && !nodeIds.has(ref)) {
              err(`${p}.memberNodeIds[${j}]`, `references unknown node id "${ref}".`);
            }
          });
        }
      });
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Narrowing wrapper around {@link validateIntentFlow}: returns a type predicate
 * so callers can use it as a guard.
 */
export function isIntentFlow(value: unknown): value is IntentFlow {
  return validateIntentFlow(value).valid;
}

/**
 * Validate and return the value typed as {@link IntentFlow}, or throw an `Error`
 * whose message enumerates every problem. Convenient for the host's write path
 * and the plugin's parse path, where an invalid payload should fail loudly.
 */
export function assertIntentFlow(value: unknown): IntentFlow {
  const { valid, errors } = validateIntentFlow(value);
  if (!valid) {
    const detail = errors.map((e) => `  - ${e.path || '(root)'}: ${e.message}`).join('\n');
    throw new Error(`Invalid IntentFlow:\n${detail}`);
  }
  return value as IntentFlow;
}
