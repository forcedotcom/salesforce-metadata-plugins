/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — agent render, payload-guard, bootstrap, live update, vibe-edit.
 *
 * Render: the real AgentParser runs over a committed .agent file; the React
 * Flow graph must draw at least one node. Guard: a payload missing the
 * pre-built `graph.nodes` array must surface the invalid-data error block.
 * The shared suites (./suites) cover the bootstrap, live-update, and
 * vibe-edit paths.
 */
import { test, expect } from '@playwright/test';
import { buildPayload } from '../setup/build-payload';
import { PLUGIN_ERROR } from '../../shared/host-contract';
import {
  BRIDGE_ERROR,
  clone,
  expectErrorBlock,
  expectSent,
  fileContext,
  loadPayload,
  openPlugin,
} from './support';
import { bootstrapSuite, liveUpdateSuite, vibeEditSuite, type PluginCase } from './suites';

const PLUGIN = 'agent';
const SUCCESS = '.agent-app .react-flow__node';
const ROOT_CLASS = 'agent-app';
const INVALID_MESSAGE = 'Agent script data is missing pre-built graph';

interface AgentGraph {
  graph: { nodes: { id: string; data: { label: string } }[] };
}

const agent: PluginCase = {
  id: PLUGIN,
  name: 'Agent',
  rootClass: ROOT_CLASS,
  kind: 'file',
  success: SUCCESS,
  valid: () => buildPayload(PLUGIN),
  // The meta node carries the agent's label ("Support Bot").
  relabel: (response, text) => {
    const next = clone(response);
    const meta = (next.data as AgentGraph).graph.nodes.find((n) => n.id === 'meta');
    if (!meta) {
      throw new Error('agent fixture has no meta node');
    }
    meta.data.label = text;
    return next;
  },
  labelAt: SUCCESS,
  invalid: { data: () => loadPayload('agent.invalid.json'), message: INVALID_MESSAGE },
  // Passes validation, then throws while rendering (caught by the ErrorBoundary).
  crash: (response) => {
    const next = clone(response);
    (next.data as { graph: { edges: unknown } }).graph.edges = {};
    return next;
  },
};

test('agent renders the graph from a real parse', { tag: '@render' }, async ({ page }) => {
  const errors = await openPlugin(page, PLUGIN, await buildPayload(PLUGIN));
  // The parsed agent graph: the bot node plus its two subagent nodes...
  await expect(page.locator(SUCCESS)).toHaveCount(3);
  await expect(page.locator(SUCCESS, { hasText: 'Support Bot' })).toHaveCount(1);
  await expect(page.locator(SUCCESS, { hasText: 'Main Router' })).toHaveCount(1);
  // ...wired together, so the edges must be drawn too.
  await expect(page.locator('.agent-app .react-flow__edge')).not.toHaveCount(0);
  expect(errors.join('\n')).not.toContain(BRIDGE_ERROR);
});

test('agent rejects a payload with no graph nodes', { tag: '@guard' }, async ({ page }) => {
  const context = fileContext(PLUGIN, '.agent');
  await openPlugin(page, PLUGIN, {
    data: await loadPayload('agent.invalid.json'),
    context,
    fileId: 'agent:invalid',
  });
  await expectErrorBlock(page, ROOT_CLASS, 'Error: Invalid Data', {
    message: INVALID_MESSAGE,
    filePath: context.kind === 'file' ? context.filePath : null,
  });
  await expect(page.locator(SUCCESS)).toHaveCount(0);
  const [report] = await expectSent(page, PLUGIN_ERROR);
  expect(report.payload).toMatchObject({
    category: 'Rendering',
    message: 'Agent data structure is invalid',
  });
});

bootstrapSuite(agent);
liveUpdateSuite(agent);
vibeEditSuite(agent, {
  idle: 'Select to Edit',
  active: 'Selecting…',
  placeholder: 'Describe the change you want…',
});
