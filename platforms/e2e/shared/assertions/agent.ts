/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/** Agent: the graph drawn for `Support_Bot.agent` (the primary fixture). */
import { expect } from '@playwright/test';
import { agentCase } from '../cases/agent.js';
import { expectNoErrorBlock, find, type Root } from './root.js';

/** Edges the parser draws between the three nodes (pinned by the web spec). */
const EDGES = 2;

export async function expectAgentRendered(root: Root): Promise<void> {
  const nodes = find(root, agentCase.success);
  // The parsed agent graph: the bot node plus its two subagent nodes...
  await expect(nodes).toHaveCount(3);
  await expect(find(root, agentCase.success, { hasText: 'Support Bot' })).toHaveCount(1);
  await expect(find(root, agentCase.success, { hasText: 'Main Router' })).toHaveCount(1);
  // ...wired together, so the edges must be drawn too.
  await expect(find(root, '.agent-app .react-flow__edge')).toHaveCount(EDGES);
  // React Flow's colour mode follows the host theme (`.dark` or `.light`)...
  const flow = find(root, '.agent-app .react-flow');
  await expect(flow).toHaveClass(/(^|\s)(dark|light)(\s|$)/);
  // ...and stays in sync when the host flips its theme while the view is open.
  // The root's inline `color-scheme` is what the resolver reads first, so the
  // flip works whatever theme sheet the host inlined. Restored afterwards.
  const html = find(root, 'html');
  const previous = await html.evaluate((el) => el.style.colorScheme);
  try {
    await html.evaluate((el) => (el.style.colorScheme = 'light'));
    await expect(flow).toHaveClass(/(^|\s)light(\s|$)/);
    await html.evaluate((el) => (el.style.colorScheme = 'dark'));
    await expect(flow).toHaveClass(/(^|\s)dark(\s|$)/);
  } finally {
    await html.evaluate((el, value) => (el.style.colorScheme = value), previous);
  }
  await expectNoErrorBlock(root, agentCase.rootClass);
}
