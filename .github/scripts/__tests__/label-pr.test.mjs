/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

// Unit tests for label-pr.mjs. Run with `npm run test:scripts` (node:test, no jest).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labels } from '../../labels.mjs';
import {
  classify,
  codeSpan,
  findSticky,
  logSafe,
  matchesPath,
  fetchWithRetry,
  planLabels,
  retryDelay,
  renderComment,
  renderSummary,
} from '../label-pr.mjs';

const matches = (glob, file) => matchesPath(file, glob);

test('codeSpan: a file name cannot break out of the code span', () => {
  assert.equal(codeSpan('src/index.ts'), '`src/index.ts`');
  const evil = 'specs/x`@org/team [click](http://evil)\nnext';
  const span = codeSpan(evil);
  assert.equal(span, '`specs/x?@org/team [click](http://evil)?next`');
  assert.equal(span.match(/`/g).length, 2);
});

test('findSticky: only the bot comment with the marker counts', () => {
  const marker = '<!-- e2e-contract-labeler -->';
  const spoof = { id: 1, user: { login: 'someone' }, body: marker };
  const plain = { id: 2, user: { login: 'github-actions[bot]' }, body: 'hi' };
  const ours = { id: 3, user: { login: 'github-actions[bot]' }, body: `${marker}\nx` };
  assert.equal(findSticky([spoof, plain]), undefined);
  assert.equal(findSticky([spoof, plain, ours]), ours);
});

test('* stays inside one folder', () => {
  assert.ok(matches('src/plugins/*/*Visualizer.ts', 'src/plugins/flow/FlowVisualizer.ts'));
  assert.ok(!matches('src/plugins/*/*Visualizer.ts', 'src/plugins/flow/sub/FlowVisualizer.ts'));
});

test('** crosses any depth', () => {
  const glob = 'platforms/e2e/playwright/fixtures/**';
  assert.ok(matches(glob, 'platforms/e2e/playwright/fixtures/a.json'));
  assert.ok(matches(glob, 'platforms/e2e/playwright/fixtures/metadata/schema/objects/A/A.xml'));
  assert.ok(!matches(glob, 'platforms/e2e/playwright/fixtures'));
});

test('a/**/b matches zero folders in between', () => {
  assert.ok(matches('a/**/b.ts', 'a/b.ts'));
  assert.ok(matches('a/**/b.ts', 'a/x/y/b.ts'));
  assert.ok(!matches('a/**/b.ts', 'a/xb.ts'));
});

test('regex specials in a glob are literal', () => {
  assert.ok(matches('src/index.ts', 'src/index.ts'));
  assert.ok(!matches('src/index.ts', 'src/indexXts'));
  assert.ok(!matches('src/index.ts', 'src/index.ts.bak'));
});

// One file that should hit and one near-miss that should not, for every configured pattern.
// A new pattern in labels.mjs without a row here fails the "covers every pattern" test.
const CASES = {
  'src/plugins/*/*Visualizer.ts': [
    'src/plugins/flow/FlowVisualizer.ts',
    'src/plugins/flow/parser/FlowVisualizer.ts',
  ],
  'src/index.ts': ['src/index.ts', 'src/plugins/flow/index.ts'],
  'src/plugins/*/types/**': [
    'src/plugins/flow/types/nested/FlowModel.ts',
    'src/plugins/types/x.ts',
  ],
  'src/shared/uem/types/**': ['src/shared/uem/types/Block.ts', 'src/shared/uem/transformer/x.ts'],
  'src/plugins/*/*SelectionGraph.ts': [
    'src/plugins/flow/FlowSelectionGraph.ts',
    'src/plugins/flow/ui/FlowSelectionGraph.ts',
  ],
  'src/plugins/*/ui/main.tsx': ['src/plugins/agent/ui/main.tsx', 'src/plugins/agent/ui/App.tsx'],
  'src/shared/bootstrap/createPluginApp.tsx': [
    'src/shared/bootstrap/createPluginApp.tsx',
    'src/shared/bootstrap/createPluginApp.test.tsx',
  ],
  'platforms/e2e/shared/host-contract.ts': [
    'platforms/e2e/shared/host-contract.ts',
    'platforms/e2e/shared/other.ts',
  ],
  'platforms/e2e/vscode/mock-host/host.ts': [
    'platforms/e2e/vscode/mock-host/host.ts',
    'platforms/e2e/vscode/mock-host/suite.ts',
  ],
  'platforms/e2e/web/mock-host/host.ts': [
    'platforms/e2e/web/mock-host/host.ts',
    'platforms/e2e/web/mock-host/suite.ts',
  ],
  'platforms/e2e/playwright/specs/**': [
    'platforms/e2e/playwright/specs/flow.e2e.ts',
    'platforms/e2e/playwright/README.md',
  ],
  'platforms/e2e/playwright/fixtures/**': [
    'platforms/e2e/playwright/fixtures/payloads/agent.invalid.json',
    'platforms/e2e/playwright/fixtures.ts',
  ],
  'platforms/e2e/playwright/setup/**': [
    'platforms/e2e/playwright/setup/build-payload.ts',
    'platforms/e2e/playwright/setupx/a.ts',
  ],
  'platforms/e2e/vscode/mock-host/suite.ts': [
    'platforms/e2e/vscode/mock-host/suite.ts',
    'platforms/e2e/vscode/mock-host/host.ts',
  ],
  'platforms/e2e/web/mock-host/suite.ts': [
    'platforms/e2e/web/mock-host/suite.ts',
    'platforms/e2e/web/mock-host/host.ts',
  ],
  'platforms/e2e/playwright/coverage.mjs': [
    'platforms/e2e/playwright/coverage.mjs',
    'platforms/e2e/playwright/coverage.js',
  ],
  'platforms/e2e/playwright/playwright.config.ts': [
    'platforms/e2e/playwright/playwright.config.ts',
    'playwright.config.ts',
  ],
  'platforms/e2e/playwright/serve.mjs': [
    'platforms/e2e/playwright/serve.mjs',
    'platforms/e2e/serve.mjs',
  ],
};

test('covers every pattern in labels.mjs', () => {
  const configured = labels.flatMap((l) => l.paths ?? []);
  assert.deepEqual([...configured].sort(), Object.keys(CASES).sort());
});

for (const [glob, [hit, miss]] of Object.entries(CASES)) {
  test(`pattern ${glob}`, () => {
    assert.ok(matches(glob, hit), `${glob} should match ${hit}`);
    assert.ok(!matches(glob, miss), `${glob} should not match ${miss}`);
  });
}

const byName = (result) => Object.fromEntries(result.map((m) => [m.label.name, m.files]));

test('classify: no match, one label, both labels', () => {
  assert.deepEqual(byName(classify(['README.md'])), {
    'contract:changed': [],
    'e2e:tests-changed': [],
  });
  assert.deepEqual(byName(classify(['src/index.ts', 'README.md'])), {
    'contract:changed': ['src/index.ts'],
    'e2e:tests-changed': [],
  });
  assert.deepEqual(byName(classify(['src/index.ts', 'platforms/e2e/playwright/serve.mjs'])), {
    'contract:changed': ['src/index.ts'],
    'e2e:tests-changed': ['platforms/e2e/playwright/serve.mjs'],
  });
});

test('classify skips labels without paths', () => {
  const defs = [{ name: 'manual', description: 'm' }, ...labels];
  assert.ok(!classify(['src/index.ts'], defs).some((m) => m.label.name === 'manual'));
});

const RUN_URL = 'https://github.com/o/r/actions/runs/1';
const files = (n) => Array.from({ length: n }, (_, i) => `src/plugins/p${i}/types/t.ts`);

test('render: nothing matched gives null', () => {
  const none = classify(['README.md']);
  assert.equal(renderComment(none, RUN_URL), null);
  assert.equal(renderSummary(none), null);
});

test('renderComment lists 15 files per label, then links the rest', () => {
  const body = renderComment(classify(files(18)), RUN_URL);
  assert.ok(body.startsWith('<!-- e2e-contract-labeler -->'));
  assert.equal(body.match(/^- `/gm).length, 15);
  assert.ok(body.includes(`- …and 3 more — [full list](${RUN_URL})`));
  assert.ok(!body.includes('e2e:tests-changed'), 'unmatched label is left out');
});

