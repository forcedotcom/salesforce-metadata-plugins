/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { STATE_ENV } from './state.js';
import { prepareVSCode } from './install.js';
import { assertSocketPathFits } from './socket-path.js';
import { prepareWorkDir, workDir } from './workdir.js';

/**
 * Runs once, before any worker. The temp dirs are removed by
 * `cleanup-reporter.ts`, not by a teardown: the HTML report is written after
 * global teardown, so a teardown would run too early to remove it.
 */
export default async function globalSetup(): Promise<void> {
  // Before anything is created or downloaded: a work dir that is too long breaks the VS Code launch.
  assertSocketPathFits(workDir());
  // Next, so the dir is marked as ours even if the setup below fails (the cleanup reporter also does it in onBegin).
  prepareWorkDir();
  process.env[STATE_ENV] = JSON.stringify(await prepareVSCode());
}
