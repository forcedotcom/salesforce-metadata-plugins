/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Render the `colorMode` prop into markup so the test can read what ReactFlow got.
jest.mock('@xyflow/react', () => ({
  ...jest.requireActual('@xyflow/react'),
  ReactFlow: ({ colorMode }: { colorMode?: string }) =>
    require('react').createElement('div', { 'data-color-mode': colorMode }),
}));

import { Graph } from '../graph/Graph';
import { SubagentDetailPanel } from '../components/SubagentDetailPanel';

function stubHostTheme(colorScheme: string): void {
  (globalThis as any).document = {
    documentElement: {},
    body: { classList: { contains: () => false } },
  };
  (globalThis as any).getComputedStyle = () => ({ getPropertyValue: () => colorScheme });
}

afterEach(() => {
  delete (globalThis as any).document;
  delete (globalThis as any).getComputedStyle;
});

const graph = {
  nodes: [
    {
      id: 'meta',
      type: 'meta',
      position: { x: 0, y: 0 },
      data: { nodeType: 'meta', label: 'Bot' },
    },
  ],
  edges: [],
} as any;

const subagent = {
  nodeType: 'subagent',
  name: 'a',
  label: 'A',
  description: '',
  actions: [],
  reasoning: '',
} as any;

describe.each([
  ['Graph', () => React.createElement(Graph, { graph })],
  [
    'SubagentDetailPanel',
    () => React.createElement(SubagentDetailPanel, { subagent, onBack: () => undefined }),
  ],
])('%s colorMode wiring', (_name, element) => {
  it.each(['light', 'dark'])('passes the host-resolved "%s" mode to ReactFlow', (scheme) => {
    stubHostTheme(scheme);
    expect(renderToStaticMarkup(element())).toContain(`data-color-mode="${scheme}"`);
  });
});
