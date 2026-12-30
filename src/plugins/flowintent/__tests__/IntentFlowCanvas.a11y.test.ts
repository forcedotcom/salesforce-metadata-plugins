/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  IntentFlowCanvas,
  describeBranches,
  indexBranchNavigation,
  indexCanvasRows,
  intentFlowLayoutSignature,
  resolveArrowUpTarget,
  resolveNavigationTarget,
} from '../ui/components/IntentFlowCanvas';
import { makeIntentFlow } from './testUtils';
import type { IntentFlow } from '../types';

/**
 * Accessibility structure of the FlowIntent diagram (PR#45 [6546411] + [6546415]).
 * Rendered to static markup — the plugin runs in a webview, but the a11y-relevant
 * output is server-renderable and jest runs in a `node` env (no jsdom), matching
 * the existing `renderToString` test idiom in this package.
 *
 * Accessibility behavior covered here:
 *   - diagram wrapped in a `<main>` landmark with an accessible name;
 *   - node cards retain list semantics and are individually reachable by Tab;
 *   - the flow-level `flowDescription` prose is restored in the header as the
 *     text alternative; the `intentSummary` <ul> stays omitted (product trim),
 *     falling back to intentSummary-as-PROSE only when flowDescription is absent.
 */
function render(data: IntentFlow): string {
  return renderToStaticMarkup(React.createElement(IntentFlowCanvas, { data }));
}

