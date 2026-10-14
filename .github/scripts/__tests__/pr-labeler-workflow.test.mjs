/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

// Guards for prLabeler.yml. It runs on pull_request_target with a write
// token, so it must never run code from the PR. Run with `npm run test:scripts`.
// The workflow is parsed as YAML and checked against an allowlist, so quoting,
// flow style and key order cannot slip past. Anything not listed fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

const workflow = parse(
  readFileSync(new URL('../../workflows/prLabeler.yml', import.meta.url), 'utf8')
);
const jobs = Object.values(workflow.jobs ?? {});
const steps = jobs.flatMap((job) => job.steps ?? []);

/** Exactly these actions may run in the write-token job. */
const ALLOWED_USES = [/^actions\/checkout@v\d+$/, /^actions\/setup-node@v\d+$/];
const ALLOWED_CHECKOUT_WITH = ['persist-credentials'];

test('prLabeler: runs on pull_request_target only', () => {
  assert.deepEqual(Object.keys(workflow.on), ['pull_request_target']);
});

test('prLabeler: has exactly one job', () => {
  assert.equal(jobs.length, 1);
});

test('prLabeler: checks out the base branch only', () => {
  const checkouts = steps.filter((s) => String(s.uses ?? '').startsWith('actions/checkout@'));
  assert.equal(checkouts.length, 1);
  // Only persist-credentials: no `ref`, `repository`, `path` etc. that could
  // point the checkout at the PR head or a fork.
  assert.deepEqual(Object.keys(checkouts[0].with ?? {}), ALLOWED_CHECKOUT_WITH);
  assert.equal(checkouts[0].with['persist-credentials'], false);
});

test('prLabeler: nothing reads the PR head', () => {
  // Whole-file check on the parsed tree (comments are gone), covering env, if, run and with.
  const text = JSON.stringify(workflow);
  assert.doesNotMatch(text, /pull_request\.head|head_ref|\.head\.sha|merge_commit_sha/);
});

test('prLabeler: only allowlisted actions and the labeler script run', () => {
  const runs = [];
  for (const step of steps) {
    const known = ['name', 'uses', 'with', 'env', 'run', 'id', 'if'];
    assert.deepEqual(
      Object.keys(step).filter((k) => !known.includes(k)),
      [],
      `unexpected step keys in ${JSON.stringify(step.name ?? step.uses ?? step.run)}`
    );
    if (step.uses !== undefined) {
      assert.ok(
        ALLOWED_USES.some((re) => re.test(String(step.uses))),
        `action not allowed: ${step.uses}`
      );
      assert.equal(step.run, undefined, 'a step cannot have both uses and run');
    } else {
      runs.push(String(step.run).trim());
    }
  }
  assert.deepEqual(runs, ['node .github/scripts/label-pr.mjs']);
});

test('prLabeler: token scope stays minimal', () => {
  assert.deepEqual(workflow.permissions, { contents: 'read', 'pull-requests': 'write' });
  // No job may widen it.
  for (const job of jobs) assert.equal(job.permissions, undefined);
});

test('prLabeler: a timeout bounds the write-token job', () => {
  for (const job of jobs) assert.ok(Number.isInteger(job['timeout-minutes']));
});
