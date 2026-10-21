/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

// Tests for the VS Code lane's work dir rules. Run with `npm run test:scripts`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import { keepArtifacts, prepareWorkDir, workDir } from '../setup/workdir.ts';

const REPO_ROOT = path.resolve(fileURLToPath(new URL('../../../..', import.meta.url)));

test('the default work dir is under the temp dir, and stable within one run', () => {
  delete process.env.E2E_WORK_DIR;
  delete process.env.E2E_RUN_ID;
  const first = workDir();
  assert.equal(path.dirname(first), tmpdir());
  assert.match(path.basename(first), /^mpe2e-[0-9a-f]{8}$/);
  assert.equal(workDir(), first, 'workers inherit the id, so they see the same dir');
});

test('two runs get different default work dirs', () => {
  delete process.env.E2E_WORK_DIR;
  delete process.env.E2E_RUN_ID;
  const a = workDir();
  delete process.env.E2E_RUN_ID;
  assert.notEqual(workDir(), a);
});

test('E2E_WORK_DIR inside the repo is refused', () => {
  process.env.E2E_WORK_DIR = path.join(REPO_ROOT, 'out');
  assert.throws(() => prepareWorkDir(), /inside the repo/);
});

test('E2E_KEEP_ARTIFACTS keeps only for 1 or true', () => {
  for (const [value, expected] of [
    [undefined, false],
    ['', false],
    ['0', false],
    ['false', false],
    ['1', true],
    ['true', true],
  ]) {
    if (value === undefined) {
      delete process.env.E2E_KEEP_ARTIFACTS;
    } else {
      process.env.E2E_KEEP_ARTIFACTS = value;
    }
    assert.equal(keepArtifacts(), expected, `E2E_KEEP_ARTIFACTS=${String(value)}`);
  }
});