describe('IntentFlowCanvas navigation', () => {
  it('prefers normal edges for vertical arrows even when the fault edge comes first', () => {
    const { up, down } = indexBranchNavigation(
      makeIntentFlow({
        edges: [
          { from: 'start', to: 'decide' },
          { from: 'decide', to: 'done', kind: 'fault' },
          { from: 'decide', to: 'act' },
          { from: 'act', to: 'done' },
        ],
      })
    );

    expect(down.get('decide')?.to).toBe('act');
    expect(up.get('done')?.from).toBe('act');
  });

  it('tabs through branches before a merge and prefers the recorded arrival for ArrowUp', () => {
    const flow = makeIntentFlow();
    const navigation = indexBranchNavigation({
      ...flow,
      nodes: [...flow.nodes, { id: 'review', label: 'Review', type: 'process' }],
      edges: [
        { from: 'start', to: 'decide' },
        { from: 'decide', to: 'act' },
        { from: 'decide', to: 'review' },
        { from: 'act', to: 'done' },
        { from: 'review', to: 'done' },
      ],
    });
    const arrivals = new Map<string, string>();

    expect(navigation.order).toEqual(['start', 'decide', 'act', 'review', 'done']);
    expect(resolveArrowUpTarget('done', navigation, arrivals)).toBe('act');
    arrivals.set('done', 'review');
    expect(resolveArrowUpTarget('done', navigation, arrivals)).toBe('review');
  });

  it('excludes loop-backs from Tab order and vertical arrow destinations', () => {
    const flow = makeIntentFlow();
    const { order, up, down } = indexBranchNavigation({
      ...flow,
      nodes: flow.nodes.map((node) => (node.id === 'decide' ? { ...node, type: 'loop' } : node)),
      edges: [
        { from: 'act', to: 'decide', kind: 'loop-back' },
        { from: 'start', to: 'decide' },
        { from: 'decide', to: 'act' },
        { from: 'decide', to: 'done' },
      ],
    });

    expect(order).toEqual(['start', 'decide', 'act', 'done']);
    expect(up.get('decide')?.from).toBe('start');
    expect(down.has('act')).toBe(false);
  });

  it('uses layout rows for sideways moves and skips cards at the same x position', () => {
    const card = { type: 'process' as const, width: 100, height: 50 };
    const { orderedNodes, sideways } = indexCanvasRows(
      [
        { ...card, id: 'right', label: 'Right', rowIndex: 1, x: 300, y: 120.6 },
        { ...card, id: 'middle-a', label: 'Middle A', rowIndex: 1, x: 200, y: 120.3 },
        { ...card, id: 'middle-b', label: 'Middle B', rowIndex: 1, x: 200, y: 120.5 },
        { ...card, id: 'left', label: 'Left', rowIndex: 1, x: 100, y: 120.4 },
        { ...card, id: 'next', label: 'Next row', rowIndex: 2, x: 200, y: 240.4 },
      ],
      ['left', 'middle-b', 'middle-a', 'right', 'next']
    );
    expect(orderedNodes.map(({ id }) => id)).toEqual([
      'left',
      'middle-b',
      'middle-a',
      'right',
      'next',
    ]);
    expect(sideways.get('left')).toEqual({ right: 'middle-a' });
    expect(sideways.get('middle-a')).toEqual({ left: 'left', right: 'right' });
    expect(sideways.get('middle-b')).toEqual({ left: 'left', right: 'right' });
    expect(sideways.get('right')).toEqual({ left: 'middle-a' });
    expect(sideways.get('next')).toEqual({});
  });

  it('names a destination once when its branch label matches', () => {
    const { nodes } = makeIntentFlow();
    const descriptions = describeBranches(nodes, [
      { from: 'decide', to: 'act', kind: 'branch', label: ' Do the thing ' },
      { from: 'decide', to: 'done', kind: 'branch', label: 'No' },
    ]);

    expect(descriptions.get('decide')).toBe('Next steps. Do the thing. No leads to Done.');
  });

  describe('describeBranches', () => {
    const nodes = [
      { id: 'decide', label: 'Decide' },
      { id: 'a', label: 'Approve' },
      { id: 'b', label: 'Reject' },
      { id: 'c', label: 'Wait!' },
    ];

    it('gives no description to a node with a single outgoing edge', () => {
      const descriptions = describeBranches(nodes, [
        { from: 'decide', to: 'a', kind: 'branch', label: 'Yes' },
      ]);
      expect(descriptions.has('decide')).toBe(false);
      expect(descriptions.size).toBe(0);
    });

    it('labels an unlabeled fault edge "Fault" and ignores blank labels', () => {
      const descriptions = describeBranches(nodes, [
        { from: 'decide', to: 'a' },
        { from: 'decide', to: 'b', kind: 'fault' },
        { from: 'decide', to: 'c', kind: 'fault', label: '   ' },
      ]);
      expect(descriptions.get('decide')).toBe(
        'Next steps. Approve. Fault leads to Reject. Fault leads to Wait!'
      );
    });

    it('does not add a second period when the sentence already ends in punctuation', () => {
      const descriptions = describeBranches(nodes, [
        { from: 'decide', to: 'a', kind: 'branch', label: 'Is it ok?' },
        { from: 'decide', to: 'c' },
      ]);
      expect(descriptions.get('decide')).toBe('Next steps. Is it ok? leads to Approve. Wait!');
    });

    it('skips loop-backs and throws on an unknown destination', () => {
      expect(
        describeBranches(nodes, [
          { from: 'decide', to: 'a' },
          { from: 'decide', to: 'b', kind: 'loop-back' },
        ]).size
      ).toBe(0);
      expect(() => describeBranches(nodes, [{ from: 'decide', to: 'zzz' }])).toThrow(
        /unknown node/
      );
    });
  });

  it.each(['', '   '])('uses readable branch announcements for blank edge labels (%j)', (label) => {
    const { nodes } = makeIntentFlow();
    const descriptions = describeBranches(nodes, [
      { from: 'decide', to: 'act', kind: 'branch', label },
      { from: 'decide', to: 'done', kind: 'fault', label },
      { from: 'act', to: 'done', kind: 'sequence' },
      { from: 'act', to: 'decide', kind: 'loop-back' },
    ]);

    expect(descriptions.get('decide')).toBe('Next steps. Do the thing. Fault leads to Done.');
    expect(descriptions.has('act')).toBe(false);
  });
});

