/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Per-plugin web e2e coverage check.
 *
 * Derives what each plugin under `src/plugins/` MUST cover from its source, then
 * compares against the tagged tests Playwright actually collects:
 *
 *  - `@render`    — always (every plugin with a UI).
 *  - `@bootstrap` — always (specs/suites.ts bootstrapSuite).
 *  - `@update`    — always (specs/suites.ts liveUpdateSuite).
 *  - `@guard`     — when `ui/main.tsx` passes `validateData` to `runPluginAppWhenReady`
 *                   (specs/suites.ts guardSuite).
 *  - `@vibe-edit` — when the plugin's (non-UI) source defines `getSelectableNodes`.
 *
 * "Defines" is read from the TypeScript AST and type checker (coverage-lib.mjs):
 * a method, getter, class field or object property, an assignment
 * (`Foo.prototype.x = …`), or a method inherited from a base class anywhere in
 * the repo or core-sdk. Formatting, comments and calls don't change the result.
 * The bootstrap options may be a literal, a variable holding one, or spreads of
 * those. When the call can't be read (none or several, options it can't
 * resolve, a computed key), the plugin fails instead of guessing.
 *
 * Every plugin must have a UI (`ui/index.html`, entry `ui/main.tsx`) and a
 * spec. `CLAUDE.md` calls `ui/` optional, but no plugin lacks one today, so the
 * gate fails on one instead of skipping it. If a UI-less plugin is ever
 * wanted, relax requiredChecks() on purpose. A spec left behind for a plugin
 * that is gone fails too.
 *
 * A plugin has a UI when the build says so (`ui/index.html`, same rule as
 * scripts/build-react-apps.js); its entry must be `ui/main.tsx`. A plugin with
 * no UI fails. A spec with no matching plugin fails.
 *
 * Only runnable tests count: `skip`, `fixme` and `fail` don't, and neither
 * does a test that never calls `expect…(…)`. The shared-suite
 * tags (`@bootstrap`, `@update`, `@guard`, `@vibe-edit`) only count from tests declared
 * in specs/suites.ts, under the plugin's own `<pluginId> …` describe, so a
 * copied spec with the wrong `id`, or a look-alike test elsewhere, doesn't pass. This is a guardrail that catches a missing spec
 * or tag; it does not judge how good the tagged tests are. A runtime
 * `test.skip()` inside a test body is invisible here; ESLint bans it in specs.
 *
 * Tests are collected with `playwright test --list` (no build, no browser, no
 * web server), so this runs in a few seconds. A list error, no tests, an unknown
 * report shape or a spec that lists nothing fails with that reason. Tags are matched per spec file
 * `specs/<pluginId>.e2e.ts`: the shared suites register under the spec that
 * calls them.
 *
 * Usage: `npm run test:e2e:web:coverage [-- --json]`. Exits 1 on any gap. Writes
 * the markdown table to `$GITHUB_STEP_SUMMARY` when set (CI job summary).
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { discoverPlugins, isReactApp } from '../../../scripts/script-utils.js';
import {
  definesMember,
  hostSourceFiles,
  passesValidateData,
  testAsserts,
} from './coverage-lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '../../..');
const PLUGINS_ROOT = path.join(REPO_ROOT, 'src/plugins');
const SPECS_DIR = path.join(HERE, 'specs');
const CONFIG = path.join(HERE, 'playwright.config.ts');

const CHECKS = ['render', 'bootstrap', 'update', 'guard', 'vibe-edit'];
/** Tags the shared suites own; a plugin spec can't satisfy them on its own. */
const SUITE_TAGS = new Set(['bootstrap', 'update', 'vibe-edit', 'guard']);
/** Where those suites live. Only tests declared here count for SUITE_TAGS. */
const SUITES_FILE = path.join(SPECS_DIR, 'suites.ts');
/** Annotations that mean a listed test won't run (or is expected to fail). */
const NOT_RUNNABLE = new Set(['skip', 'fixme', 'fail']);

/** Which checks a plugin must cover, read from its source. Throws when unreadable. */
function requiredChecks(pluginId) {
  const dir = path.join(PLUGINS_ROOT, pluginId);
  const main = path.join(dir, 'ui/main.tsx');
  if (!isReactApp(dir)) {
    throw new Error('no ui/index.html: every plugin must ship a UI and a web e2e spec');
  }
  if (!existsSync(main)) throw new Error('has ui/index.html but no ui/main.tsx entry');
  return {
    render: true,
    bootstrap: true,
    update: true,
    guard: passesValidateData(main),
    'vibe-edit': definesMember(hostSourceFiles(dir), 'getSelectableNodes'),
  };
}

/**
 * Every listed test, per top-level spec file: its tags (without `@`), the file
 * that declares it, the describe titles above it, and whether it will run.
 */
