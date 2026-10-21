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
 *
 * `onBegin` creates the work dir and its marker, so nothing is created (or
 * deleted) by runs that do not load this reporter, such as `--list`.
 */
import type { FullResult, Reporter } from '@playwright/test/reporter';
import { cleanWorkDir, KEEP_ENV, keepArtifacts, prepareWorkDir, workDir } from './workdir.js';

export default class CleanupReporter implements Reporter {
  private status: FullResult['status'] = 'passed';

  onBegin(): void {
    prepareWorkDir();
  }

  onEnd(result: FullResult): void {
    this.status = result.status;
  }

  onExit(): Promise<void> {
    if (this.status !== 'passed' && !keepArtifacts()) {
      console.log(
        `[web-e2e] the report and traces in ${workDir()} are removed now. Re-run with ${KEEP_ENV}=1 to keep them.`
      );
    }
    cleanWorkDir();
    return Promise.resolve();
  }

  printsToStdio(): boolean {
    return false;
  }
}
