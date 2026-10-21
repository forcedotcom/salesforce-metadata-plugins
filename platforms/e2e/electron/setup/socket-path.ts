/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Guard for the length of the Unix socket path VS Code binds at startup.
 *
 * VS Code listens on `<user-data-dir>/<version>-main.sock`. A Unix domain
 * socket path must fit `sockaddr_un.sun_path`: 104 bytes on macOS and 108 on
 * Linux, both including the trailing NUL. Longer fails with `listen EINVAL`,
 * VS Code exits at startup, and Playwright only reports
 * `firstWindow: Target page, context or browser has been closed`. So check the
 * longest path the lane creates BEFORE downloading or launching anything.
 * Windows uses named pipes, so there is no limit there.
 *
 * Dependency-free on purpose (only `node:path`): `__tests__/socket-path.test.mjs`
 * imports this file directly with `node --test`.
 */
import path from 'node:path';

/** Longest usable socket path in bytes (`sun_path` minus the NUL) per platform. */
export const MAX_SOCKET_PATH_BYTES: Readonly<Partial<Record<NodeJS.Platform, number>>> = {
  darwin: 103,
  linux: 107,
};

/** `mkdtempSync` appends 6 random characters to its prefix. */
const MKDTEMP_SUFFIX_LENGTH = 6;
/** Prefix of the per-run dir under the work dir (`install.ts`). */
export const RUN_DIR_PREFIX = 'r-';
/** Prefix of each launch's user-data dir under the run dir (`support/vscode.ts`). */
export const USER_DATA_DIR_PREFIX = 'u-';
/** Generous worst case for `<version>-main.sock` (today: `1.14-main.sock`). */
const WORST_CASE_SOCKET_FILE = '1.999-main.sock';

/**
 * The longest socket path this lane creates for `workDir`:
 * `<workDir>/r-XXXXXX/u-XXXXXX/1.999-main.sock`, in bytes. The `cli-user-data`
 * dir used for `--install-extension` is longer but never gets a socket (the CLI
 * runs as plain node), so it does not count.
 */
export function longestSocketPath(workDir: string): { path: string; bytes: number } {
  const filler = 'x'.repeat(MKDTEMP_SUFFIX_LENGTH);
  const socket = path.posix.join(
    workDir,
    RUN_DIR_PREFIX + filler,
    USER_DATA_DIR_PREFIX + filler,
    WORST_CASE_SOCKET_FILE
  );
  return { path: socket, bytes: Buffer.byteLength(socket) };
}

/** The error message when the socket path would be too long, else `undefined`. */
export function socketPathProblem(
  workDir: string,
  platform: NodeJS.Platform = process.platform
): string | undefined {
  const limit = MAX_SOCKET_PATH_BYTES[platform];
  if (limit === undefined) {
    return undefined; // win32 (named pipes) or a platform we do not know
  }
  const { path: socket, bytes } = longestSocketPath(workDir);
  if (bytes <= limit) {
    return undefined;
  }
  return (
    `[vscode-e2e] the work dir is too long for VS Code's Unix socket. ` +
    `The longest socket path would be ${bytes} bytes, the limit on ${platform} is ${limit}:\n` +
    `  ${socket}\n` +
    `VS Code would fail to start (listen EINVAL). Set a shorter E2E_WORK_DIR, e.g. ` +
    `E2E_WORK_DIR=/tmp/mpe2e (or a shorter TMPDIR).`
  );
}

/** Throws when the socket path would be too long. Call before anything is created. */
export function assertSocketPathFits(workDir: string, platform?: NodeJS.Platform): void {
  const problem = socketPathProblem(workDir, platform);
  if (problem) {
    throw new Error(problem);
  }
}
