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

  it('falls back to developer_name when agent_label is missing or non-string', () => {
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

  it('falls back the start-agent label to "Start Agent" when label is empty', () => {
    const ast = {
      start_agent: namedMap([['S', { label: leaf('   ') }]]),
    } as unknown as AgentScriptAST;
    expect(findNode(astToOverviewGraph(ast).nodes, 'start-agent-S').data.label).toBe('Start Agent');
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

    it('falls back to reasoning.actions for v65-style scripts', () => {
      expect(countFor({ reasoning: { actions: namedMap([['a', leaf(1)]]) } })).toBe(1);
    });

    it('is undefined when there are neither actions nor reasoning', () => {
      expect(countFor({ label: leaf('S') })).toBeUndefined();
    });

    it('is undefined when actions is a primitive (not an object)', () => {
      expect(countFor({ actions: 'not-an-object' })).toBeUndefined();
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
