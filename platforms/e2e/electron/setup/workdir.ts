/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Where the VS Code lane writes everything it generates, and how it cleans up.
 * Nothing goes inside the repo.
 *
 * Names are short on purpose: VS Code binds a Unix socket `<user-data-dir>/1.14-main.sock`,
 * and macOS refuses a socket path over 103 bytes (`listen EINVAL`; the macOS temp dir is already ~50).
 * `setup/socket-path.ts` checks the longest path before anything is created.
 *
 * One work dir per run: `<os.tmpdir()>/mpe2e-<random>` (or
 * `E2E_WORK_DIR`, which must be outside the repo). The default is unique per
 * run, so two runs of one checkout never delete each other's VS Code. It holds the VS Code download, the per-run temp profile and
 * workspace, Playwright's `test-results/` and the HTML `playwright-report/`.
 * `setup/cleanup-reporter.ts` removes it when the run ends, the same locally
 * and in CI. `E2E_KEEP_ARTIFACTS=1` keeps it. The cost: VS Code is downloaded
 * on every run.
 *
 * Removal is guarded: it only deletes a dir that this lane created (it holds a
 * marker file), that is under `os.tmpdir()` or was named by `E2E_WORK_DIR`, and
 * that is not the filesystem root, the home dir, the repo or any parent of
 * either. The marker is written only into a dir that is missing or empty, or
 * that already has the marker, so a pre-existing dir with other files is never
 * adopted and wiped. A new dir is created with its marker in one step, and the
 * cleanup reporter creates it in `onBegin`, before any reporter can write into
 * it, so an early failure or `--list` never leaves an unmarked dir.
 */
import { randomBytes } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Override the work dir. CI points it at the runner's temp dir, to upload from there. */
export const WORK_DIR_ENV = 'E2E_WORK_DIR';
/** Set to keep the work dir after the run (report, traces, profile, VS Code). */
export const KEEP_ENV = 'E2E_KEEP_ARTIFACTS';

const MARKER = '.metadata-plugins-e2e-electron';
const REPO_ROOT = path.resolve(fileURLToPath(new URL('../../../..', import.meta.url)));
/**
 * The default work dir's random id. Playwright loads the config in the main
 * process and again in each worker, so the first caller picks the id and
 * exports it, and every later process (workers inherit the env) reads it back.
 */
const RUN_ID_ENV = 'E2E_RUN_ID';

/** The work dir, as an absolute path. Does not create it. */
export function workDir(): string {
  const override = process.env[WORK_DIR_ENV];
  if (override) {
    return path.resolve(override);
  }
  let runId = process.env[RUN_ID_ENV];
  if (!runId) {
    runId = randomBytes(4).toString('hex');
    process.env[RUN_ID_ENV] = runId;
  }
  return path.join(tmpdir(), `mpe2e-${runId}`);
}

/** Playwright's `outputDir` (traces and screenshots of failed tests). */
export const outputDir = (): string => path.join(workDir(), 'test-results');

/** The HTML report folder. */
export const reportDir = (): string => path.join(workDir(), 'playwright-report');

/** Where `@vscode/test-electron` downloads VS Code. */
export const vscodeDownloadDir = (): string => path.join(workDir(), 'vscode-test');

export function keepArtifacts(): boolean {
  return ['1', 'true'].includes((process.env[KEEP_ENV] ?? '').toLowerCase());
}

/** Dirs this process created or adopted through `prepareWorkDir` (real paths). */
const claimed = new Set<string>();

const MARKER_TEXT = 'Created by platforms/e2e/electron.\n';

/**
 * Create the work dir and mark it as ours. Idempotent. Throws if the dir
 * already holds files this lane did not put there.
 *
 * A new dir is built aside (marker inside) and renamed into place, so it never
 * exists without its marker, even if the process dies right after creating it.
 * Call it as early as possible: the cleanup reporter calls it in `onBegin`,
 * before any report or download can create the dir unmarked.
 */