test('renderComment at exactly 15 files has no overflow line', () => {
  const body = renderComment(classify(files(15)), RUN_URL);
  assert.equal(body.match(/^- `/gm).length, 15);
  assert.ok(!body.includes('more —'));
});

test('renderSummary lists every file and no marker', () => {
  const body = renderSummary(classify(files(18)));
  assert.equal(body.match(/^- `/gm).length, 18);
  assert.ok(!body.includes('<!--'));
  assert.ok(!body.includes('more —'));
});

const contract = labels.find((l) => l.name === 'contract:changed');
const e2e = labels.find((l) => l.name === 'e2e:tests-changed');
const hitContract = classify(['src/index.ts']);

test('planLabels: creates a missing label, adds it, removes the unmatched one', () => {
  const plan = planLabels(hitContract, [], [{ name: e2e.name }, { name: 'bug' }]);
  assert.deepEqual(plan.create, [contract]);
  assert.deepEqual(plan.update, []);
  assert.deepEqual(plan.add, ['contract:changed']);
  assert.deepEqual(plan.remove, ['e2e:tests-changed']); // 'bug' is not ours, left alone
});

test('planLabels: nothing to do when repo and PR already match', () => {
  const repoLabels = labels.map((l) => ({ ...l, color: l.color.toUpperCase() }));
  const plan = planLabels(hitContract, repoLabels, [{ name: contract.name }]);
  assert.deepEqual(plan, { create: [], update: [], add: [], remove: [] });
});