describe('resolveNavigationTarget', () => {
  const flow = makeIntentFlow();
  const nav = indexBranchNavigation(flow);
  const first = nav.order[0];
  const last = nav.order[nav.order.length - 1];
  const none = new Map<string, string>();

  it('Home and End jump to the first and last step in tab order', () => {
    const mid = nav.order[1];
    expect(resolveNavigationTarget('Home', mid, nav, none, new Map())).toBe(first);
    expect(resolveNavigationTarget('End', mid, nav, none, new Map())).toBe(last);
  });

  it('Home and End on the first and last step resolve to themselves', () => {
    expect(resolveNavigationTarget('Home', first, nav, none, new Map())).toBe(first);
    expect(resolveNavigationTarget('End', last, nav, none, new Map())).toBe(last);
  });

  it('Left and Right resolve neighbours and leave the key alone with none', () => {
    const sideways = new Map([
      ['a', { right: 'b' }],
      ['b', { left: 'a' }],
      ['c', {}],
    ]);
    expect(resolveNavigationTarget('ArrowRight', 'a', nav, none, sideways)).toBe('b');
    expect(resolveNavigationTarget('ArrowLeft', 'b', nav, none, sideways)).toBe('a');
    expect(resolveNavigationTarget('ArrowLeft', 'a', nav, none, sideways)).toBeUndefined();
    expect(resolveNavigationTarget('ArrowRight', 'b', nav, none, sideways)).toBeUndefined();
    expect(resolveNavigationTarget('ArrowRight', 'c', nav, none, sideways)).toBeUndefined();
    expect(resolveNavigationTarget('ArrowRight', 'unknown', nav, none, sideways)).toBeUndefined();
  });

  it('ArrowUp on the first step and ArrowDown on the last have no target', () => {
    expect(resolveNavigationTarget('ArrowUp', first, nav, none, new Map())).toBeUndefined();
    expect(resolveNavigationTarget('ArrowDown', last, nav, none, new Map())).toBeUndefined();
  });

  it('ignores keys it does not handle', () => {
    expect(resolveNavigationTarget('a', first, nav, none, new Map())).toBeUndefined();
    expect(resolveNavigationTarget('PageDown', first, nav, none, new Map())).toBeUndefined();
  });
});

describe('IntentFlowCanvas invalid graphs', () => {
  it('throws on a dangling edge instead of a non-null crash', () => {
    const flow = makeIntentFlow();
    expect(() =>
      indexBranchNavigation({ ...flow, edges: [...flow.edges, { from: 'start', to: 'ghost' }] })
    ).toThrow(/unknown node/);
    expect(() => describeBranches([{ id: 'a', label: 'A' }], [{ from: 'a', to: 'ghost' }])).toThrow(
      /unknown node/
    );
  });

  it('throws on a non-loop cycle instead of silently dropping cards', () => {
    const flow = makeIntentFlow();
    expect(() =>
      indexBranchNavigation({
        ...flow,
        nodes: [
          { id: 'a', label: 'A', type: 'process' },
          { id: 'b', label: 'B', type: 'process' },
        ],
        edges: [
          { from: 'a', to: 'b' },
          { from: 'b', to: 'a' },
        ],
      })
    ).toThrow(/cycle/);
  });
});

