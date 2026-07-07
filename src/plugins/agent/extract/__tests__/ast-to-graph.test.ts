/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { astToOverviewGraph, type GraphNode } from '../ast-to-graph';
import type { AgentScriptAST } from '../ast-utils';

/**
 * Build a named-collection container matching the `CollectionBlockNode` the
 * parser emits for `start_agent` / `subagent` / `topic` (iterable as
 * `[name, block]`, with `has`/`get`/`keys`).
 */
function namedMap<V>(entries: Array<[string, V]>): {
  has(key: string): boolean;
  get(key: string): V | undefined;
  keys(): IterableIterator<string>;
  [Symbol.iterator](): IterableIterator<[string, V]>;
} {
  const map = new Map<string, V>(entries);
  return {
    has: (k) => map.has(k),
    get: (k) => map.get(k),
    keys: () => map.keys(),
    [Symbol.iterator]: () => map[Symbol.iterator](),
  };
}

const leaf = (value: unknown) => ({ value });

function findNode(nodes: GraphNode[], id: string): GraphNode {
  const node = nodes.find((n) => n.id === id);
  if (!node) {
    throw new Error(`node ${id} not found`);
  }
  return node;
}

describe('astToOverviewGraph', () => {
  it('always emits a meta node; falls back to "Agent" when there is no config', () => {
    const { nodes, edges } = astToOverviewGraph({} as AgentScriptAST);
    expect(nodes).toHaveLength(1);
    expect(nodes[0].id).toBe('meta');
    expect(nodes[0].data.label).toBe('Agent');
    expect(edges).toHaveLength(0);
  });

  it('uses __sourceName as the meta fallback label when config has no name fields', () => {
    const ast = { __sourceName: 'MyAgent', config: { description: leaf('d') } } as AgentScriptAST;
    const { nodes } = astToOverviewGraph(ast);
    expect(findNode(nodes, 'meta').data.label).toBe('MyAgent');
    expect(findNode(nodes, 'meta').data.description).toBe('d');
  });

  it('prefers agent_label over developer_name and surfaces description', () => {
    const ast = {
      config: {
        agent_label: leaf('Support Bot'),
        developer_name: leaf('support_bot'),
        // `agent_type` is intentionally ignored by the meta variant — the
        // renderer hard-codes the "Agent" subtitle, so reading agent_type
        // would just produce dead data.
        agent_type: leaf('External'),
        description: leaf('Helps customers'),
      },
    } as AgentScriptAST;

    const meta = findNode(astToOverviewGraph(ast).nodes, 'meta');
    expect(meta.data.nodeType).toBe('meta');
    expect(meta.data.label).toBe('Support Bot');
    expect(meta.data.description).toBe('Helps customers');
  });

  it('falls back to agent_name when agent_label is missing or non-string', () => {
    const ast = {
      config: {
        agent_label: leaf(42),
        agent_name: leaf('agent_name_value'),
        developer_name: leaf('dev_name'),
      },
    } as AgentScriptAST;
    expect(findNode(astToOverviewGraph(ast).nodes, 'meta').data.label).toBe('agent_name_value');
  });

  it('falls back to developer_name when agent_label and agent_name are missing', () => {
    const ast = {
      config: { agent_label: leaf(42), developer_name: leaf('dev_name') },
    } as AgentScriptAST;
    expect(findNode(astToOverviewGraph(ast).nodes, 'meta').data.label).toBe('dev_name');
  });

  it('trims whitespace on string fields', () => {
    const ast = { config: { agent_label: leaf('  Padded  ') } } as AgentScriptAST;
    expect(findNode(astToOverviewGraph(ast).nodes, 'meta').data.label).toBe('Padded');
  });

  it('builds meta → start-agent → subagent chain with bezier edges (v66)', () => {
    const ast = {
      config: { agent_label: leaf('Bot') },
      start_agent: namedMap([['Router', { label: leaf('Main'), description: leaf('routes') }]]),
      subagent: namedMap([
        [
          'Billing',
          {
            label: leaf('Billing'),
            actions: namedMap([
              ['a', leaf('x')],
              ['b', leaf('y')],
            ]),
          },
        ],
      ]),
    } as unknown as AgentScriptAST;

    const { nodes, edges } = astToOverviewGraph(ast);

    const start = findNode(nodes, 'start-agent-Router');
    expect(start.data.nodeType).toBe('start-agent');
    if (start.data.nodeType !== 'start-agent') {
      throw new Error('unreachable');
    }
    expect(start.data.label).toBe('Main');
    expect(start.data.subtitle).toBe('Router');
    expect(start.data.description).toBe('routes');
    expect(start.data.sourceKeyword).toBe('start_agent');

    const sub = findNode(nodes, 'subagent-Billing');
    expect(sub.data.nodeType).toBe('subagent');
    if (sub.data.nodeType !== 'subagent') {
      throw new Error('unreachable');
    }
    expect(sub.data.label).toBe('Billing');
    expect(sub.data.actionsCount).toBe(2);
    expect(sub.data.sourceKeyword).toBe('subagent');

    // meta → start, start → subagent
    expect(edges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source: 'meta',
          target: 'start-agent-Router',
          type: 'default',
        }),
        expect.objectContaining({
          source: 'start-agent-Router',
          target: 'subagent-Billing',
          type: 'default',
        }),
      ])
    );
  });

  it('only emits the first start agent when several are declared', () => {
    const ast = {
      start_agent: namedMap([
        ['First', { label: leaf('First') }],
        ['Second', { label: leaf('Second') }],
      ]),
    } as unknown as AgentScriptAST;

    const ids = astToOverviewGraph(ast).nodes.map((n) => n.id);
    expect(ids).toContain('start-agent-First');
    expect(ids).not.toContain('start-agent-Second');
  });

  it('fans subagents out from the meta node when there is no start agent', () => {
    const ast = {
      subagent: namedMap([['Solo', { label: leaf('Solo') }]]),
    } as unknown as AgentScriptAST;

    const { edges } = astToOverviewGraph(ast);
    expect(edges).toEqual([expect.objectContaining({ source: 'meta', target: 'subagent-Solo' })]);
  });

  it('treats deprecated v65 topic blocks as subagents and tags them "topic"', () => {
    const ast = {
      start_agent: namedMap([['Welcome', { label: leaf('Welcome') }]]),
      topic: namedMap([['FAQ', { label: leaf('FAQ') }]]),
    } as unknown as AgentScriptAST;

    const { nodes } = astToOverviewGraph(ast);
    // `start_agent` is unchanged across versions — always "start_agent".
    expect(findNode(nodes, 'start-agent-Welcome').data.sourceKeyword).toBe('start_agent');
    expect(findNode(nodes, 'subagent-FAQ').data.sourceKeyword).toBe('topic');
  });

  it('renders both subagent and topic collections when a script mixes them', () => {
    const ast = {
      subagent: namedMap([['New', { label: leaf('New') }]]),
      topic: namedMap([['Old', { label: leaf('Old') }]]),
    } as unknown as AgentScriptAST;

    const { nodes } = astToOverviewGraph(ast);
    expect(findNode(nodes, 'subagent-New').data.sourceKeyword).toBe('subagent');
    expect(findNode(nodes, 'subagent-Old').data.sourceKeyword).toBe('topic');
  });

  it('falls back the subagent label to its name when no label field is present', () => {
    const ast = {
      subagent: namedMap([['Unnamed', { description: leaf('d') }]]),
    } as unknown as AgentScriptAST;
    expect(findNode(astToOverviewGraph(ast).nodes, 'subagent-Unnamed').data.label).toBe('Unnamed');
  });

  it('falls back the start-agent label to its named-block key when label is empty', () => {
    const ast = {
      start_agent: namedMap([['Router', { label: leaf('   ') }]]),
    } as unknown as AgentScriptAST;
    expect(findNode(astToOverviewGraph(ast).nodes, 'start-agent-Router').data.label).toBe('Router');
  });

  it('falls back the start-agent label to its named-block key when the label field is absent', () => {
    const ast = {
      start_agent: namedMap([['Router', { description: leaf('d') }]]),
    } as unknown as AgentScriptAST;
    expect(findNode(astToOverviewGraph(ast).nodes, 'start-agent-Router').data.label).toBe('Router');
  });

  describe('actionsCount', () => {
    const subWith = (block: Record<string, unknown>): AgentScriptAST =>
      ({ subagent: namedMap([['S', block]]) }) as unknown as AgentScriptAST;

    const countFor = (block: Record<string, unknown>): number | undefined =>
      findNode(astToOverviewGraph(subWith(block)).nodes, 'subagent-S').data.actionsCount;

    it('counts a NamedMap actions block', () => {
      expect(
        countFor({
          actions: namedMap([
            ['a', leaf(1)],
            ['b', leaf(2)],
            ['c', leaf(3)],
          ]),
        })
      ).toBe(3);
    });

    it('counts an array actions block', () => {
      expect(countFor({ actions: ['a', 'b'] })).toBe(2);
    });

    it('counts a plain-object actions block, ignoring __ keys', () => {
      expect(countFor({ actions: { __keyword: 'x', one: leaf(1), two: leaf(2) } })).toBe(2);
    });

    it('treats a plain-object actions block with only __ keys as no count, then checks reasoning', () => {
      expect(countFor({ actions: { __keyword: 'x' } })).toBeUndefined();
    });

    it('does not fall back to reasoning.actions — only the top-level `actions:` block counts', () => {
      expect(countFor({ reasoning: { actions: namedMap([['a', leaf(1)]]) } })).toBeUndefined();
    });

    it('is undefined when there is no top-level actions block', () => {
      expect(countFor({ label: leaf('S') })).toBeUndefined();
    });

    it('is undefined when actions is a primitive (not an object)', () => {
      expect(countFor({ actions: 'not-an-object' })).toBeUndefined();
    });
  });

  describe('action target — shorthand vs. explicit', () => {
    /**
     * Build an action entry with a CST shape that mirrors the parser's
     * `mapping_element` surface for shorthand `name: @utils.X` actions:
     * the action's CST node has a parent whose `children` contain a
     * sibling of type `expression_with_to` whose `text` is the shorthand
     * target token.
     */
    const shorthandEntry = (
      shorthand: string,
      explicitTarget?: string
    ): Record<string, unknown> => {
      const node = {
        parent: {
          children: [
            { type: 'key', text: 'name' },
            { type: ':', text: ':' },
            { type: 'expression_with_to', text: shorthand },
          ],
        },
      };
      const entry: Record<string, unknown> = {
        __cst: {
          node,
          range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } },
        },
      };
      if (explicitTarget !== undefined) {
        entry.target = leaf(explicitTarget);
      }
      return entry;
    };

    const actionFor = (block: Record<string, unknown>): { target?: string } => {
      const ast = { subagent: namedMap([['S', block]]) } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      return node.data.actions[0];
    };

    it('reads shorthand `name: @utils.X` from the parent mapping_element when no explicit target', () => {
      const block = {
        actions: namedMap([['escalate_to_human', shorthandEntry('@utils.escalate')]]),
      };
      expect(actionFor(block).target).toBe('@utils.escalate');
    });

    it('prefers an explicit `target:` field over the shorthand', () => {
      const block = {
        actions: namedMap([['mixed', shorthandEntry('@utils.escalate', '@actions.RealAction')]]),
      };
      expect(actionFor(block).target).toBe('@actions.RealAction');
    });

    it('returns undefined when neither shorthand nor explicit target is present', () => {
      const block = {
        actions: namedMap([['plain', { description: leaf('no target') }]]),
      };
      expect(actionFor(block).target).toBeUndefined();
    });

    it('keeps subagent-level actions and reasoning.actions on separate buckets', () => {
      // Top-level `actions:` powers the ACTIONS card; `reasoning.actions:`
      // powers the REASONING card's "ACTIONS AVAILABLE FOR REASONING" pills.
      // They must NOT be merged — the two cards show different things.
      const block = {
        actions: namedMap([['real_action', { target: leaf('@actions.RealOne') }]]),
        reasoning: {
          actions: namedMap([
            ['save_products', shorthandEntry('@utils.setVariables')],
            ['escalate_to_human', shorthandEntry('@utils.escalate')],
            ['end_conversation', shorthandEntry('@utils.end_session')],
          ]),
        },
      };
      const ast = { subagent: namedMap([['S', block]]) } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }

      // Top-level actions stay alone on `data.actions`.
      expect(node.data.actions.map((a) => a.name)).toEqual(['real_action']);
      expect(node.data.actions[0].target).toBe('@actions.RealOne');

      // Reasoning-scoped actions surface on `data.reasoning.actions` with
      // their shorthand targets resolved, so the pill renderer can pick
      // per-target icons.
      expect(node.data.reasoning?.actionRefs).toEqual([
        'save_products',
        'escalate_to_human',
        'end_conversation',
      ]);
      const reasoningByName = Object.fromEntries(
        (node.data.reasoning?.actions ?? []).map((a) => [a.name, a.target])
      );
      expect(reasoningByName).toEqual({
        save_products: '@utils.setVariables',
        escalate_to_human: '@utils.escalate',
        end_conversation: '@utils.end_session',
      });
    });
  });

  describe('reasoning.instructions', () => {
    /**
     * Mimic the AgentScript parser output for a `|`-block: text fragments
     * flattened to a single string with all leading indentation stripped,
     * plus a CST range pointing back into the source.
     */
    const flatField = (
      flat: string,
      range: { start: [number, number]; end: [number, number] }
    ) => ({
      __cst: {
        range: {
          start: { line: range.start[0], character: range.start[1] },
          end: { line: range.end[0], character: range.end[1] },
        },
      },
      statements: [{ parts: [{ value: flat }] }],
    });

    it('rebuilds indentation from the source so nested If bodies survive', () => {
      // Lines 0-3 are scaffolding; the `|`-block content is at lines 4-6.
      const source = [
        'subagent S:',
        '  label: "S"',
        '  reasoning:',
        '    instructions: |',
        '      If a == b',
        '        nested body',
        '      Final line',
      ].join('\n');

      const ast = {
        subagent: namedMap([
          [
            'S',
            {
              reasoning: {
                // Flattened text — what the parser actually emits.
                instructions: flatField('If a == b\nnested body\nFinal line', {
                  start: [3, 18],
                  end: [6, 16],
                }),
              },
            },
          ],
        ]),
      } as unknown as AgentScriptAST;

      const node = findNode(astToOverviewGraph(ast, source).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.reasoning?.instructions).toBe('If a == b\n  nested body\nFinal line');
    });

    it('falls back to the flattened fragment text when no source is provided', () => {
      const ast = {
        subagent: namedMap([
          [
            'S',
            {
              reasoning: {
                instructions: flatField('If a == b\nnested body', {
                  start: [3, 18],
                  end: [4, 16],
                }),
              },
            },
          ],
        ]),
      } as unknown as AgentScriptAST;

      const node = findNode(astToOverviewGraph(ast).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.reasoning?.instructions).toBe('If a == b\nnested body');
    });

    it('does not lose trailing content when the last line is shorter than the base indent', () => {
      // Last line is the closing `}` at column 4 — shorter than the
      // 6-space base indent. Earlier dedent logic would clip it to ''.
      const source = [
        'subagent S:',
        '  reasoning:',
        '    instructions: |',
        '      body line a',
        '      body line b',
        '    other_field: x',
      ].join('\n');

      const ast = {
        subagent: namedMap([
          [
            'S',
            {
              reasoning: {
                instructions: {
                  __cst: {
                    range: {
                      start: { line: 2, character: 18 },
                      end: { line: 4, character: 17 },
                    },
                  },
                  statements: [{ parts: [{ value: 'body line a\nbody line b' }] }],
                },
              },
            },
          ],
        ]),
      } as unknown as AgentScriptAST;

      const node = findNode(astToOverviewGraph(ast, source).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.reasoning?.instructions).toBe('body line a\nbody line b');
    });

    it('preserves content when a body line has shorter leading whitespace than base indent', () => {
      // Line 4 has 5 spaces; lines 3 and 5 have 6 spaces. baseIndent computes
      // to 5. The dedent logic at line 444 clamps: Math.min(5, 5) = 5, so the
      // dedented line slices from position 5 and loses all its leading spaces.
      // This test locks in that behavior — shorter-indented lines must not lose
      // content characters; they may lose some or all leading whitespace.
      const source = [
        'subagent S:',
        '  reasoning:',
        '    instructions: |',
        '      first line',
        '     dedented line',
        '      third line',
      ].join('\n');

      const ast = {
        subagent: namedMap([
          [
            'S',
            {
              reasoning: {
                instructions: {
                  __cst: {
                    range: {
                      start: { line: 2, character: 18 },
                      end: { line: 5, character: 16 },
                    },
                  },
                  statements: [{ parts: [{ value: 'placeholder' }] }],
                },
              },
            },
          ],
        ]),
      } as unknown as AgentScriptAST;

      const node = findNode(astToOverviewGraph(ast, source).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      // baseIndent = min(6, 5, 6) = 5. The dedented line at 5 spaces loses all
      // leading whitespace when sliced from position 5 (5 - 5 = 0 spaces remain).
      // Lines with 6 spaces retain 1 leading space (6 - 5 = 1). Expected output:
      expect(node.data.reasoning?.instructions).toBe(' first line\ndedented line\n third line');
    });

    it('strips a leading `|` from every line, including the sole pipe-prefixed line', () => {
      const source = [
        'subagent S:',
        '  reasoning:',
        '    instructions: |',
        '      First line',
        '      | second line had a leading pipe',
        '      Third line',
      ].join('\n');

      const ast = {
        subagent: namedMap([
          [
            'S',
            {
              reasoning: {
                instructions: {
                  __cst: {
                    range: {
                      start: { line: 2, character: 18 },
                      end: { line: 5, character: 16 },
                    },
                  },
                  statements: [{ parts: [{ value: 'placeholder' }] }],
                },
              },
            },
          ],
        ]),
      } as unknown as AgentScriptAST;

      const node = findNode(astToOverviewGraph(ast, source).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      // The leading `|` is a YAML-block stylistic carryover with no semantic
      // value, so it is unconditionally stripped — regardless of how many
      // lines carry it.
      expect(node.data.reasoning?.instructions).toBe(
        'First line\nsecond line had a leading pipe\nThird line'
      );
    });

    it('falls back to a flat Template with parts[] at the root (no statements wrapper)', () => {
      // In this dialect, `reasoning.instructions` resolves to a flat
      // `Template` that exposes `parts[]` directly (no `statements[]`
      // wrapper). Exercise the fallback path with no source available so
      // the primary CST-range rebuild is skipped.
      const ast = {
        subagent: namedMap([
          [
            'S',
            {
              reasoning: {
                instructions: {
                  parts: [{ value: 'first line\n' }, { value: 'second line' }],
                },
              },
            },
          ],
        ]),
      } as unknown as AgentScriptAST;

      const node = findNode(astToOverviewGraph(ast).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.reasoning?.instructions).toBe('first line\nsecond line');
    });

    it('preserves a plain string instructions leaf (inline form, no template)', () => {
      const ast = {
        subagent: namedMap([
          [
            'S',
            {
              reasoning: {
                instructions: { value: '  one-liner  ' },
              },
            },
          ],
        ]),
      } as unknown as AgentScriptAST;

      const node = findNode(astToOverviewGraph(ast, 'irrelevant').nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.reasoning?.instructions).toBe('one-liner');
    });
  });

  describe('system block', () => {
    it('surfaces system.instructions + welcome/error messages on the meta node', () => {
      const ast = {
        config: { agent_label: leaf('Bot') },
        system: {
          instructions: { value: '  Be helpful  ' },
          messages: {
            welcome: leaf('Hello there!'),
            error: leaf('Something went wrong'),
          },
        },
      } as unknown as AgentScriptAST;

      const meta = findNode(astToOverviewGraph(ast).nodes, 'meta');
      if (meta.data.nodeType !== 'meta') {
        throw new Error('unreachable');
      }
      expect(meta.data.systemInstructions).toBe('Be helpful');
      expect(meta.data.welcomeMessage).toBe('Hello there!');
      expect(meta.data.errorMessage).toBe('Something went wrong');
    });

    it('leaves system fields undefined when the block is absent', () => {
      const ast = { config: { agent_label: leaf('Bot') } } as AgentScriptAST;
      const meta = findNode(astToOverviewGraph(ast).nodes, 'meta');
      if (meta.data.nodeType !== 'meta') {
        throw new Error('unreachable');
      }
      expect(meta.data.systemInstructions).toBeUndefined();
      expect(meta.data.welcomeMessage).toBeUndefined();
      expect(meta.data.errorMessage).toBeUndefined();
    });

    it('rebuilds system.instructions indentation from source when provided', () => {
      const source = ['system:', '  instructions: |', '    Be helpful', '      and concise'].join(
        '\n'
      );
      const ast = {
        system: {
          instructions: {
            __cst: {
              range: {
                start: { line: 1, character: 16 },
                end: { line: 3, character: 17 },
              },
            },
            statements: [{ parts: [{ value: 'Be helpful\nand concise' }] }],
          },
        },
      } as unknown as AgentScriptAST;

      const meta = findNode(astToOverviewGraph(ast, source).nodes, 'meta');
      if (meta.data.nodeType !== 'meta') {
        throw new Error('unreachable');
      }
      expect(meta.data.systemInstructions).toBe('Be helpful\n  and concise');
    });
  });

  describe('action inputs/outputs (param types)', () => {
    it('reads identifier, subscript, member, legacy and bare-string types — plus label', () => {
      const action = {
        inputs: namedMap([
          ['plain', { type: 'string' }],
          ['ident', { type: { __kind: 'Identifier', name: 'number' } }],
          [
            'listed',
            {
              type: {
                __kind: 'SubscriptExpression',
                object: { name: 'list' },
                index: { name: 'string' },
              },
            },
          ],
          [
            'member',
            {
              type: {
                __kind: 'MemberExpression',
                object: { name: 'Schema' },
                property: { name: 'Account' },
              },
            },
          ],
          ['legacy', { type: { value: 'boolean' } }],
          ['untyped', { label: leaf('No Type') }],
          ['flagged', { type: 'string', label: leaf('Req') }],
        ]),
        outputs: namedMap([
          // MemberExpression with no property — falls back to the object's name.
          ['solo', { type: { __kind: 'MemberExpression', object: { name: 'X' } } }],
          // Whitespace-only string type collapses to undefined.
          ['blank', { type: '   ' }],
          // Non-object type leaf is ignored.
          ['weird', { type: 42 }],
        ]),
      };
      const block = { actions: namedMap([['act', action]]) };
      const ast = { subagent: namedMap([['S', block]]) } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      const a = node.data.actions[0];
      expect(a.inputs).toEqual([
        { name: 'plain', type: 'string', label: undefined },
        { name: 'ident', type: 'number', label: undefined },
        { name: 'listed', type: 'list[string]', label: undefined },
        { name: 'member', type: 'Schema.Account', label: undefined },
        { name: 'legacy', type: 'boolean', label: undefined },
        { name: 'untyped', type: undefined, label: 'No Type' },
        { name: 'flagged', type: 'string', label: 'Req' },
      ]);
      expect(a.outputs).toEqual([
        { name: 'solo', type: 'X', label: undefined },
        { name: 'blank', type: undefined, label: undefined },
        { name: 'weird', type: undefined, label: undefined },
      ]);
    });

    it('returns empty inputs/outputs when the params collection is not a NamedMap', () => {
      const block = {
        actions: namedMap([['act', { inputs: 'not-a-map', outputs: { __keyword: 'x' } }]]),
      };
      const ast = { subagent: namedMap([['S', block]]) } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.actions[0].inputs).toEqual([]);
      expect(node.data.actions[0].outputs).toEqual([]);
    });
  });

  describe('shorthand target edge cases', () => {
    it('returns undefined when the CST children carry no expression_with_to sibling', () => {
      const entry = {
        __cst: {
          node: {
            parent: {
              children: [
                { type: 'key', text: 'name' },
                { type: ':', text: ':' },
              ],
            },
          },
        },
      };
      const ast = {
        subagent: namedMap([['S', { actions: namedMap([['noshort', entry]]) }]]),
      } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.actions[0].target).toBeUndefined();
    });

    it('returns undefined when expression_with_to.text is whitespace only', () => {
      const entry = {
        __cst: {
          node: {
            parent: {
              children: [{ type: 'expression_with_to', text: '   ' }],
            },
          },
        },
      };
      const ast = {
        subagent: namedMap([['S', { actions: namedMap([['blank', entry]]) }]]),
      } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.actions[0].target).toBeUndefined();
    });
  });

  describe('reasoning bail-outs and fragment fallback', () => {
    it('returns undefined when reasoning has neither instructions nor actions', () => {
      const ast = {
        subagent: namedMap([['S', { reasoning: { description: leaf('just metadata, no body') } }]]),
      } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.reasoning).toBeUndefined();
    });

    it('falls back to fragments when CST range is missing the end position', () => {
      const ast = {
        subagent: namedMap([
          [
            'S',
            {
              reasoning: {
                instructions: {
                  __cst: { range: { start: { line: 0, character: 0 } } },
                  statements: [{ parts: [{ value: 'frag-text' }] }],
                },
              },
            },
          ],
        ]),
      } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast, 'line0\nline1').nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.reasoning?.instructions).toBe('frag-text');
    });

    it('falls back to fragments when CST range fields are not numbers', () => {
      const ast = {
        subagent: namedMap([
          [
            'S',
            {
              reasoning: {
                instructions: {
                  __cst: {
                    range: {
                      start: { line: '0', character: 0 },
                      end: { line: 1, character: 0 },
                    },
                  },
                  statements: [{ parts: [{ value: 'frag-text' }] }],
                },
              },
            },
          ],
        ]),
      } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast, 'a\nb').nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.reasoning?.instructions).toBe('frag-text');
    });

    it('falls back to fragments when CST range is reversed (end < start)', () => {
      const ast = {
        subagent: namedMap([
          [
            'S',
            {
              reasoning: {
                instructions: {
                  __cst: {
                    range: {
                      start: { line: 5, character: 0 },
                      end: { line: 2, character: 0 },
                    },
                  },
                  statements: [{ parts: [{ value: 'frag-text' }] }],
                },
              },
            },
          ],
        ]),
      } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast, 'a\nb\nc\nd\ne\nf').nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.reasoning?.instructions).toBe('frag-text');
    });

    it('falls back to fragments when the source slice is empty (keyword-line-only range)', () => {
      // Range begins on the `instructions:` keyword line and ends on the
      // same line, so the keyword-skip leaves an empty slice. The rebuild
      // path bails out and the fragment path runs.
      const source = ['reasoning:', '  instructions: |'].join('\n');
      const ast = {
        subagent: namedMap([
          [
            'S',
            {
              reasoning: {
                instructions: {
                  __cst: {
                    range: {
                      start: { line: 1, character: 17 },
                      end: { line: 1, character: 18 },
                    },
                  },
                  statements: [{ parts: [{ value: 'frag-text' }] }],
                },
              },
            },
          ],
        ]),
      } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast, source).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.reasoning?.instructions).toBe('frag-text');
    });

    it('returns undefined for instructions whose only key is a non-array statements', () => {
      const ast = {
        subagent: namedMap([
          [
            'S',
            {
              reasoning: {
                // No `value`, no `statements` array — both rebuild and
                // fragment paths bail out.
                instructions: { foo: 'bar' },
                // Still need at least one action for the reasoning block
                // itself to surface (otherwise readReasoning short-circuits).
                actions: namedMap([['noop', { description: leaf('x') }]]),
              },
            },
          ],
        ]),
      } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.reasoning?.instructions).toBeUndefined();
      expect(node.data.reasoning?.actionRefs).toEqual(['noop']);
    });

    it('skips non-object statements and statements whose parts is not an array', () => {
      const ast = {
        subagent: namedMap([
          [
            'S',
            {
              reasoning: {
                instructions: {
                  statements: [
                    null,
                    'string-stmt',
                    { parts: 'not-an-array' },
                    { parts: [{ value: 'kept' }, { value: ' line' }] },
                  ],
                },
              },
            },
          ],
        ]),
      } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.reasoning?.instructions).toBe('kept line');
    });

    it('returns undefined for an empty-string inline instructions leaf', () => {
      const ast = {
        subagent: namedMap([
          [
            'S',
            {
              reasoning: {
                instructions: { value: '   ' },
                actions: namedMap([['noop', { description: leaf('x') }]]),
              },
            },
          ],
        ]),
      } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.reasoning?.instructions).toBeUndefined();
    });
  });

  describe('variableTypes', () => {
    it('surfaces declared top-level variable types on subagent nodes', () => {
      const ast = {
        variables: namedMap([
          ['name', { type: 'string' }],
          ['count', { type: { __kind: 'Identifier', name: 'number' } }],
          [
            'products',
            {
              type: {
                __kind: 'SubscriptExpression',
                object: { name: 'list' },
                index: { name: 'object' },
              },
            },
          ],
          // No type at all — should be skipped.
          ['untyped', { label: leaf('No Type') }],
        ]),
        subagent: namedMap([['S', { label: leaf('S') }]]),
      } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.variableTypes).toEqual({
        name: 'string',
        count: 'number',
        products: 'list[object]',
      });
    });

    it('returns undefined when no variables block is present', () => {
      const ast = {
        subagent: namedMap([['S', { label: leaf('S') }]]),
      } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.variableTypes).toBeUndefined();
    });

    it('returns undefined when every variable entry lacks type info', () => {
      const ast = {
        variables: namedMap([['a', { label: leaf('A') }]]),
        subagent: namedMap([['S', { label: leaf('S') }]]),
      } as unknown as AgentScriptAST;
      const node = findNode(astToOverviewGraph(ast).nodes, 'subagent-S');
      if (node.data.nodeType !== 'subagent') {
        throw new Error('unreachable');
      }
      expect(node.data.variableTypes).toBeUndefined();
    });
  });

  it('integrates end-to-end: meta + 1 start + 2 subagents = 4 nodes, 3 edges', () => {
    const ast = {
      config: { agent_label: leaf('Bot') },
      start_agent: namedMap([['Start', { label: leaf('Start') }]]),
      subagent: namedMap([
        ['A', { label: leaf('A') }],
        ['B', { label: leaf('B') }],
      ]),
    } as unknown as AgentScriptAST;

    const { nodes, edges } = astToOverviewGraph(ast);
    expect(nodes).toHaveLength(4);
    expect(edges).toHaveLength(3);
  });
});
