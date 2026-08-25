/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import * as fs from 'fs';
import * as path from 'path';
import {
  FLOW_INTENT_PLUGIN_ID,
  FLOW_TYPES,
  INTENT_NODE_TYPES,
  EDGE_KINDS,
  validateIntentFlow,
  isIntentFlow,
  assertIntentFlow,
  IntentFlowValidationFailure,
  type IntentFlow,
} from '../types';
import { makeIntentFlow } from './testUtils';

const SAMPLE_PATH = path.join(__dirname, 'sample', 'sample.flowjam-intent.json');

describe('FLOW_INTENT_PLUGIN_ID literal protection', () => {
  it('is the pilot integration id "flowintent"', () => {
    // Flow Jam currently carries an independent literal. This pins only the
    // plugin id; it is not a full cross-repository contract-drift guarantee.
    expect(FLOW_INTENT_PLUGIN_ID).toBe('flowintent');
  });
});

describe('IntentFlow contract enums', () => {
  it('exposes the canonical flow types', () => {
    expect(FLOW_TYPES).toEqual(['Screen', 'AutoLaunched', 'RecordTriggered', 'Scheduled']);
  });

  it('exposes the canonical node types', () => {
    expect(INTENT_NODE_TYPES).toEqual(['start', 'process', 'decision', 'loop', 'end']);
  });

  it('exposes the canonical edge kinds', () => {
    expect(EDGE_KINDS).toEqual(['sequence', 'branch', 'loop-back', 'fault']);
  });
});