function collectTests() {
  let out;
  try {
    out = execFileSync(
      'npx',
      ['playwright', 'test', '--config', CONFIG, '--list', '--reporter=json'],
      {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'inherit'],
        maxBuffer: 64 * 1024 * 1024,
      }
    );
  } catch (err) {
    // A spec that fails to load exits non-zero, but the JSON still says why.
    if (!err.stdout) throw err;
    out = err.stdout;
  }
  let report;
  try {
    report = JSON.parse(out);
  } catch {
    throw new Error('playwright --list did not print a JSON report');
  }
  // A load error or a new report shape would otherwise show up as missing
  // tags on every plugin, which points at the wrong thing.
  if (report.errors?.length) {
    throw new Error(
      `playwright --list reported errors:\n  ${report.errors.map((e) => e.message).join('\n  ')}`
    );
  }
  if (!Array.isArray(report.suites)) {
    throw new Error('playwright --list: no `suites` list (report shape changed?)');
  }
  const byFile = new Map();
  const walk = (suite, top, titles) => {
    const tests = byFile.get(top) ?? [];
    byFile.set(top, tests);
    for (const spec of suite.specs ?? []) {
      if (
        !Array.isArray(spec.tags) ||
        !Array.isArray(spec.tests) ||
        !spec.tests.length ||
        typeof spec.file !== 'string' ||
        spec.tests.some((t) => typeof t.expectedStatus !== 'string')
      ) {
        throw new Error(
          `playwright --list: unexpected entry for "${spec.title}" (report shape changed?)`
        );
      }
      tests.push({
        tags: spec.tags.map((tag) => tag.replace(/^@/, '')),
        // Paths in the report are relative to the config's testDir (specs/).
        declaredIn: path.resolve(SPECS_DIR, spec.file),
        title: spec.title,
        line: spec.line,
        column: spec.column,
        titles,
        runnable: spec.tests.some(
          (t) =>
            t.expectedStatus === 'passed' &&
            !(t.annotations ?? []).some((a) => NOT_RUNNABLE.has(a.type))
        ),
      });
    }
    for (const child of suite.suites ?? []) {
      walk(child, top, [...titles, child.title]);
    }
  };
  for (const suite of report.suites) {
    walk(suite, suite.file, []);
  }
  if (![...byFile.values()].some((tests) => tests.length)) {
    throw new Error('playwright --list found no tests');
  }
  return byFile;
}

/** Tags a plugin's spec really covers, per the rules in the header. */
function coveredTags(pluginId, tests) {
  const covered = new Set();
  for (const t of tests.filter((t) => t.runnable)) {
    const fromSuite =
      t.declaredIn === SUITES_FILE && t.titles.some((title) => title.startsWith(`${pluginId} `));
    for (const tag of t.tags) {
      if (!SUITE_TAGS.has(tag) || fromSuite) covered.add(tag);
    }
  }
  return covered;
}

// Same discovery as the build (follows symlinked plugin dirs). Every plugin is
// checked; one without a UI fails in requiredChecks().
const pluginIds = discoverPlugins(PLUGINS_ROOT).sort();

let testsByFile;
try {
  testsByFile = collectTests();
} catch (err) {
  // Can't tell what is covered: fail with the reason, not a table of fake gaps.
  console.error(`[coverage] ${err.message}`);
  process.exit(1);
}
const errors = [];

// A test that checks nothing proves nothing: report it, and don't count its tags.
{
  const seen = new Set();
  for (const tests of testsByFile.values()) {
    for (const t of tests.filter((t) => t.runnable)) {
      const at = `${t.declaredIn}:${t.line}:${t.column}`;
      if (seen.has(at)) continue;
      seen.add(at);
      const asserts = testAsserts(t.declaredIn, t.line, t.column);
      if (asserts === true) continue;
      t.runnable = false;
      const where = `${path.relative(REPO_ROOT, t.declaredIn)}:${t.line}`;
      errors.push(
        asserts === false
          ? `${where} "${t.title}": the test makes no expect(...) call`
          : `${where} "${t.title}": no test(...) call found at that position`
      );
    }
  }
}

// A spec whose plugin is gone tests nothing real.
for (const file of readdirSync(SPECS_DIR).filter((f) => f.endsWith('.e2e.ts'))) {
  const id = file.replace(/\.e2e\.ts$/, '');
  if (!pluginIds.includes(id)) errors.push(`${file}: no plugin named "${id}"`);
  else if (!testsByFile.get(file)?.length) errors.push(`${file}: playwright lists no tests in it`);
}

const rows = pluginIds.map((pluginId) => {
  let required;
  try {
    required = requiredChecks(pluginId);
  } catch (err) {
    errors.push(`${pluginId}: ${err.message}`);
    required = Object.fromEntries(CHECKS.map((c) => [c, true]));
  }
  const file = `${pluginId}.e2e.ts`;
  const tags = coveredTags(pluginId, testsByFile.get(file) ?? []);
  const status = Object.fromEntries(
    CHECKS.map((check) => {
      if (!required[check]) {
        return [check, 'n/a'];
      }
      return [check, tags.has(check) ? 'covered' : 'missing'];
    })
  );
  return { pluginId, spec: testsByFile.has(file), ...status };
});

const gaps = rows.flatMap((row) =>
  CHECKS.filter((check) => row[check] === 'missing').map((check) => `${row.pluginId}: @${check}`)
);
// Count only check gaps; `errors` are listed and fail the run separately.
const required = rows.reduce((n, row) => n + CHECKS.filter((c) => row[c] !== 'n/a').length, 0);
const covered = required - gaps.length;

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ covered, required, gaps, errors, plugins: rows }, null, 2));
} else {
  const icon = { covered: '✅', missing: '❌', 'n/a': '—' };
  const table = [
    '## Web e2e coverage',
    '',
    `${covered}/${required} required checks covered.`,
    '',
    `| plugin | spec | ${CHECKS.map((c) => `@${c}`).join(' | ')} |`,
    `| --- | --- | ${CHECKS.map(() => '---').join(' | ')} |`,
    ...rows.map(
      (row) =>
        `| ${row.pluginId} | ${row.spec ? '✅' : '❌'} | ${CHECKS.map((c) => icon[row[c]]).join(' | ')} |`
    ),
    '',
    ...errors.map((e) => `- ❌ ${e}`),
    ...(errors.length ? [''] : []),
  ].join('\n');
  console.log(table);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${table}\n`);
  }
}

if (gaps.length > 0 || errors.length > 0) {
  console.error(`Missing web e2e coverage:\n  ${[...errors, ...gaps].join('\n  ')}`);
  process.exit(1);
}