describe('IntentFlowCanvas accessibility', () => {
  describe('[6546415] diagram landmark + list semantics', () => {
    it('wraps the diagram in a <main> landmark with an accessible name', () => {
      const html = render(makeIntentFlow({ flowLabel: 'My Payroll Flow' }));
      expect(html).toContain('<main');
      // Accessible name references the flow label so the region is identifiable.
      expect(html).toMatch(/<main[^>]*aria-label="[^"]*My Payroll Flow[^"]*"/);
    });

    it('rejects a forward cycle with no loop-back edge in the layout, before any card renders', () => {
      const flow = makeIntentFlow({
        nodes: [
          { id: 'a', label: 'Entry', type: 'start' },
          { id: 'b', label: 'Stuck one', type: 'process' },
          { id: 'c', label: 'Stuck two', type: 'process' },
        ],
        edges: [
          { from: 'a', to: 'b' },
          { from: 'b', to: 'c' },
          { from: 'c', to: 'b' },
        ],
        groups: [],
      });
      expect(() => render(flow)).toThrow('non-loop edges contain a cycle');
    });

    it('makes each node card a tab stop inside a focusable pan/zoom viewport', () => {
      const html = render(makeIntentFlow());
      // A list wrapper with list items — SR announces "list, N items".
      expect(html).toMatch(/role="list"|<ul/);
      const nodeCount = makeIntentFlow().nodes.length;
      const listItems = html.match(/<li>/g) ?? [];
      expect(listItems.length).toBe(nodeCount);
      // List items are not focusable themselves; each card inside is a tab stop
      // (branch-ordered Tab + arrow navigation), and the shared pan/zoom viewport
      // is one more, so keyboard users can also pan and zoom.
      for (const li of listItems) {
        expect(li).not.toContain('tabindex');
      }
      expect(html.match(/tabindex="0"/g) ?? []).toHaveLength(nodeCount + 1);
      expect(html).toMatch(/class="mv-canvas-viewport"[^>]*tabindex="0"/);
      // The viewport is a `role="group"` (not "application"): this keeps the
      // screen reader in browse mode so the interactive controls inside the
      // canvas stay reachable and named. `aria-roledescription` names it as a
      // pan/zoom canvas, and the keyboard hint rides on `aria-describedby`
      // (a visually-hidden span) rather than on the accessible name.
      expect(html).toMatch(/class="mv-canvas-viewport"[^>]*role="group"/);
      expect(html).not.toContain('role="application"');
      expect(html).toMatch(
        /class="mv-canvas-viewport"[^>]*aria-roledescription="Pan and zoom canvas"/
      );
      const describedBy = html.match(/class="mv-canvas-viewport"[^>]*aria-describedby="([^"]+)"/);
      expect(describedBy).not.toBeNull();
      const hintId = describedBy![1];
      // The referenced element exists and carries the keyboard hint text.
      expect(html).toContain(`id="${hintId}"`);
      expect(html).toMatch(new RegExp(`id="${hintId}"[^>]*>[^<]*arrow keys`));
    });

    it('keeps decorative edge SVGs hidden from assistive tech', () => {
      const html = render(makeIntentFlow());
      expect(html).toContain('aria-hidden="true"');
    });

    it('renders source circles and one target arrow per shared destination trunk', () => {
      const flow: IntentFlow = {
        flowLabel: 'Shared ports',
        nodes: [
          { id: 'start', label: 'Start', type: 'start' },
          { id: 'work', label: 'Work', type: 'process' },
          { id: 'left', label: 'Left', type: 'process' },
          { id: 'right', label: 'Right', type: 'process' },
          { id: 'fault-end', label: 'Fault End', type: 'end' },
        ],
        edges: [
          { from: 'start', to: 'work' },
          { from: 'work', to: 'left' },
          { from: 'work', to: 'right', kind: 'fault' },
          { from: 'right', to: 'fault-end' },
        ],
      };
      const html = render(flow);
      expect(html.match(/class="edge-endpoint/g)).toHaveLength(4);
      expect(html.match(/edge-endpoint--fault/g)).toHaveLength(2);
      expect(html.match(/class="edge-arrow-anchor"/g)).toHaveLength(4);
      expect(html.match(/marker-end="url\(#flowintent-edge-arrow\)"/g)).toHaveLength(2);
      expect(html.match(/marker-end="url\(#flowintent-fault-edge-arrow\)"/g)).toHaveLength(2);
      expect(html.match(/class="edge-path edge-trunk/g)).toHaveLength(7);
      expect(html).toContain('data-node-id="start" data-face="bottom"');
      expect(html).toContain('data-node-id="work" data-face="right"');
      expect(html).not.toContain('data-face="top"');
      expect(html).not.toContain('data-face="left"');
      expect(html.match(/edge-trunk edge-path--fault/g)).toHaveLength(3);
      expect(html).toContain('edge-path--sequence edge-path--fault');
    });

    it('renders a fault GoTo with its own fault arrow without repainting the normal target trunk', () => {
      const html = render({
        flowLabel: 'Fault GoTo',
        nodes: [
          { id: 'start', label: 'Start', type: 'start' },
          { id: 'work', label: 'Work', type: 'process' },
          { id: 'main', label: 'Main', type: 'process' },
          { id: 'handler', label: 'Handler', type: 'process' },
          { id: 'done', label: 'Done', type: 'end' },
        ],
        edges: [
          { from: 'start', to: 'work' },
          { from: 'work', to: 'main' },
          { from: 'work', to: 'handler', kind: 'fault' },
          { from: 'handler', to: 'main' },
          { from: 'main', to: 'done' },
        ],
      });
      expect(html.match(/marker-end="url\(#flowintent-fault-edge-arrow\)"/g)).toHaveLength(2);
      expect(html.match(/marker-end="url\(#flowintent-edge-arrow\)"/g)).toHaveLength(3);
      expect(html).toContain('edge-path--sequence edge-path--fault');
    });

    it('renders the larger arrowhead on standard and loop-back destinations', () => {
      const html = render({
        flowLabel: 'Loop arrow',
        nodes: [
          { id: 'loop', label: 'Loop', type: 'loop' },
          { id: 'body', label: 'Body', type: 'process' },
          { id: 'done', label: 'Done', type: 'end' },
        ],
        edges: [
          { from: 'loop', to: 'body', kind: 'sequence' },
          { from: 'loop', to: 'done', kind: 'sequence' },
          { from: 'body', to: 'loop', kind: 'loop-back' },
        ],
      });

      expect(html).toContain('id="flowintent-edge-arrow"');
      expect(html).toContain('class="edge-arrow edge-arrow-halo"');
      expect(html).toContain('markerUnits="userSpaceOnUse"');
      expect(html).toContain('viewBox="-1 -1 12 12"');
      expect(html).toContain('refX="5"');
      expect(html).toContain('markerWidth="12"');
      expect(html).toContain('markerHeight="12"');
      expect(html.match(/marker-end="url\(#flowintent-edge-arrow\)"/g)).toHaveLength(3);
      expect(html.match(/class="edge-arrow-anchor"/g)).toHaveLength(3);
      expect(html).not.toMatch(/edge-path--\S+[^>]*marker-end=/);
      expect(html).not.toContain('data-face="left"');
    });

    it('exposes every edge once in a hidden natural-language connection list', () => {
      const flow = makeIntentFlow({
        nodes: makeIntentFlow().nodes.map((node) =>
          node.id === 'decide' ? { ...node, type: 'loop' as const } : node
        ),
        edges: [
          { from: 'start', to: 'decide', kind: 'sequence' },
          { from: 'decide', to: 'act', kind: 'branch', label: 'Yes' },
          { from: 'decide', to: 'done', kind: 'branch' },
          { from: 'act', to: 'decide', kind: 'loop-back', label: 'Try again' },
        ],
      });
      const html = render(flow);
      const connectionItems = html.match(/<li class="flow-connection">/g) ?? [];
      expect(connectionItems).toHaveLength(flow.edges.length);
      expect(html).toContain('Flow connections');
      expect(html).toContain(
        'Is it ready? connects to Do the thing via Yes. Connection type: branch.'
      );
      expect(html).toContain(
        'Is it ready? connects to Done via After Last. Connection type: branch.'
      );
      expect(html).toContain(
        'Do the thing connects to Is it ready? via Try again. Connection type: loop back.'
      );
      // The hidden semantic section is adjacent to and precedes the visual
      // canvas inside <main>, rather than being absolutely laid out inside it.
      expect(html.indexOf('flow-connections')).toBeLessThan(html.indexOf('intent-canvas'));
    });

    it('reports which loop return is a fault path even though a mixed rail is neutral', () => {
      const html = render({
        flowLabel: 'Mixed returns',
        nodes: [
          { id: 'start', label: 'Start', type: 'start' },
          { id: 'loop', label: 'Loop', type: 'loop' },
          { id: 'a', label: 'A', type: 'process' },
          { id: 'b', label: 'B', type: 'process' },
          { id: 'handler', label: 'Handler', type: 'process' },
          { id: 'done', label: 'Done', type: 'end' },
        ],
        edges: [
          { from: 'start', to: 'loop' },
          { from: 'loop', to: 'a', label: 'For Each' },
          { from: 'loop', to: 'done', label: 'After Last' },
          { from: 'a', to: 'handler', kind: 'fault' },
          { from: 'a', to: 'b' },
          { from: 'b', to: 'loop', kind: 'loop-back' },
          { from: 'handler', to: 'loop', kind: 'loop-back' },
        ],
      });
      expect(html).toContain(
        'Handler connects to Loop. Connection type: loop back. On a fault path.'
      );
      expect(html).toContain('B connects to Loop. Connection type: loop back.<');
    });

    it('exposes group membership even when the flow has no edges', () => {
      const html = render(
        makeIntentFlow({
          nodes: [{ id: 'approval', label: 'Manager approval', type: 'process' }],
          edges: [],
          groups: [
            {
              id: 'approval-group',
              description: 'Approval steps',
              memberNodeIds: ['approval'],
            },
          ],
        })
      );
      expect(html).toContain('Flow groups');
      expect(html).toContain('Approval steps. Members: Manager approval.');
      expect(html).not.toContain('Flow connections');
      expect(html).toMatch(/class="group-outline" aria-hidden="true"/);
    });
  });

  describe('layout signature', () => {
    it('is stable for equivalent content and changes for same-length text changes', () => {
      const flow = makeIntentFlow({
        nodes: [{ id: 'node', label: 'iiiiiiiiiiii', type: 'process' }],
        edges: [],
        groups: [],
      });
      expect(intentFlowLayoutSignature(flow)).toBe(
        intentFlowLayoutSignature({
          ...flow,
          nodes: flow.nodes.map((node) => ({ ...node })),
          edges: [...flow.edges],
          groups: [...(flow.groups ?? [])],
        })
      );
      expect(intentFlowLayoutSignature(flow)).not.toBe(
        intentFlowLayoutSignature({
          ...flow,
          nodes: [{ ...flow.nodes[0], label: 'WWWWWWWWWWWW' }],
        })
      );
    });
  });

  describe('[6546411] flow-level text alternative', () => {
    it('renders flowDescription prose in the header', () => {
      const html = render(
        makeIntentFlow({
          flowDescription: 'Creates a follow-up task when a deal is won.',
          intentSummary: ['bullet one', 'bullet two'],
        })
      );
      expect(html).toContain('intent-description');
      expect(html).toContain('Creates a follow-up task when a deal is won.');
    });

    it('does NOT render the intentSummary as a list of bullets', () => {
      const flow = makeIntentFlow({
        flowDescription: 'Prose is present.',
        intentSummary: ['bullet one', 'bullet two'],
      });
      const html = render(flow);
      // The product trim: intentSummary is not surfaced at all when a prose
      // flowDescription exists, and it is never rendered as list bullets.
      expect(html).not.toContain('bullet one');
    });

    it('falls back to intentSummary rendered as PROSE when flowDescription is absent', () => {
      const flow = makeIntentFlow({
        flowDescription: undefined,
        intentSummary: ['Trigger on won.', 'Notify the owner.'],
      });
      const html = render(flow);
      // Prose element present, carrying the joined summary — never as bullets.
      expect(html).toContain('intent-description');
      expect(html).toContain('Trigger on won.');
      expect(html).toContain('Notify the owner.');
    });

    it('renders no description element when both flowDescription and intentSummary are absent', () => {
      const html = render(makeIntentFlow({ flowDescription: undefined, intentSummary: undefined }));
      expect(html).not.toContain('intent-description');
      // The diagram still renders (title + list) — graceful degradation.
      expect(html).toContain('<main');
    });
  });
});
