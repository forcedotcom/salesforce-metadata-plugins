/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  intentFlowLayoutSignature,
  intentFlowStructuralSignature,
} from '../ui/components/IntentFlowCanvas';
import { makeIntentFlow } from './testUtils';
import type { IntentFlow } from '../types';

/**
 * The viewport's `resetKey` is the STRUCTURAL signature, so a live update that
 * only edits text must NOT re-fit (the user keeps their pan/zoom) while a shape
 * change (nodes/edges/groups added, removed or rewired) MUST re-fit. These are
 * the two halves of that contract, tested on the pure signatures that drive it:
 *   - the structural signature is STABLE across any text-only edit, and
 *   - it CHANGES on every kind of shape edit.
 * The text-inclusive layout signature is the foil: it changes on text edits
 * (the layout reflows), which is exactly why it must not drive the re-fit.
 */
describe('intentFlowStructuralSignature', () => {
  const base = makeIntentFlow();

  // Text that the layout engine consumes (so it reflows): the structural
  // signature must stay stable while the text-inclusive layout signature moves.
  const layoutTextEdits: [name: string, mutate: (flow: IntentFlow) => IntentFlow][] = [
    [
      'a node label',
      (f) => ({ ...f, nodes: f.nodes.map((n, i) => (i === 0 ? { ...n, label: 'Renamed' } : n)) }),
    ],
    [
      'a node intent',
      (f) => ({
        ...f,
        nodes: f.nodes.map((n, i) => (i === 0 ? { ...n, intent: 'New intent text' } : n)),
      }),
    ],
    [
      'an edge label',
      (f) => ({ ...f, edges: f.edges.map((e, i) => (i === 1 ? { ...e, label: 'Different' } : e)) }),
    ],
    [
      'a group description',
      (f) => ({ ...f, groups: (f.groups ?? []).map((g) => ({ ...g, description: 'Reworded' })) }),
    ],
  ];

  it.each(layoutTextEdits)('is stable when only %s changes', (_name, mutate) => {
    const edited = mutate(base);
    expect(intentFlowStructuralSignature(edited)).toBe(intentFlowStructuralSignature(base));
    // Sanity: the edit really happened, and the text-inclusive layout signature
    // DID move — proving the structural signature's stability is selective, not
    // a no-op that would ignore genuine shape changes too.
    expect(intentFlowLayoutSignature(edited)).not.toBe(intentFlowLayoutSignature(base));
  });

  // Header prose is neither structural nor a layout input (the layout engine
  // only reads nodes/edges/groups): editing it must leave the signature stable.
  const headerTextEdits: [name: string, mutate: (flow: IntentFlow) => IntentFlow][] = [
    ['the flow label', (f) => ({ ...f, flowLabel: 'A Totally Different Flow Name' })],
    ['the flow description', (f) => ({ ...f, flowDescription: 'Reworded narrative.' })],
  ];

  it.each(headerTextEdits)('is stable when only %s changes', (_name, mutate) => {
    expect(intentFlowStructuralSignature(mutate(base))).toBe(intentFlowStructuralSignature(base));
  });

  const shapeEdits: [name: string, mutate: (flow: IntentFlow) => IntentFlow][] = [
    [
      'a node is added',
      (f) => ({ ...f, nodes: [...f.nodes, { id: 'extra', label: 'Extra', type: 'process' }] }),
    ],
    ['a node is removed', (f) => ({ ...f, nodes: f.nodes.slice(0, -1) })],
    [
      'a node type changes',
      (f) => ({ ...f, nodes: f.nodes.map((n, i) => (i === 2 ? { ...n, type: 'end' } : n)) }),
    ],
    [
      'an edge is rewired',
      (f) => ({ ...f, edges: f.edges.map((e, i) => (i === 3 ? { ...e, to: 'start' } : e)) }),
    ],
    [
      'an edge kind changes',
      (f) => ({ ...f, edges: f.edges.map((e, i) => (i === 0 ? { ...e, kind: 'fault' } : e)) }),
    ],
    [
      'a group member changes',
      (f) => ({
        ...f,
        groups: (f.groups ?? []).map((g) => ({ ...g, memberNodeIds: ['start', 'act'] })),
      }),
    ],
  ];

  it.each(shapeEdits)('changes when %s', (_name, mutate) => {
    expect(intentFlowStructuralSignature(mutate(base))).not.toBe(
      intentFlowStructuralSignature(base)
    );
  });

  it('treats an absent groups array the same as an empty one', () => {
    const withGroups = makeIntentFlow({ groups: [] });
    const { groups: _dropped, ...withoutGroups } = makeIntentFlow();
    expect(intentFlowStructuralSignature(withoutGroups as IntentFlow)).toBe(
      intentFlowStructuralSignature(withGroups)
    );
  });
});