export function prepareWorkDir(): string {
  const dir = workDir();
  if (isInside(real(REPO_ROOT), real(dir))) {
    throw new Error(
      `[vscode-e2e] ${dir} is inside the repo. Nothing this lane generates may go there: ` +
        `point ${WORK_DIR_ENV} at a directory outside ${REPO_ROOT}.`
    );
  }
  const marker = path.join(dir, MARKER);
  if (!existsSync(dir)) {
    createMarkedDir(dir);
  }
  if (existsSync(dir) && !existsSync(marker) && readdirSync(dir).length > 0) {
    throw new Error(
      `[vscode-e2e] ${dir} exists, is not empty and was not created by this lane. ` +
        `Point ${WORK_DIR_ENV} at an empty or new directory.`
    );
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(marker, MARKER_TEXT);
  claimed.add(real(dir));
  return dir;
}

/** Make `dir` with its marker inside in one step. Best effort: the caller re-checks. */
function createMarkedDir(dir: string): void {
  const parent = path.dirname(dir);
  mkdirSync(parent, { recursive: true });
  const staging = mkdtempSync(path.join(parent, `.${path.basename(dir)}-`));
  try {
    writeFileSync(path.join(staging, MARKER), MARKER_TEXT);
    renameSync(staging, dir);
  } catch {
    // Lost a race for the name, or rename onto an existing dir is not allowed here.
    rmSync(staging, { recursive: true, force: true });
  }
}

/** `realpath` that also works for a path that does not exist yet. */
function real(p: string): string {
  const abs = path.resolve(p);
  try {
    return realpathSync(abs);
  } catch {
    const parent = path.dirname(abs);
    return parent === abs ? abs : path.join(real(parent), path.basename(abs));
  }
}

/** True when `child` is `parent` or below it. */
function isInside(parent: string, child: string): boolean {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/**
 * Throws unless `dir` is safe to remove recursively. `explicit` is true when
 * `E2E_WORK_DIR` named it (then it may be outside `os.tmpdir()`).
 */
export function assertSafeToRemove(dir: string, explicit: boolean): void {
  const target = real(dir);
  const fail = (why: string): never => {
    throw new Error(`[vscode-e2e] refusing to delete ${target}: ${why}`);
  };
  if (path.parse(target).root === target) {
    fail('it is the filesystem root');
  }
  // Never the home dir, the repo, the temp dir, or any directory that contains one of them.
  for (const [name, protectedDir] of [
    ['home dir', real(homedir())],
    ['repo', real(REPO_ROOT)],
    ['temp dir', real(tmpdir())],
  ] as const) {
    if (isInside(target, protectedDir)) {
      fail(`it is, or contains, the ${name}`);
    }
  }
  if (!explicit && !isInside(real(tmpdir()), target)) {
    fail(`it is outside ${tmpdir()} and ${WORK_DIR_ENV} is not set`);
  }
  if (!existsSync(path.join(target, MARKER))) {
    fail('it has no e2e marker file, so this lane did not create it');
  }
}

/** Remove the work dir unless artifacts are kept. Safe to call twice. */
export function cleanWorkDir(): void {
  const dir = workDir();
  if (!existsSync(dir)) {
    return;
  }
  if (keepArtifacts()) {
    console.log(`[vscode-e2e] kept artifacts in: ${dir}`);
    return;
  }
  // A dir this process claimed is ours even if something removed it and a
  // reporter re-created it (the HTML report writes `playwright-report/` into
  // it after a setup failure already cleaned up): put the marker back.
  const marker = path.join(dir, MARKER);
  if (claimed.has(real(dir)) && !existsSync(marker)) {
    writeFileSync(marker, MARKER_TEXT);
  }
  assertSafeToRemove(dir, Boolean(process.env[WORK_DIR_ENV]));
  rmSync(dir, { recursive: true, force: true });
}

/**
 * What the cleanup reporter does when the run ends. Never throws on a failed
 * or interrupted run: a cleanup error must not hide the real failure. After a
 * passed run a refused or failed delete is rethrown, since nothing is hidden.
 * No work dir (for example `--list`) is a no-op.
 */
export function cleanupAfterRun(status: string): void {
  const dir = workDir();
  if (!existsSync(dir)) {
    return;
  }
  if (status !== 'passed' && !keepArtifacts()) {
    console.log(
      `[vscode-e2e] the report and traces in ${dir} are removed now. Re-run with ${KEEP_ENV}=1 to keep them.`
    );
  }
  try {
    cleanWorkDir();
  } catch (error) {
    console.error(`[vscode-e2e] cleanup failed, ${dir} was left behind:`, error);
    if (status === 'passed') {
      throw error;
    }
  }
}
