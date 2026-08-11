/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { IPlatformContext, ILogger } from '@salesforce/metadata-core-sdk';
import type { IntentFlow } from '../types';

/** A no-op logger that satisfies ILogger and returns itself from createChild. */
export function makeSilentLogger(): ILogger {
  const logger: ILogger = {
    debug: () => undefined,
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
    success: () => undefined,
    log: () => undefined,
    setLevel: () => undefined,
    getLevel: () => 'info' as unknown as ReturnType<ILogger['getLevel']>,
    createChild: () => logger,
  };
  return logger;
}

/**
 * Build a minimal IPlatformContext whose fileSystem.readFile returns the given
 * map of path -> content. Unlisted paths resolve to a failed Result.
 */
export function makeContext(files: Record<string, string>): IPlatformContext {
  return {
    logger: makeSilentLogger(),
    fileSystem: {
      readFile: async (path: string) => {
        if (Object.prototype.hasOwnProperty.call(files, path)) {
          return { success: true, data: files[path] };
        }
        return { success: false, error: new Error(`ENOENT: ${path}`) };
      },
      writeFile: async () => ({ success: true }),
      exists: async (path: string) => Object.prototype.hasOwnProperty.call(files, path),
      getMetadata: async (path: string) => ({
        success: true,
        data: {
          path,
          fileName: path.split('/').pop() || path,
          extension: '.json',
        },
      }),
      findFiles: async () => ({ success: true, data: [] }),
      getWorkspaceRoot: () => undefined,
      normalizePath: (path: string) => path,
    },
  };
}

/** A valid IntentFlow with a decision, branch labels, and a group. */
export function makeIntentFlow(overrides: Partial<IntentFlow> = {}): IntentFlow {
  return {
    flowLabel: 'Sample Flow',
    flowDescription: 'A sample flow for tests.',
    nodes: [
      { id: 'start', label: 'Start here', type: 'start', intent: 'Kick off.' },
      { id: 'decide', label: 'Is it ready?', type: 'decision' },
      { id: 'act', label: 'Do the thing', type: 'process', intent: 'Perform work.' },
      { id: 'done', label: 'Done', type: 'end' },
    ],
    edges: [
      { from: 'start', to: 'decide', kind: 'sequence' },
      { from: 'decide', to: 'act', label: 'Yes', kind: 'branch' },
      { from: 'decide', to: 'done', label: 'No', kind: 'branch' },
      { from: 'act', to: 'done', kind: 'sequence' },
    ],
    groups: [
      {
        id: 'work_group',
        description: 'Work steps',
        memberNodeIds: ['act'],
      },
    ],
    ...overrides,
  };
}
