/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { IntentFlowCanvas, intentFlowLayoutSignature } from '../ui/components/IntentFlowCanvas';
import { makeIntentFlow } from './testUtils';
import type { IntentFlow } from '../types';

/**
 * Accessibility structure of the FlowIntent diagram (PR#45 [6546411] + [6546415]).
 * Rendered to static markup — the plugin runs in a webview, but the a11y-relevant
 * output is server-renderable and jest runs in a `node` env (no jsdom), matching
 * the existing `renderToString` test idiom in this package.
 *
 * Design (resolved with the a11y_expert skill + user, Session 14):
 *   - diagram wrapped in a `<main>` landmark with an accessible name;
 *   - node cards exposed as a LIST (role=list / <li>), NOT focusable divs — the
 *     cards are non-interactive, so SC 2.1.1 (Keyboard) does not require focus;
 *     list semantics satisfy SC 1.3.1 by making the node sequence perceivable;
 *   - the flow-level `flowDescription` prose is restored in the header as the
 *     text alternative; the `intentSummary` <ul> stays omitted (product trim),
 *     falling back to intentSummary-as-PROSE only when flowDescription is absent.
 */
function render(data: IntentFlow): string {
  return renderToStaticMarkup(React.createElement(IntentFlowCanvas, { data }));
}

describe('IntentFlowCanvas accessibility', () => {
  describe('[6546415] diagram landmark + list semantics', () => {
    it('wraps the diagram in a <main> landmark with an accessible name', () => {
      const html = render(makeIntentFlow({ flowLabel: 'My Payroll Flow' }));
      expect(html).toContain('<main');
      // Accessible name references the flow label so the region is identifiable.
      expect(html).toMatch(/<main[^>]*aria-label="[^"]*My Payroll Flow[^"]*"/);
    });

    it('exposes node cards as a non-focusable list; only the interactive viewport is tabbable', () => {
      const html = render(makeIntentFlow());
      // A list wrapper with list items — SR announces "list, N items".
      expect(html).toMatch(/role="list"|<ul/);
      const listItems = html.match(/<li class="node-card[^>]*>/g) ?? [];
      expect(listItems.length).toBe(makeIntentFlow().nodes.length);
      // The non-interactive node cards must NOT be focusable (SC 2.1.1 is about
      // interactive functionality). The only focusable element is the shared
      // pan/zoom viewport, which is keyboard-operable by design (arrows pan,
      // +/-/0 zoom and fit) so keyboard users can reach off-screen content.
      for (const li of listItems) {
        expect(li).not.toContain('tabindex');
      }
      expect(html.match(/tabindex="0"/g) ?? []).toHaveLength(1);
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

    it('keeps natural-height measurement clones hidden from the accessibility tree', () => {
      const flow = makeIntentFlow();
      const html = render(flow);
      expect(html).toContain('class="node-measurement-layer" aria-hidden="true"');
      expect(html.match(/data-node-measurement-id=/g)).toHaveLength(flow.nodes.length);
      const measurementCards = html.match(
        /<div class="node-card [^"]*node-card--measurement"[^>]*>/g
      );
      expect(measurementCards).toHaveLength(flow.nodes.length);
      for (const card of measurementCards ?? []) {
        expect(card).toContain('width:260px');
        expect(card).not.toContain('height:');
      }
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

    it('announces each node type once and keeps the glyph subtree decorative', () => {
      const html = render(
        makeIntentFlow({
          nodes: [{ id: 'only', label: 'Only node', type: 'process' }],
          edges: [],
          groups: [],
        })
      );
      expect(html.match(/Process step:/g)).toHaveLength(1);
      expect(html).toMatch(/node-card__icon" aria-hidden="true"/);
      expect(html).not.toContain('role="img"');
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
      // The only <li> elements are the node cards (the approved list-semantics
      // structure) — never extra list items for summary bullets.
      const listItems = html.match(/<li class="node-card[^>]*>/g) ?? [];
      expect(listItems.length).toBe(flow.nodes.length);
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
      // No extra <li> beyond the node cards → the summary is prose, not a list.
      const listItems = html.match(/<li class="node-card[^>]*>/g) ?? [];
      expect(listItems.length).toBe(flow.nodes.length);
    });

    it('renders no description element when both flowDescription and intentSummary are absent', () => {
      const html = render(makeIntentFlow({ flowDescription: undefined, intentSummary: undefined }));
      expect(html).not.toContain('intent-description');
      // The diagram still renders (title + list) — graceful degradation.
      expect(html).toContain('<main');
    });
  });
});
