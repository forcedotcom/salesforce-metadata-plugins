/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Payload-only plugins have no file to open. Another extension pushes their
 * payload by id (`sf.metadata.viz.showVisualizerData`, then
 * `updateVisualizerData`). Here that extension is `payload-caller`: the spec
 * hands it a request through the workspace and runs its palette command.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expectDevopscenterRendered } from '../../shared/assertions/devopscenter.js';
import { expectFlowintentRendered } from '../../shared/assertions/flowintent.js';
import type { Root } from '../../shared/assertions/root.js';
import { expect, runCommand, type VSCode } from './vscode.js';

/** A payload-only plugin: its committed payload fixture and the shared render assertion. */
interface PayloadCase {
  id: string;
  fixture: string;
  expectRendered: (root: Root) => Promise<void>;
}

/** Plugins with no file pattern, reached only by id. Add one here; render.e2e.ts loops over it. */
export const PAYLOAD_CASES = [
  {
    id: 'flowintent',
    fixture: 'flowintent.valid.json',
    expectRendered: expectFlowintentRendered,
  },
  {
    id: 'devopscenter',
    fixture: 'devopscenter.valid.json',
    expectRendered: expectDevopscenterRendered,
  },
] as const satisfies readonly PayloadCase[];
export type PayloadPluginId = (typeof PAYLOAD_CASES)[number]['id'];

const PAYLOADS = fileURLToPath(new URL('../../shared/payloads', import.meta.url));

/** A committed payload fixture, e.g. `flowintent.valid.json`. */
export function loadPayload(fileName: string): unknown {
  return JSON.parse(readFileSync(path.join(PAYLOADS, fileName), 'utf8'));
}

const COMMANDS = { show: 'E2E: Show Payload', update: 'E2E: Update Payload' } as const;

/**
 * Push `data` to the plugin through the real host, and expect the host to
 * accept it. `show` opens the visualization; `update` updates the last one shown.
 */
export async function pushPayload(
  vscode: VSCode,
  action: keyof typeof COMMANDS,
  pluginId: PayloadPluginId,
  data: unknown
): Promise<void> {
  const dir = path.join(vscode.workspaceDir, '.e2e');
  const result = path.join(dir, 'result.json');
  mkdirSync(dir, { recursive: true });
  rmSync(result, { force: true });
  writeFileSync(path.join(dir, 'request.json'), JSON.stringify({ pluginId, data }));
  await runCommand(vscode.window, COMMANDS[action]);
  // Wait for any reply, then check it once: a rejection (`{ ok: false, code }`)
  // fails here at once, with its code, instead of polling into the test timeout.
  // 60s: the first command may have to activate the visualizer and the core
  // extension, and the test (90s) still has time to report it.
  let reply: unknown;
  await expect
    .poll(
      () => {
        try {
          reply = JSON.parse(readFileSync(result, 'utf8')) as unknown;
        } catch {
          reply = undefined; // not written yet
        }
        return reply;
      },
      { message: `no reply to "${COMMANDS[action]}"`, timeout: 60_000 }
    )
    .not.toBeUndefined();
  expect(reply, `host reply to "${COMMANDS[action]}"`).toEqual({ ok: true });
}
