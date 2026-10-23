/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

// Tests for the VS Code lane's socket path guard. Run with `npm run test:scripts`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertSocketPathFits,
  longestSocketPath,
  socketPathProblem,
} from '../setup/socket-path.ts';

// '/tmp/mpe2e' + '/r-xxxxxx' (9) + '/u-xxxxxx' (9) + '/1.999-main.sock' (16)
const SUFFIX = 9 + 9 + 16;

/** A work dir that makes the longest socket path exactly `bytes` long. */
const workDirFor = (bytes) => '/' + 'a'.repeat(bytes - SUFFIX - 1);

test('computes work dir + run dir + user-data dir + socket file', () => {
  const { path: socket, bytes } = longestSocketPath('/tmp/mpe2e');
  assert.equal(socket, '/tmp/mpe2e/r-xxxxxx/u-xxxxxx/1.999-main.sock');
  assert.equal(bytes, '/tmp/mpe2e'.length + SUFFIX);
});

test('macOS: 103 bytes fits, 104 does not', () => {
  assert.equal(longestSocketPath(workDirFor(103)).bytes, 103);
  assert.equal(socketPathProblem(workDirFor(103), 'darwin'), undefined);
  assert.match(
    socketPathProblem(workDirFor(104), 'darwin'),
    /104 bytes, the limit on darwin is 103/
  );
});

test('Linux: 107 bytes fits, 108 does not', () => {
  assert.equal(socketPathProblem(workDirFor(107), 'linux'), undefined);
  assert.match(socketPathProblem(workDirFor(108), 'linux'), /108 bytes, the limit on linux is 107/);
});

test('Windows (named pipes) has no limit', () => {
  assert.equal(socketPathProblem(workDirFor(400), 'win32'), undefined);
});

test('the message names the fix', () => {
  assert.match(socketPathProblem(workDirFor(200), 'darwin'), /E2E_WORK_DIR=\/tmp\/mpe2e/);
});

test('counts bytes, not characters', () => {
  // 30 two-byte characters: 30 chars but 60 bytes.
  const dir = '/' + 'é'.repeat(30);
  assert.equal(longestSocketPath(dir).bytes, 1 + 60 + SUFFIX);
});

test('assertSocketPathFits throws only when too long', () => {
  assert.doesNotThrow(() => assertSocketPathFits('/tmp/mpe2e', 'darwin'));
  assert.throws(() => assertSocketPathFits(workDirFor(104), 'darwin'), /too long/);
});