describe('validateIntentFlow', () => {
  it('accepts a well-formed flow', () => {
    const result = validateIntentFlow(makeIntentFlow());
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('accepts the frozen sample payload', () => {
    const sample = JSON.parse(fs.readFileSync(SAMPLE_PATH, 'utf-8'));
    const result = validateIntentFlow(sample);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects a non-object root', () => {
    for (const bad of [null, undefined, 42, 'nope', [makeIntentFlow()]]) {
      const result = validateIntentFlow(bad);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.path === '' && /JSON object/.test(e.message))).toBe(true);
    }
  });

  it('requires a non-empty flowLabel', () => {
    expect(validateIntentFlow(makeIntentFlow({ flowLabel: '' })).valid).toBe(false);
    const missing = makeIntentFlow();
    delete (missing as { flowLabel?: string }).flowLabel;
    const result = validateIntentFlow(missing);
    expect(result.errors.some((e) => e.path === 'flowLabel')).toBe(true);
  });

  it('rejects an out-of-enum flowType', () => {
    const result = validateIntentFlow(
      makeIntentFlow({ flowType: 'Nope' as unknown as (typeof FLOW_TYPES)[number] })
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.path === 'flowType')).toBe(true);
  });

  it('rejects a non-string intentSummary entry', () => {
    const result = validateIntentFlow(
      makeIntentFlow({ intentSummary: ['ok', 3 as unknown as string] })
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.path === 'intentSummary[1]')).toBe(true);
  });

  it('requires at least one node', () => {
    const result = validateIntentFlow(makeIntentFlow({ nodes: [], edges: [], groups: [] }));
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.path === 'nodes' && /at least one/.test(e.message))).toBe(
      true
    );
  });

  it('rejects an out-of-enum node type', () => {
    const result = validateIntentFlow(
      makeIntentFlow({
        nodes: [{ id: 'a', label: 'A', type: 'banana' as unknown as 'start' }],
        edges: [],
        groups: [],
      })
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.path === 'nodes[0].type')).toBe(true);
  });

  it('enforces node id uniqueness', () => {
    const result = validateIntentFlow(
      makeIntentFlow({
        nodes: [
          { id: 'dup', label: 'One', type: 'start' },
          { id: 'dup', label: 'Two', type: 'end' },
        ],
        edges: [],
        groups: [],
      })
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'DUPLICATE_NODE_ID')).toBe(true);
    expect(JSON.stringify(result.errors)).not.toContain('"dup"');
  });

  it('enforces edge referential integrity (unknown endpoint)', () => {
    const result = validateIntentFlow(
      makeIntentFlow({ edges: [{ from: 'start', to: 'ghost' }], groups: [] })
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'UNKNOWN_EDGE_ENDPOINT')).toBe(true);
    expect(JSON.stringify(result.errors)).not.toContain('ghost');
  });

  it('rejects identical edges without echoing endpoints', () => {
    const result = validateIntentFlow(
      makeIntentFlow({
        edges: [
          { from: 'start', to: 'decide' },
          { from: 'start', to: 'decide' },
        ],
      })
    );
    expect(result.errors.some((e) => e.code === 'DUPLICATE_EDGE')).toBe(true);
    expect(JSON.stringify(result.errors)).not.toContain('start');
    expect(JSON.stringify(result.errors)).not.toContain('decide');
  });

  it('does not collide distinct edge identities containing NUL characters', () => {
    const result = validateIntentFlow({
      flowLabel: 'NUL-safe edges',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'decision', label: 'Decision', type: 'decision' },
        { id: 'a\u0000b', label: 'Left source', type: 'process' },
        { id: 'a', label: 'Right source', type: 'process' },
        { id: 'c', label: 'Left target', type: 'process' },
        { id: 'b\u0000c', label: 'Right target', type: 'process' },
        { id: 'end', label: 'End', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'decision' },
        { from: 'decision', to: 'a\u0000b', kind: 'branch', label: 'Left' },
        { from: 'decision', to: 'a', kind: 'branch', label: 'Right' },
        { from: 'a\u0000b', to: 'c' },
        { from: 'a', to: 'b\u0000c' },
        { from: 'c', to: 'end' },
        { from: 'b\u0000c', to: 'end' },
      ],
    });

    expect(result.errors).toEqual([]);
  });

  it('accepts distinct decision outcomes that immediately share a target', () => {
    const result = validateIntentFlow({
      flowLabel: 'Empty outcomes',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'decision', label: 'Decision', type: 'decision' },
        { id: 'end', label: 'End', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'decision' },
        { from: 'decision', to: 'end', kind: 'branch', label: 'Yes' },
        { from: 'decision', to: 'end', kind: 'branch', label: 'No' },
      ],
    });
    expect(result.errors).toEqual([]);
  });

  it.each([
    {
      name: 'rooted downstream cycle',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' as const },
        { id: 'a', label: 'A', type: 'process' as const },
        { id: 'b', label: 'B', type: 'process' as const },
      ],
      edges: [
        { from: 'start', to: 'a' },
        { from: 'a', to: 'b' },
        { from: 'b', to: 'a' },
      ],
    },
    {
      name: 'rootless cycle',
      nodes: [
        { id: 'a', label: 'A', type: 'process' as const },
        { id: 'b', label: 'B', type: 'process' as const },
      ],
      edges: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'a' },
      ],
    },
    {
      name: 'self edge',
      nodes: [{ id: 'a', label: 'A', type: 'process' as const }],
      edges: [{ from: 'a', to: 'a' }],
    },
  ])('rejects a non-loop $name', ({ nodes, edges }) => {
    const result = validateIntentFlow(makeIntentFlow({ nodes, edges, groups: [] }));
    expect(result.errors.some((error) => error.code === 'NON_LOOP_CYCLE')).toBe(true);
  });

  it('accepts a collection loop-back to an earlier forward ancestor', () => {
    const result = validateIntentFlow(
      makeIntentFlow({
        nodes: [
          { id: 'start', label: 'Start', type: 'start' },
          { id: 'loop', label: 'Loop collection', type: 'loop' },
          { id: 'body', label: 'Body', type: 'process' },
          { id: 'done', label: 'Done', type: 'end' },
        ],
        edges: [
          { from: 'start', to: 'loop' },
          { from: 'loop', to: 'body', kind: 'branch', label: 'For Each' },
          { from: 'loop', to: 'done', kind: 'sequence', label: 'After Last' },
          { from: 'body', to: 'loop', kind: 'loop-back' },
        ],
        groups: [],
      })
    );
    expect(result.valid).toBe(true);
  });

  it('derives For Each and After Last from unlabeled loop paths', () => {
    const result = validateIntentFlow({
      flowLabel: 'Collection loop',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'body', label: 'Body', type: 'process' },
        { id: 'done', label: 'Done', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'loop' },
        { from: 'loop', to: 'body' },
        { from: 'loop', to: 'done' },
        { from: 'body', to: 'loop', kind: 'loop-back' },
      ],
    });
    expect(result.errors).toEqual([]);
  });

  it('accepts an internal Decision whose branches merge before the loop return', () => {
    const result = validateIntentFlow({
      flowLabel: 'Branching loop body',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'loop', label: 'Loop', type: 'loop' },
        { id: 'choice', label: 'Choose', type: 'decision' },
        { id: 'left', label: 'Left', type: 'process' },
        { id: 'right', label: 'Right', type: 'process' },
        { id: 'tail', label: 'Tail', type: 'process' },
        { id: 'done', label: 'Done', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'loop' },
        { from: 'loop', to: 'choice', label: 'For Each' },
        { from: 'loop', to: 'done', label: 'After Last' },
        { from: 'choice', to: 'left', kind: 'branch', label: 'Left' },
        { from: 'choice', to: 'right', kind: 'branch', label: 'Right' },
        { from: 'left', to: 'tail' },
        { from: 'right', to: 'tail' },
        { from: 'tail', to: 'loop', kind: 'loop-back' },
      ],
    });

    expect(result.errors).toEqual([]);
  });

  it('accepts Start immediate and scheduled paths', () => {
    const result = validateIntentFlow({
      flowLabel: 'Scheduled path',
      nodes: [
        { id: 'start', label: 'Start', type: 'start' },
        { id: 'immediate', label: 'Immediate', type: 'end' },
        { id: 'scheduled', label: 'Scheduled', type: 'end' },
      ],
      edges: [
        { from: 'start', to: 'immediate' },
        { from: 'start', to: 'scheduled', kind: 'branch', label: 'One day later' },
      ],
    });
    expect(result.errors).toEqual([]);
  });

  it('requires loop-backs to target an earlier collection-loop ancestor', () => {
    const baseNodes: IntentFlow['nodes'] = [
      { id: 'start', label: 'Start', type: 'start' },
      { id: 'loop', label: 'Loop', type: 'loop' },
      { id: 'body', label: 'Body', type: 'process' },
      { id: 'other', label: 'Other', type: 'process' },
    ];
    const wrongType = validateIntentFlow(
      makeIntentFlow({
        nodes: baseNodes,
        edges: [
          { from: 'start', to: 'loop' },
          { from: 'loop', to: 'body' },
          { from: 'body', to: 'start', kind: 'loop-back' },
          { from: 'body', to: 'other' },
        ],
        groups: [],
      })
    );
    expect(wrongType.errors.some((error) => error.code === 'LOOP_BACK_TARGET_TYPE')).toBe(true);

    const unrelated = validateIntentFlow(
      makeIntentFlow({
        nodes: baseNodes,
        edges: [
          { from: 'start', to: 'loop' },
          { from: 'start', to: 'other' },
          { from: 'other', to: 'loop', kind: 'loop-back' },
          { from: 'loop', to: 'body' },
        ],
        groups: [],
      })
    );
    expect(unrelated.errors.some((error) => error.code === 'LOOP_BACK_NOT_ANCESTOR')).toBe(true);

    const self = validateIntentFlow(
      makeIntentFlow({
        nodes: [{ id: 'loop', label: 'Loop', type: 'loop' }],
        edges: [{ from: 'loop', to: 'loop', kind: 'loop-back' }],
        groups: [],
      })
    );
    expect(self.errors.some((error) => error.code === 'INVALID_LOOP_BACK_DIRECTION')).toBe(true);
    expect(self.errors.some((error) => error.code === 'LOOP_BACK_NOT_ANCESTOR')).toBe(true);
  });

  it('does not use a loop-back to make a node reachable from start', () => {
    const result = validateIntentFlow(
      makeIntentFlow({
        nodes: [
          { id: 'start', label: 'Start', type: 'start' },
          { id: 'loop', label: 'Loop', type: 'loop' },
          { id: 'body', label: 'Body', type: 'process' },
        ],
        edges: [
          { from: 'start', to: 'body' },
          { from: 'body', to: 'loop', kind: 'loop-back' },
        ],
        groups: [],
      })
    );
    expect(result.errors.some((error) => error.code === 'UNREACHABLE_NODE')).toBe(true);
  });

  it('requires every node to be reachable when there is one start node', () => {
    const result = validateIntentFlow(
      makeIntentFlow({
        nodes: [
          { id: 'start', label: 'Start', type: 'start' },
          { id: 'reachable', label: 'Reachable', type: 'process' },
          { id: 'island', label: 'Island', type: 'end' },
        ],
        edges: [{ from: 'start', to: 'reachable' }],
        groups: [],
      })
    );
    expect(result.errors.some((e) => e.code === 'UNREACHABLE_NODE')).toBe(true);
    expect(JSON.stringify(result.errors)).not.toContain('island');
  });

  it('requires exactly one start node', () => {
    const multiple = validateIntentFlow(
      makeIntentFlow({
        nodes: [
          { id: 'a', label: 'A', type: 'start' },
          { id: 'b', label: 'B', type: 'start' },
        ],
        edges: [],
        groups: [],
      })
    );
    expect(multiple.errors.some((e) => e.code === 'START_NODE_COUNT')).toBe(true);

    const none = validateIntentFlow(
      makeIntentFlow({
        nodes: [{ id: 'a', label: 'A', type: 'process' }],
        edges: [],
        groups: [],
      })
    );
    expect(none.valid).toBe(false);
    expect(none.errors.some((e) => e.code === 'START_NODE_COUNT')).toBe(true);
    expect(none.warnings.some((e) => e.code === 'ORPHAN_NODE')).toBe(true);
  });

  it('enforces Flow Builder path roles for every supported node type', () => {
    const invalid = validateIntentFlow(
      makeIntentFlow({
        nodes: [
          { id: 'start', label: 'Start', type: 'start' },
          { id: 'process', label: 'Process', type: 'process' },
          { id: 'decision', label: 'Decision', type: 'decision' },
          { id: 'loop', label: 'Loop', type: 'loop' },
          { id: 'end', label: 'End', type: 'end' },
        ],
        edges: [
          { from: 'start', to: 'process', kind: 'branch' },
          { from: 'process', to: 'decision', kind: 'branch' },
          { from: 'decision', to: 'loop', kind: 'sequence' },
          { from: 'loop', to: 'end', kind: 'sequence' },
          { from: 'end', to: 'loop', kind: 'loop-back' },
        ],
        groups: [],
      })
    );
    expect(invalid.errors.map((error) => error.code)).toEqual(
      expect.arrayContaining([
        'START_PATH_SHAPE',
        'BRANCH_SOURCE_TYPE',
        'DECISION_PATH_SHAPE',
        'LOOP_PATH_SHAPE',
        'END_HAS_OUTGOING',
      ])
    );
  });

  it('warns only for truly isolated nodes when no start is declared', () => {
    const connected = validateIntentFlow(
      makeIntentFlow({
        nodes: [
          { id: 'a', label: 'A', type: 'process' },
          { id: 'b', label: 'B', type: 'end' },
        ],
        edges: [{ from: 'a', to: 'b' }],
        groups: [],
      })
    );
    expect(connected.warnings.some((e) => e.code === 'ORPHAN_NODE')).toBe(false);

    const grouped = validateIntentFlow(
      makeIntentFlow({
        nodes: [{ id: 'a', label: 'A', type: 'process' }],
        edges: [],
        groups: [{ id: 'g', description: 'G', memberNodeIds: ['a'] }],
      })
    );
    expect(grouped.warnings.some((e) => e.code === 'ORPHAN_NODE')).toBe(false);

    const rootlessCycle = validateIntentFlow(
      makeIntentFlow({
        nodes: [
          { id: 'a', label: 'A', type: 'process' },
          { id: 'b', label: 'B', type: 'end' },
        ],
        edges: [
          { from: 'a', to: 'b' },
          { from: 'b', to: 'a' },
        ],
        groups: [],
      })
    );
    expect(rootlessCycle.warnings.some((e) => e.code === 'ORPHAN_NODE')).toBe(false);
  });

  it('does not add an orphan warning when start-based reachability applies', () => {
    const result = validateIntentFlow(
      makeIntentFlow({
        nodes: [
          { id: 'start', label: 'Start', type: 'start' },
          { id: 'island', label: 'Island', type: 'end' },
        ],
        edges: [],
        groups: [],
      })
    );
    expect(result.errors.some((e) => e.code === 'UNREACHABLE_NODE')).toBe(true);
    expect(result.warnings.some((e) => e.code === 'ORPHAN_NODE')).toBe(false);
  });

  it('retains an orphan warning when an unrelated graph error blocks reachability', () => {
    const result = validateIntentFlow(
      makeIntentFlow({
        nodes: [
          { id: 'start', label: 'Start', type: 'start' },
          { id: 'reachable', label: 'Reachable', type: 'process' },
          { id: 'island', label: 'Island', type: 'end' },
        ],
        edges: [
          {
            from: 'start',
            to: 'reachable',
            kind: 'zigzag' as unknown as 'sequence',
          },
        ],
        groups: [],
      })
    );
    expect(result.errors.some((e) => e.code === 'EDGE_KIND')).toBe(true);
    expect(result.errors.some((e) => e.code === 'UNREACHABLE_NODE')).toBe(false);
    expect(result.warnings.some((e) => e.code === 'ORPHAN_NODE')).toBe(true);
  });

  it('rejects an out-of-enum edge kind', () => {
    const result = validateIntentFlow(
      makeIntentFlow({
        edges: [{ from: 'start', to: 'decide', kind: 'zigzag' as unknown as 'sequence' }],
      })
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.path === 'edges[0].kind')).toBe(true);
  });

  it('enforces group member referential integrity + id uniqueness', () => {
    const badRef = validateIntentFlow(
      makeIntentFlow({
        groups: [{ id: 'g', description: 'G', memberNodeIds: ['nope'] }],
      })
    );
    expect(badRef.valid).toBe(false);
    expect(badRef.errors.some((e) => /memberNodeIds\[0\]/.test(e.path))).toBe(true);

    const dupGroup = validateIntentFlow(
      makeIntentFlow({
        groups: [
          { id: 'g', description: 'One', memberNodeIds: ['act'] },
          { id: 'g', description: 'Two', memberNodeIds: ['act'] },
        ],
      })
    );
    expect(dupGroup.valid).toBe(false);
    expect(dupGroup.errors.some((e) => e.code === 'DUPLICATE_GROUP_ID')).toBe(true);
  });

  it('rejects empty and disconnected groups while accepting a one-node group', () => {
    const empty = validateIntentFlow(
      makeIntentFlow({ groups: [{ id: 'g', description: 'G', memberNodeIds: [] }] })
    );
    expect(empty.errors.some((e) => e.code === 'EMPTY_GROUP')).toBe(true);

    const disconnected = validateIntentFlow(
      makeIntentFlow({
        groups: [{ id: 'g', description: 'G', memberNodeIds: ['start', 'act'] }],
      })
    );
    expect(disconnected.errors.some((e) => e.code === 'DISCONNECTED_GROUP')).toBe(true);

    const single = validateIntentFlow(
      makeIntentFlow({ groups: [{ id: 'g', description: 'G', memberNodeIds: ['act'] }] })
    );
    expect(single.errors.some((e) => e.code === 'DISCONNECTED_GROUP')).toBe(false);
  });

  it('collects every problem rather than stopping at the first', () => {
    const result = validateIntentFlow({
      flowLabel: '',
      nodes: [],
      edges: [{ from: '', to: '' }],
    });
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(1);
  });

  describe('[6546320] prototype-pollution key guard', () => {
    // A valid flow serialized, then a dangerous member spliced into the top-level
    // JSON object so it lands as an OWN key (an object literal `{ __proto__: … }`
    // would set the prototype, not an own key — payloads arrive via JSON.parse,
    // where `__proto__` IS an own data property).
    const pollute = (key: string): unknown => {
      const body = JSON.stringify(makeIntentFlow());
      return JSON.parse(`{${JSON.stringify(key)}:{"x":true},${body.slice(1)}`);
    };

    it.each(['__proto__', 'constructor', 'prototype'])(
      'rejects a payload carrying an own "%s" key',
      (key) => {
        const result = validateIntentFlow(pollute(key));
        expect(result.valid).toBe(false);
        expect(result.errors.some((e) => e.path === '<property>')).toBe(true);
        expect(JSON.stringify(result.errors)).not.toContain(key);
      }
    );

    it('still accepts a clean payload (no forbidden keys)', () => {
      expect(validateIntentFlow(makeIntentFlow()).valid).toBe(true);
    });

    it('assertIntentFlow throws on a forbidden key', () => {
      expect(() => assertIntentFlow(pollute('__proto__'))).toThrow(/Invalid IntentFlow/);
    });

    it('rejects nested forbidden keys, accessors, unusual prototypes, and cycles', () => {
      const nested = makeIntentFlow() as unknown as Record<string, unknown>;
      nested.extra = JSON.parse('{"safe":{"constructor":true}}');
      expect(validateIntentFlow(nested).errors.some((e) => e.code === 'FORBIDDEN_KEY')).toBe(true);

      const accessor = makeIntentFlow() as unknown as Record<string, unknown>;
      const getter = jest.fn(() => 'secret');
      Object.defineProperty(accessor, 'customer-secret-property-name', {
        enumerable: true,
        get: getter,
      });
      const accessorErrors = validateIntentFlow(accessor).errors;
      expect(accessorErrors.some((e) => e.code === 'ACCESSOR_PROPERTY')).toBe(true);
      expect(accessorErrors.find((e) => e.code === 'ACCESSOR_PROPERTY')?.path).toBe('<property>');
      expect(JSON.stringify(accessorErrors)).not.toContain('customer-secret-property-name');
      expect(getter).not.toHaveBeenCalled();

      const unusual = Object.assign(Object.create({ inherited: true }), makeIntentFlow());
      expect(
        validateIntentFlow(unusual).errors.some((e) => e.code === 'UNEXPECTED_PROTOTYPE')
      ).toBe(true);

      const cyclic = makeIntentFlow() as unknown as Record<string, unknown>;
      cyclic.extra = cyclic;
      expect(validateIntentFlow(cyclic).errors.some((e) => e.code === 'REPEATED_REFERENCE')).toBe(
        true
      );
    });
  });
});