test('planLabels: updates a label whose color or description drifted', () => {
  const repoLabels = [{ name: contract.name, color: '000000', description: contract.description }];
  assert.deepEqual(planLabels(hitContract, repoLabels, []).update, [contract]);
});

const headers = (h = {}) => new Headers(h);

test('retryDelay: transient statuses back off, others are not retried', () => {
  assert.equal(retryDelay(502, headers(), 0), 1000);
  assert.equal(retryDelay(500, headers(), 2), 4000);
  assert.equal(retryDelay(429, headers({ 'retry-after': '3' }), 0), 3000);
  for (const status of [400, 401, 403, 404, 422]) {
    assert.equal(retryDelay(status, headers(), 0), null, `${status} is not transient`);
  }
});

test('retryDelay: a rate-limit 403 waits for the reset, unless that is too long', () => {
  const now = 1_000_000_000_000;
  const limited = (resetIn) =>
    headers({ 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(now / 1000 + resetIn) });
  assert.equal(retryDelay(403, limited(5), 0, { now }), 5000);
  assert.equal(retryDelay(403, limited(3600), 0, { now }), null);
  assert.equal(retryDelay(403, headers({ 'retry-after': '2' }), 0), 2000);
});

const res = (status, h) => new Response(status === 204 ? null : '{}', { status, headers: h });
const noSleep = { sleep: async () => {} };

test('fetchWithRetry: retries a 503 and a network error, then succeeds', async () => {
  const replies = [res(503), new TypeError('fetch failed'), res(200)];
  let calls = 0;
  const fetchFn = async () => {
    const next = replies[calls++];
    if (next instanceof Error) throw next;
    return next;
  };
  assert.equal((await fetchWithRetry(fetchFn, 'u', {}, noSleep)).status, 200);
  assert.equal(calls, 3);
});

test('fetchWithRetry: a 422 is returned at once, no retry', async () => {
  let calls = 0;
  const out = await fetchWithRetry(async () => (calls++, res(422)), 'u', {}, noSleep);
  assert.equal(out.status, 422);
  assert.equal(calls, 1);
});

test('fetchWithRetry: gives up after 4 attempts and returns the last response', async () => {
  let calls = 0;
  const out = await fetchWithRetry(async () => (calls++, res(500)), 'u', {}, noSleep);
  assert.equal(out.status, 500);
  assert.equal(calls, 4);
});

test('fetchWithRetry: a network error on the last attempt is thrown', async () => {
  const fetchFn = async () => {
    throw new TypeError('fetch failed');
  };
  await assert.rejects(fetchWithRetry(fetchFn, 'u', {}, noSleep), /fetch failed/);
});

test('retryDelay: a POST is retried on rate limits only, not on 5xx', () => {
  const unsafe = { unsafe: true };
  assert.equal(retryDelay(502, headers(), 0, unsafe), null);
  assert.equal(retryDelay(429, headers(), 0, unsafe), 1000);
  assert.equal(retryDelay(403, headers({ 'retry-after': '2' }), 0, unsafe), 2000);
});

test('fetchWithRetry: a POST that hits a 502 or a network error is not repeated', async () => {
  let calls = 0;
  const out = await fetchWithRetry(
    async () => (calls++, res(502)),
    'u',
    { method: 'POST' },
    noSleep
  );
  assert.equal(out.status, 502);
  assert.equal(calls, 1);
  calls = 0;
  const drop = async () => {
    calls++;
    throw new TypeError('socket hang up');
  };
  await assert.rejects(fetchWithRetry(drop, 'u', { method: 'POST' }, noSleep), /hang up/);
  assert.equal(calls, 1);
});

test('logSafe: a file name cannot start a workflow command line', () => {
  const evil = 'a.ts\n::stop-commands::x\r\n::error::pwned';
  const line = `  ${logSafe(evil)}`;
  assert.ok(!/[\r\n]/.test(line), 'no raw line breaks');
  assert.ok(!line.trimStart().startsWith('::'));
  assert.equal(JSON.parse(logSafe(evil)), evil, 'still readable / reversible');
});
