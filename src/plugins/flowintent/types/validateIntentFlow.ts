/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  FLOW_TYPES,
  INTENT_NODE_TYPES,
  EDGE_KINDS,
  type EdgeKind,
  type IntentFlow,
} from './IntentFlow.js';
import { analyzeIntentFlowGraph, hasDirectedPath } from './analyzeIntentFlowGraph.js';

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
        errors.push({ path: '<property>', code: 'FORBIDDEN_KEY', message: 'forbidden own key.' });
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
  let graphStructureValid = true;
  if (!Array.isArray(value.nodes)) {
    err('nodes', 'NODES_TYPE', 'must be an array.');
    graphStructureValid = false;
  } else {
    if (value.nodes.length === 0) {
      err('nodes', 'NODES_EMPTY', 'must contain at least one node.');
    }
    value.nodes.forEach((node, i) => {
      const p = `nodes[${i}]`;
      if (!isObject(node)) {
        graphStructureValid = false;
        return err(p, 'NODE_TYPE', 'must be an object.');
      }
      if (!isNonEmptyString(node.id)) {
        graphStructureValid = false;
        err(`${p}.id`, 'NODE_ID', 'must be a non-empty string.');
      } else if (nodeIds.has(node.id)) {
        graphStructureValid = false;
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
        graphStructureValid = false;
        err(`${p}.type`, 'NODE_KIND', 'must be a supported node type.');
      }
      if (node.intent !== undefined && typeof node.intent !== 'string') {
        err(`${p}.intent`, 'NODE_INTENT', 'must be a string when present.');
      }
    });
  }

  const weakAdjacency = new Map<string, Set<string>>();
  for (const id of nodeIds) {
    weakAdjacency.set(id, new Set());
  }
  const validGraphEdges: Array<{ from: string; to: string; kind?: EdgeKind; index: number }> = [];
  const edgeSignatures = new Set<string>();
  const incidentNodeIds = new Set<string>();
  if (!Array.isArray(value.edges)) {
    err('edges', 'EDGES_TYPE', 'must be an array.');
    graphStructureValid = false;
  } else {
    value.edges.forEach((edge, i) => {
      const p = `edges[${i}]`;
      if (!isObject(edge)) {
        graphStructureValid = false;
        return err(p, 'EDGE_TYPE', 'must be an object.');
      }
      const fromValid = isNonEmptyString(edge.from);
      const toValid = isNonEmptyString(edge.to);
      if (!fromValid) {
        graphStructureValid = false;
        err(`${p}.from`, 'EDGE_FROM', 'must be a non-empty string.');
      } else if (nodeIds.size > 0 && !nodeIds.has(edge.from as string)) {
        graphStructureValid = false;
        err(`${p}.from`, 'UNKNOWN_EDGE_ENDPOINT', 'references an unknown node id.');
      }
      if (!toValid) {
        graphStructureValid = false;
        err(`${p}.to`, 'EDGE_TO', 'must be a non-empty string.');
      } else if (nodeIds.size > 0 && !nodeIds.has(edge.to as string)) {
        graphStructureValid = false;
        err(`${p}.to`, 'UNKNOWN_EDGE_ENDPOINT', 'references an unknown node id.');
      }
      if (edge.label !== undefined && typeof edge.label !== 'string') {
        err(`${p}.label`, 'EDGE_LABEL', 'must be a string when present.');
      }
      const kindValid =
        edge.kind === undefined || (typeof edge.kind === 'string' && EDGE_KIND_SET.has(edge.kind));
      if (
        edge.kind !== undefined &&
        (typeof edge.kind !== 'string' || !EDGE_KIND_SET.has(edge.kind))
      ) {
        graphStructureValid = false;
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
        const signature = `${from}\u0000${to}\u0000${String(edge.kind ?? 'sequence')}\u0000${String(
          edge.label ?? ''
        )}`;
        if (edgeSignatures.has(signature)) {
          graphStructureValid = false;
          err(p, 'DUPLICATE_EDGE', 'duplicate edge.');
        } else {
          edgeSignatures.add(signature);
          if (kindValid) {
            validGraphEdges.push({
              from,
              to,
              ...(edge.kind === undefined ? {} : { kind: edge.kind as EdgeKind }),
              index: i,
            });
          }
        }
        weakAdjacency.get(from)!.add(to);
        weakAdjacency.get(to)!.add(from);
        incidentNodeIds.add(from);
        incidentNodeIds.add(to);
      }
    });
  }

  const graphAnalysis = graphStructureValid
    ? analyzeIntentFlowGraph([...nodeIds], validGraphEdges)
    : undefined;
  if (graphAnalysis) {
    for (const edge of validGraphEdges.filter((candidate) => candidate.kind === 'loop-back')) {
      if (nodeTypes.get(edge.to) !== 'loop') {
        err(
          `edges[${edge.index}].to`,
          'LOOP_BACK_TARGET_TYPE',
          'loop-back targets must be collection loop nodes.'
        );
      }
    }
    if (graphAnalysis.hasNonLoopCycle) {
      err('edges', 'NON_LOOP_CYCLE', 'sequence, branch, and fault edges must be acyclic.');
    } else {
      for (const edge of validGraphEdges.filter((candidate) => candidate.kind === 'loop-back')) {
        const sourceDepth = graphAnalysis.depthByNode.get(edge.from);
        const targetDepth = graphAnalysis.depthByNode.get(edge.to);
        if (sourceDepth === undefined || targetDepth === undefined || targetDepth >= sourceDepth) {
          err(
            `edges[${edge.index}]`,
            'INVALID_LOOP_BACK_DIRECTION',
            'loop-back targets must be at a strictly earlier forward depth.'
          );
        }
        if (!hasDirectedPath(graphAnalysis.nonLoopAdjacency, edge.to, edge.from)) {
          err(
            `edges[${edge.index}]`,
            'LOOP_BACK_NOT_ANCESTOR',
            'loop-back targets must be forward ancestors of their source.'
          );
        }
      }
    }

    const outgoingByNode = new Map<string, typeof validGraphEdges>();
    const incomingByNode = new Map<string, typeof validGraphEdges>();
    for (const id of nodeIds) {
      outgoingByNode.set(id, []);
      incomingByNode.set(id, []);
    }
    for (const edge of validGraphEdges) {
      outgoingByNode.get(edge.from)?.push(edge);
      incomingByNode.get(edge.to)?.push(edge);
    }

    for (const [nodeId, nodeType] of nodeTypes) {
      const outgoing = outgoingByNode.get(nodeId) ?? [];
      const incoming = incomingByNode.get(nodeId) ?? [];
      const sequence = outgoing.filter((edge) => (edge.kind ?? 'sequence') === 'sequence');
      const branches = outgoing.filter((edge) => edge.kind === 'branch');
      const faults = outgoing.filter((edge) => edge.kind === 'fault');
      const loopBacks = outgoing.filter((edge) => edge.kind === 'loop-back');

      if (nodeType === 'start') {
        if (incoming.length > 0) {
          err('edges', 'START_HAS_INCOMING', 'the start node cannot have incoming paths.');
        }
        if (sequence.length !== 1 || faults.length > 0 || loopBacks.length > 0) {
          err('edges', 'START_PATH_SHAPE', 'the start node must have exactly one next path.');
        }
      } else if (nodeType === 'end') {
        if (outgoing.length > 0) {
          err('edges', 'END_HAS_OUTGOING', 'end nodes cannot have outgoing paths.');
        }
      } else if (nodeType === 'decision') {
        if (branches.length < 2 || sequence.length > 0 || faults.length > 0) {
          err(
            'edges',
            'DECISION_PATH_SHAPE',
            'decision nodes must have at least two outcome paths and no next or fault path.'
          );
        }
      } else if (nodeType === 'loop') {
        const incomingLoopBacks = incoming.filter((edge) => edge.kind === 'loop-back');
        const forwardPaths = [...sequence, ...branches];
        if (forwardPaths.length !== 2 || faults.length > 0 || loopBacks.length > 0) {
          err(
            'edges',
            'LOOP_PATH_SHAPE',
            'loop nodes must have one For Each outcome and one After Last next path.'
          );
        }
        if (incomingLoopBacks.length === 0) {
          err('edges', 'LOOP_RETURN_MISSING', 'loop nodes must have a loop-back path.');
        } else if (forwardPaths.length === 2) {
          const pathsReachingReturn = forwardPaths.filter((path) =>
            incomingLoopBacks.some(
              (loopBack) =>
                loopBack.from === path.to ||
                hasDirectedPath(graphAnalysis.nonLoopAdjacency, path.to, loopBack.from)
            )
          );
          if (pathsReachingReturn.length !== 1) {
            err(
              'edges',
              'LOOP_BODY_WITHOUT_RETURN',
              'exactly one loop path must reach a loop-back to its loop node.'
            );
          }
        }
      } else if (branches.length > 0 || sequence.length > 1 || faults.length > 1) {
        err(
          'edges',
          'PROCESS_PATH_SHAPE',
          'process nodes may have at most one next path and one fault path.'
        );
      }

      for (const edge of faults) {
        if (nodeType !== 'process') {
          err(
            `edges[${edge.index}]`,
            'FAULT_SOURCE_TYPE',
            'fault paths must start at process nodes.'
          );
        }
      }
      for (const edge of branches) {
        if (nodeType !== 'start' && nodeType !== 'decision' && nodeType !== 'loop') {
          err(
            `edges[${edge.index}]`,
            'BRANCH_SOURCE_TYPE',
            'outcome paths must start at start, decision, or loop nodes.'
          );
        }
      }
    }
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
  const hasIsolatedNode = [...nodeIds].some(
    (id) => !incidentNodeIds.has(id) && !groupedNodeIds.has(id)
  );
  if (starts.length !== 1) {
    err('nodes', 'START_NODE_COUNT', 'must contain exactly one start node.');
  }
  if (starts.length === 1 && graphAnalysis && !graphAnalysis.hasNonLoopCycle) {
    const reached = new Set([starts[0]]);
    const queue = [starts[0]];
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      for (const next of graphAnalysis.nonLoopAdjacency.get(queue[cursor]) ?? []) {
        if (!reached.has(next)) {
          reached.add(next);
          queue.push(next);
        }
      }
    }
    if (reached.size !== nodeIds.size) {
      err('nodes', 'UNREACHABLE_NODE', 'all nodes must be reachable from the start node.');
    }
  } else if (hasIsolatedNode) {
    // When start-based reachability cannot run (invalid graph, no start, or
    // multiple starts), retain a content-free diagnostic for truly isolated
    // nodes. A valid one-start graph uses UNREACHABLE_NODE instead so callers
    // do not receive duplicate diagnostics for the same structural problem.
    warn('nodes', 'ORPHAN_NODE', 'one or more nodes have no edge connection or group membership.');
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
