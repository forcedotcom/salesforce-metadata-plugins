/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { FLOW_TYPES, INTENT_NODE_TYPES, EDGE_KINDS, type IntentFlow } from './IntentFlow.js';

export interface IntentFlowValidationError {
  path: string;
  code: string;
  /** Content-free description suitable for logs and cross-extension failures. */
  message: string;
}

export interface IntentFlowValidationResult {
  valid: boolean;
  errors: IntentFlowValidationError[];
  warnings: IntentFlowValidationError[];
}

/**
 * Content-free failure raised by {@link assertIntentFlow}. The full validation
 * result remains local to the validator; callers receive only the fixed code
 * vocabulary and the total number of errors, which are safe for telemetry.
 */
export class IntentFlowValidationFailure extends Error {
  public readonly codes: readonly string[];
  public readonly errorCount: number;

  public constructor(errors: readonly IntentFlowValidationError[]) {
    const codes = Object.freeze([...new Set(errors.map((error) => error.code))].sort());
    super(`Invalid IntentFlow (${codes.join(', ')}).`);
    this.name = 'IntentFlowValidationFailure';
    this.codes = codes;
    this.errorCount = errors.length;
  }
}

const NODE_TYPES = new Set<string>(INTENT_NODE_TYPES);
const EDGE_KIND_SET = new Set<string>(EDGE_KINDS);
const FLOW_TYPE_SET = new Set<string>(FLOW_TYPES);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0;
}

/** Reject hostile object graphs without evaluating accessors. */
function inspectObjectGraph(root: unknown): IntentFlowValidationError[] {
  const errors: IntentFlowValidationError[] = [];
  const seen = new WeakSet<object>();
  const stack: Array<{ value: unknown; path: string }> = [{ value: root, path: '' }];

  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    const { value, path } = entry;
    if (typeof value !== 'object' || value === null) {
      continue;
    }
    if (seen.has(value)) {
      errors.push({
        path,
        code: 'REPEATED_REFERENCE',
        message: 'repeated object references are not allowed.',
      });
      continue;
    }
    seen.add(value);
    const isArray = Array.isArray(value);
    const prototype = Reflect.getPrototypeOf(value);
    if (
      (!isArray && prototype !== Object.prototype && prototype !== null) ||
      (isArray && prototype !== Array.prototype)
    ) {
      errors.push({ path, code: 'UNEXPECTED_PROTOTYPE', message: 'unexpected object prototype.' });
      continue;
    }

    for (const key of Reflect.ownKeys(value)) {
      if (isArray && key === 'length') {
        continue;
      }
      // Object member names are user-controlled. Keep them out of paths even
      // when reporting an accessor, while array indexes remain structural.
      const childPath = isArray && typeof key === 'string' ? `${path}[${key}]` : '<property>';
      if (typeof key !== 'string') {
        errors.push({ path, code: 'SYMBOL_KEY', message: 'symbol keys are not allowed.' });
        continue;
      }
      if (FORBIDDEN_KEYS.has(key)) {
        errors.push({ path: key, code: 'FORBIDDEN_KEY', message: 'forbidden own key.' });
        continue;
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !('value' in descriptor) || descriptor.get || descriptor.set) {
        errors.push({
          path: childPath,
          code: 'ACCESSOR_PROPERTY',
          message: 'accessor properties are not allowed.',
        });
        continue;
      }
      stack.push({ value: descriptor.value, path: childPath });
    }
  }
  return errors;
}

