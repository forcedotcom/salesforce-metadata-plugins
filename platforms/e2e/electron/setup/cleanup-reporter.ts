/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Removes what the run generated (see `workdir.ts`) once it is over.
 *
 * It is a reporter because Playwright calls `onExit` after every other
 * reporter has finished: the HTML report is written after global teardown, so
 * a teardown cannot delete it. List this reporter last.
 */
import type { FullResult, Reporter } from '@playwright/test/reporter';
import { cleanupAfterRun, prepareWorkDir } from './workdir.js';

export default class CleanupReporter implements Reporter {
  private status: FullResult['status'] = 'passed';

  /** Claim the dir (with its marker) before the HTML reporter or the setup can create it. */
  onBegin(): void {
    prepareWorkDir();
  }

  onEnd(result: FullResult): void {
    this.status = result.status;
  }

  onExit(): Promise<void> {
    cleanupAfterRun(this.status);
    return Promise.resolve();
  }

  printsToStdio(): boolean {
    return false;
  }
}
