/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — agent render + payload-guard.
 *
 * Render: the real AgentParser runs over a committed .agent file; the React
 * Flow graph must draw at least one node. Guard: a payload missing the
 * pre-built `graph.nodes` array must surface the invalid-data error block.
 */
import { test, expect } from '@playwright/test';
import { buildPayload } from '../setup/build-payload';
import {
  loadPayload,
  fileContext,
  openPlugin,
  expectInvalidDataError,
  FRAME_ERROR,
} from './support';

const PLUGIN = 'agent';
const SUCCESS = '.agent-app .react-flow__node';
const ROOT_CLASS = 'agent-app';

test('agent renders the graph from a real parse', async ({ page }) => {
  const errors = await openPlugin(page, PLUGIN, await buildPayload(PLUGIN));
  // The parsed agent graph: the bot node plus its two subagent nodes...
  await expect(page.locator(SUCCESS)).toHaveCount(3);
  await expect(page.locator(SUCCESS, { hasText: 'Support Bot' })).toHaveCount(1);
  await expect(page.locator(SUCCESS, { hasText: 'Main Router' })).toHaveCount(1);
  // ...wired together, so the edges must be drawn too.
  await expect(page.locator('.agent-app .react-flow__edge')).not.toHaveCount(0);
  expect(errors.join('\n')).not.toContain(FRAME_ERROR);
});

test('agent rejects a payload with no graph nodes', async ({ page }) => {
  const data = await loadPayload('agent.invalid.json');
  await openPlugin(page, PLUGIN, {
    data,
    context: fileContext(PLUGIN, '.agent'),
    fileId: 'agent:invalid',
  });
  await expectInvalidDataError(page, ROOT_CLASS);
  await expect(page.locator(SUCCESS)).toHaveCount(0);
});