describe('isIntentFlow / assertIntentFlow', () => {
  it('isIntentFlow narrows a valid value and rejects an invalid one', () => {
    expect(isIntentFlow(makeIntentFlow())).toBe(true);
    expect(isIntentFlow({ flowLabel: 'x' })).toBe(false);
  });

  it('assertIntentFlow returns the typed value on success', () => {
    const flow = makeIntentFlow();
    expect(assertIntentFlow(flow)).toBe(flow);
  });

  it('assertIntentFlow throws with every problem enumerated on failure', () => {
    expect(() => assertIntentFlow({ nodes: [] })).toThrow(/Invalid IntentFlow/);
    expect(() => assertIntentFlow(makeIntentFlow({ edges: [{ from: 'start', to: 'x' }] }))).toThrow(
      /UNKNOWN_EDGE_ENDPOINT/
    );
  });

  it('throws a content-free typed failure with frozen sorted codes and a total count', () => {
    const bad = makeIntentFlow({
      flowLabel: '',
      edges: [
        { from: 'start', to: 'private-one' },
        { from: 'start', to: 'private-two' },
      ],
      groups: [],
    });
    try {
      assertIntentFlow(bad);
      throw new Error('expected validation to fail');
    } catch (error) {
      expect(error).toBeInstanceOf(IntentFlowValidationFailure);
      const failure = error as IntentFlowValidationFailure;
      expect(failure.codes).toEqual(['FLOW_LABEL', 'UNKNOWN_EDGE_ENDPOINT']);
      expect(failure.errorCount).toBe(3);
      expect(Object.isFrozen(failure.codes)).toBe(true);
      expect(failure.message).not.toContain('private-');
    }
  });
});