export function validateIntentFlow(value: unknown): IntentFlowValidationResult {
  const errors = inspectObjectGraph(value);
  const warnings: IntentFlowValidationError[] = [];
  const err = (path: string, code: string, message: string) => errors.push({ path, code, message });
  const warn = (path: string, code: string, message: string) =>
    warnings.push({ path, code, message });

  if (errors.length > 0) {
    return { valid: false, errors, warnings };
  }
  if (!isObject(value)) {
    return {
      valid: false,
      errors: [{ path: '', code: 'ROOT_TYPE', message: 'IntentFlow must be a JSON object.' }],
      warnings,
    };
  }

  if (!isNonEmptyString(value.flowLabel)) {
    err('flowLabel', 'FLOW_LABEL', 'must be a non-empty string.');
  }
  if (value.flowDescription !== undefined && typeof value.flowDescription !== 'string') {
    err('flowDescription', 'FLOW_DESCRIPTION', 'must be a string when present.');
  }
  if (
    value.flowType !== undefined &&
    (typeof value.flowType !== 'string' || !FLOW_TYPE_SET.has(value.flowType))
  ) {
    err('flowType', 'FLOW_TYPE', 'must be a supported flow type when present.');
  }
  if (value.intentSummary !== undefined) {
    if (!Array.isArray(value.intentSummary)) {
      err('intentSummary', 'INTENT_SUMMARY_TYPE', 'must be an array of strings when present.');
    } else {
      value.intentSummary.forEach((entry, i) => {
        if (typeof entry !== 'string') {
          err(`intentSummary[${i}]`, 'INTENT_SUMMARY_ENTRY', 'must be a string.');
        }
      });
    }
  }

  const nodeIds = new Set<string>();
  const nodeTypes = new Map<string, string>();
  if (!Array.isArray(value.nodes)) {
    err('nodes', 'NODES_TYPE', 'must be an array.');
  } else {
    if (value.nodes.length === 0) {
      err('nodes', 'NODES_EMPTY', 'must contain at least one node.');
    }
    value.nodes.forEach((node, i) => {
      const p = `nodes[${i}]`;
      if (!isObject(node)) {
        return err(p, 'NODE_TYPE', 'must be an object.');
      }
      if (!isNonEmptyString(node.id)) {
        err(`${p}.id`, 'NODE_ID', 'must be a non-empty string.');
      } else if (nodeIds.has(node.id)) {
        err(`${p}.id`, 'DUPLICATE_NODE_ID', 'duplicate node id.');
      } else {
        nodeIds.add(node.id);
        if (typeof node.type === 'string') {
          nodeTypes.set(node.id, node.type);
        }
      }
      if (!isNonEmptyString(node.label)) {
        err(`${p}.label`, 'NODE_LABEL', 'must be a non-empty string.');
      }
      if (!isNonEmptyString(node.type) || !NODE_TYPES.has(node.type)) {
        err(`${p}.type`, 'NODE_KIND', 'must be a supported node type.');
      }
      if (node.intent !== undefined && typeof node.intent !== 'string') {
        err(`${p}.intent`, 'NODE_INTENT', 'must be a string when present.');
      }
    });
  }

  const adjacency = new Map<string, Set<string>>();
  const weakAdjacency = new Map<string, Set<string>>();
  const indegreeWithoutLoopBack = new Map<string, number>();
  for (const id of nodeIds) {
    adjacency.set(id, new Set());
    weakAdjacency.set(id, new Set());
    indegreeWithoutLoopBack.set(id, 0);
  }
  const orderedPairs = new Map<string, Set<string>>();
  const incidentNodeIds = new Set<string>();
  if (!Array.isArray(value.edges)) {
    err('edges', 'EDGES_TYPE', 'must be an array.');
  } else {
    value.edges.forEach((edge, i) => {
      const p = `edges[${i}]`;
      if (!isObject(edge)) {
        return err(p, 'EDGE_TYPE', 'must be an object.');
      }
      const fromValid = isNonEmptyString(edge.from);
      const toValid = isNonEmptyString(edge.to);
      if (!fromValid) {
        err(`${p}.from`, 'EDGE_FROM', 'must be a non-empty string.');
      } else if (nodeIds.size > 0 && !nodeIds.has(edge.from as string)) {
        err(`${p}.from`, 'UNKNOWN_EDGE_ENDPOINT', 'references an unknown node id.');
      }
      if (!toValid) {
        err(`${p}.to`, 'EDGE_TO', 'must be a non-empty string.');
      } else if (nodeIds.size > 0 && !nodeIds.has(edge.to as string)) {
        err(`${p}.to`, 'UNKNOWN_EDGE_ENDPOINT', 'references an unknown node id.');
      }
      if (edge.label !== undefined && typeof edge.label !== 'string') {
        err(`${p}.label`, 'EDGE_LABEL', 'must be a string when present.');
      }
      if (
        edge.kind !== undefined &&
        (typeof edge.kind !== 'string' || !EDGE_KIND_SET.has(edge.kind))
      ) {
        err(`${p}.kind`, 'EDGE_KIND', 'must be a supported edge kind when present.');
      }

      if (
        fromValid &&
        toValid &&
        nodeIds.has(edge.from as string) &&
        nodeIds.has(edge.to as string)
      ) {
        const from = edge.from as string;
        const to = edge.to as string;
        let targets = orderedPairs.get(from);
        if (!targets) {
          orderedPairs.set(from, (targets = new Set()));
        }
        if (targets.has(to)) {
          err(p, 'DUPLICATE_EDGE', 'duplicate ordered edge endpoints.');
        } else {
          targets.add(to);
        }
        adjacency.get(from)!.add(to);
        weakAdjacency.get(from)!.add(to);
        weakAdjacency.get(to)!.add(from);
        incidentNodeIds.add(from);
        incidentNodeIds.add(to);
        if (edge.kind !== 'loop-back') {
          indegreeWithoutLoopBack.set(to, indegreeWithoutLoopBack.get(to)! + 1);
        }
      }
    });
  }

  const groupedNodeIds = new Set<string>();
  if (value.groups !== undefined) {
    if (!Array.isArray(value.groups)) {
      err('groups', 'GROUPS_TYPE', 'must be an array when present.');
    } else {
      const groupIds = new Set<string>();
      value.groups.forEach((group, i) => {
        const p = `groups[${i}]`;
        if (!isObject(group)) {
          return err(p, 'GROUP_TYPE', 'must be an object.');
        }
        if (!isNonEmptyString(group.id)) {
          err(`${p}.id`, 'GROUP_ID', 'must be a non-empty string.');
        } else if (groupIds.has(group.id)) {
          err(`${p}.id`, 'DUPLICATE_GROUP_ID', 'duplicate group id.');
        } else {
          groupIds.add(group.id);
        }
        if (!isNonEmptyString(group.description)) {
          err(`${p}.description`, 'GROUP_DESCRIPTION', 'must be a non-empty string.');
        }
        if (!Array.isArray(group.memberNodeIds)) {
          err(`${p}.memberNodeIds`, 'GROUP_MEMBERS_TYPE', 'must be an array.');
          return;
        }
        const members = new Set<string>();
        group.memberNodeIds.forEach((ref, j) => {
          if (!isNonEmptyString(ref)) {
            err(`${p}.memberNodeIds[${j}]`, 'GROUP_MEMBER', 'must be a non-empty string.');
          } else if (!nodeIds.has(ref)) {
            err(
              `${p}.memberNodeIds[${j}]`,
              'UNKNOWN_GROUP_MEMBER',
              'references an unknown node id.'
            );
          } else {
            members.add(ref);
            groupedNodeIds.add(ref);
          }
        });
        if (members.size === 0) {
          err(`${p}.memberNodeIds`, 'EMPTY_GROUP', 'must contain at least one node.');
        } else if (members.size > 1) {
          const first = members.values().next().value as string;
          const reached = new Set([first]);
          const queue = [first];
          for (let cursor = 0; cursor < queue.length; cursor += 1) {
            for (const next of weakAdjacency.get(queue[cursor]) ?? []) {
              if (members.has(next) && !reached.has(next)) {
                reached.add(next);
                queue.push(next);
              }
            }
          }
          if (reached.size !== members.size) {
            err(
              `${p}.memberNodeIds`,
              'DISCONNECTED_GROUP',
              'members must form a connected induced subgraph.'
            );
          }
        }
      });
    }
  }

  const starts = [...nodeTypes].filter(([, type]) => type === 'start').map(([id]) => id);
  if (starts.length === 0) {
    warn('nodes', 'NO_START_NODE', 'no start node; deterministic fallback layout will be used.');
    if ([...nodeIds].some((id) => !incidentNodeIds.has(id) && !groupedNodeIds.has(id))) {
      warn(
        'nodes',
        'ORPHAN_NODE',
        'one or more nodes have no edge connection or group membership.'
      );
    }
  } else if (starts.length > 1) {
    err('nodes', 'MULTIPLE_START_NODES', 'must contain at most one start node.');
  }
  if (starts.length === 1 && errors.length === 0) {
    const reached = new Set([starts[0]]);
    const queue = [starts[0]];
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      for (const next of adjacency.get(queue[cursor]) ?? []) {
        if (!reached.has(next)) {
          reached.add(next);
          queue.push(next);
        }
      }
    }
    if (reached.size !== nodeIds.size) {
      err('nodes', 'UNREACHABLE_NODE', 'all nodes must be reachable from the start node.');
    }
  }
  if (nodeIds.size > 0 && ![...indegreeWithoutLoopBack.values()].some((degree) => degree === 0)) {
    warn('edges', 'NO_LAYOUT_ROOT', 'no layout root; deterministic fallback layout will be used.');
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function isIntentFlow(value: unknown): value is IntentFlow {
  return validateIntentFlow(value).valid;
}

export function assertIntentFlow(value: unknown): IntentFlow {
  const { valid, errors } = validateIntentFlow(value);
  if (!valid) {
    throw new IntentFlowValidationFailure(errors);
  }
  return value as IntentFlow;
}
