/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

// Tests for the VS Code lane's work dir rules. Run with `npm run test:scripts`.
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import console from 'node:console';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import {
  assertSafeToRemove,
  cleanupAfterRun,
  cleanWorkDir,
  keepArtifacts,
  prepareWorkDir,
  workDir,
} from '../setup/workdir.ts';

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

const MARKER = '.metadata-plugins-e2e-electron';

// Each test gets a fresh base dir; the work dir is `<base>/work`.
const bases = [];
function freshWorkDir() {
  const base = mkdtempSync(path.join(tmpdir(), 'wdtest-'));
  bases.push(base);
  const dir = path.join(base, 'work');
  process.env.E2E_WORK_DIR = dir;
  delete process.env.E2E_KEEP_ARTIFACTS;
  return dir;
}
afterEach(() => {
  delete process.env.E2E_WORK_DIR;
  delete process.env.E2E_KEEP_ARTIFACTS;
  for (const base of bases.splice(0)) {
    rmSync(base, { recursive: true, force: true });
  }
});

test('prepareWorkDir writes the marker in the same step that creates the dir', () => {
  const dir = freshWorkDir();
  assert.equal(prepareWorkDir(), dir);
  assert.ok(existsSync(path.join(dir, MARKER)), 'marker present right after creation');
  assert.deepEqual(readdirSync(path.dirname(dir)), ['work'], 'no staging dir left behind');
  assert.doesNotThrow(() => prepareWorkDir(), 'idempotent');
});

test('prepareWorkDir adopts an empty existing dir but not one with foreign files', () => {
  const dir = freshWorkDir();
  mkdirSync(dir);
  prepareWorkDir();
  assert.ok(existsSync(path.join(dir, MARKER)));

  const other = freshWorkDir();
  mkdirSync(other);
  writeFileSync(path.join(other, 'precious.txt'), 'x');
  assert.throws(() => prepareWorkDir(), /was not created by this lane/);
  assert.ok(existsSync(path.join(other, 'precious.txt')));
  assert.ok(!existsSync(path.join(other, MARKER)), 'foreign dir is not marked');
});

test('early failure: a marked dir is removed by cleanup even after a report re-created it', () => {
  const dir = freshWorkDir();
  prepareWorkDir();
  mkdirSync(path.join(dir, 'vscode-test'));
  // Setup failed and cleaned up once ...
  cleanWorkDir();
  assert.ok(!existsSync(dir));
  // ... then the HTML reporter writes into a fresh, unmarked dir at the end of the run.
  mkdirSync(path.join(dir, 'playwright-report'), { recursive: true });
  assert.ok(!existsSync(path.join(dir, MARKER)));
  assert.doesNotThrow(() => cleanupAfterRun('failed'));
  assert.ok(!existsSync(dir), 'dir removed');
});

test('cleanup with no work dir is a no-op (for example --list)', () => {
  const dir = freshWorkDir();
  assert.ok(!existsSync(dir));
  assert.doesNotThrow(() => cleanWorkDir());
  assert.doesNotThrow(() => cleanupAfterRun('passed'));
  assert.doesNotThrow(() => cleanupAfterRun('failed'));
  assert.ok(!existsSync(dir), 'nothing was created');
});

test('E2E_KEEP_ARTIFACTS keeps a marked dir', () => {
  const dir = freshWorkDir();
  prepareWorkDir();
  process.env.E2E_KEEP_ARTIFACTS = '1';
  cleanupAfterRun('failed');
  assert.ok(existsSync(dir));
});

test('the guard still refuses an unmarked dir this process did not create', () => {
  const dir = freshWorkDir();
  mkdirSync(dir);
  writeFileSync(path.join(dir, 'foreign.txt'), 'x');
  assert.throws(() => cleanWorkDir(), /no e2e marker file/);
  assert.ok(existsSync(path.join(dir, 'foreign.txt')), 'nothing deleted');
});

test('cleanupAfterRun never throws after a failed run, and rethrows the refusal after a passed one', () => {
  const dir = freshWorkDir();
  mkdirSync(dir);
  writeFileSync(path.join(dir, 'foreign.txt'), 'x');
  const errors = [];
  const original = console.error;
  console.error = (...args) => errors.push(args);
  try {
    assert.doesNotThrow(() => cleanupAfterRun('failed'), 'must not hide the real failure');
    assert.doesNotThrow(() => cleanupAfterRun('interrupted'));
    assert.throws(() => cleanupAfterRun('passed'), /no e2e marker file/);
  } finally {
    console.error = original;
  }
  assert.equal(errors.length, 3, 'each refusal is logged');
  assert.ok(existsSync(path.join(dir, 'foreign.txt')));
});

test('assertSafeToRemove refuses the root, home, temp root, repo and their parents', () => {
  for (const unsafe of [
    path.parse(tmpdir()).root,
    homedir(),
    tmpdir(),
    REPO_ROOT,
    path.dirname(REPO_ROOT),
  ]) {
    assert.throws(() => assertSafeToRemove(unsafe, true), /refusing to delete/, unsafe);
  }
});

test('assertSafeToRemove refuses a dir outside the temp dir when E2E_WORK_DIR did not name it', () => {
  const dir = path.join(homedir(), '.mpe2e-guard-test-never-created');
  assert.throws(() => assertSafeToRemove(dir, false), /outside/);
});
