/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * @update for the VS Code lane: new data reaches the open view through the real
 * host. One test per source kind:
 *  - a file changed on disk: the host re-renders the view (it reloads the
 *    webview, so the check is the new content, not an in-place update);
 *  - a payload updated by its caller: the host pushes `PLUGIN_DATA_UPDATE`, and
 *    the plugin re-renders in place (same React tree, no reload).
 * The web lane covers each plugin's update path; here the point is the real host.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { FrameLocator } from '@playwright/test';
import { FLOWINTENT_SUCCESS } from '../../shared/assertions/flowintent.js';
import { flowCase } from '../../shared/cases/flow.js';
import { fixtureAbsolutePath } from '../../shared/test-data/fixtures.js';
import { fixturePath, openVisualization } from '../support/cases.js';
import { loadPayload, pushPayload } from '../support/payload.js';
import { expect, pluginFrame, test } from '../support/vscode.js';

const UPDATED = 'E2E Updated';

const FLOW_FIXTURE = fixtureAbsolutePath(flowCase.id, flowCase.fixture);

/** Tag the mounted tree. A remount or a reload drops the tag; an in-place re-render keeps it. */
async function markMounted(frame: FrameLocator): Promise<void> {
  await frame
    .locator('#root > *')
    .first()
    .evaluate((el) => el.setAttribute('data-e2e-mounted', '1'));
}

function mountedMarker(frame: FrameLocator) {
  return frame.locator('#root [data-e2e-mounted]');
}

test('flow: shows the change when the file changes on disk @update', async ({ vscode }) => {
  const file = path.join(vscode.workspaceDir, fixturePath(flowCase.id, flowCase.fixture));
  // The original comes from the committed fixture, not the shared workspace: a
  // retry after a timeout must not start from a file an earlier attempt changed.
  const original = readFileSync(FLOW_FIXTURE, 'utf8');
  const changed = original.replace('<label>Route by Priority</label>', `<label>${UPDATED}</label>`);
  expect(changed, 'fixture has the label to change').not.toBe(original);

  writeFileSync(file, original);
  await openVisualization(vscode.window, flowCase);
  const frame = pluginFrame(vscode.window);
  // The count the fixture renders, taken once the original view is up. The edit
  // changes a label, not the graph, so the count must not change.
  await expect(frame.locator(flowCase.success, { hasText: 'Route by Priority' })).toHaveCount(1);
  const nodeCount = await frame.locator(flowCase.success).count();
  expect(nodeCount, 'the original flow renders nodes').toBeGreaterThan(0);
  try {
    // Written outside the editor (git checkout, a script, an agent): VS Code
    // reloads the clean editor, and the visualizer refreshes the open view.
    writeFileSync(file, changed);
    await expect(frame.locator(flowCase.success, { hasText: UPDATED })).toHaveCount(1);
    await expect(frame.locator(flowCase.success, { hasText: 'Route by Priority' })).toHaveCount(0);
    await expect(frame.locator(flowCase.success)).toHaveCount(nodeCount);
    // Restore here and wait for the view to settle, so the refresh it causes
    // lands inside this test's error gate, not the next test's.
    writeFileSync(file, original);
    await expect(frame.locator(flowCase.success, { hasText: 'Route by Priority' })).toHaveCount(1);
  } finally {
    // The workspace is shared by the whole run.
    writeFileSync(file, original);
  }
});

test('flowintent: re-renders in place when its caller updates the payload @update', async ({
  vscode,
}) => {
  const valid = loadPayload('flowintent.valid.json') as { nodes: { label: string }[] };
  await pushPayload(vscode, 'show', 'flowintent', valid);
  const frame = pluginFrame(vscode.window);
  await expect(frame.locator(FLOWINTENT_SUCCESS, { hasText: 'Start here' })).toHaveCount(1);
  await markMounted(frame);

  const updated = structuredClone(valid);
  updated.nodes[0].label = UPDATED;
  await pushPayload(vscode, 'update', 'flowintent', updated);
  await expect(frame.locator(FLOWINTENT_SUCCESS, { hasText: UPDATED })).toHaveCount(1);
  await expect(frame.locator(FLOWINTENT_SUCCESS, { hasText: 'Start here' })).toHaveCount(0);
  await expect(mountedMarker(frame)).toHaveCount(1);
});
