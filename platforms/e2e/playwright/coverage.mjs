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
 *  - `@render`    — always (every plugin with a `ui/main.tsx`).
 *  - `@bootstrap` — always (specs/suites.ts bootstrapSuite).
 *  - `@update`    — always (specs/suites.ts liveUpdateSuite).
 *  - `@guard`     — when `ui/main.tsx` defines `validateData`.
 *  - `@vibe-edit` — when a `*Parser.ts` in the plugin defines `getSelectableNodes`.
 *
 * "Defines" is read from the TypeScript AST (method, class field or object
 * property), so formatting, comments and calls don't change the result.
 *
 * Plugins without `ui/main.tsx` are skipped and logged as n/a. This is a
 * guardrail that catches a missing spec or tag; it does not judge how good the
 * tagged tests are.
 *
 * Tests are collected with `playwright test --list` (no build, no browser, no
 * web server), so this runs in a second. Tags are matched per spec file
 * `specs/<pluginId>.e2e.ts`: the shared suites register under the spec that
 * calls them.
 *
 * Usage: `npm run test:e2e:web:coverage [-- --json]`. Exits 1 on any gap. Writes
 * the markdown table to `$GITHUB_STEP_SUMMARY` when set (CI job summary).
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '../../..');
const PLUGINS_ROOT = path.join(REPO_ROOT, 'src/plugins');
const CONFIG = path.join(HERE, 'playwright.config.ts');

const CHECKS = ['render', 'bootstrap', 'update', 'guard', 'vibe-edit'];

/** AST node kinds that define a member: methods, class fields, object props. */
const DEFINITION_KINDS = new Set([
  ts.SyntaxKind.MethodDeclaration,
  ts.SyntaxKind.PropertyDeclaration,
  ts.SyntaxKind.PropertyAssignment,
  ts.SyntaxKind.ShorthandPropertyAssignment,
]);

/**
 * Does `file` define a member called `name`? Parsed with the TypeScript AST,
 * so formatting doesn't matter, and comments, imports and calls
 * (`x.getSelectableNodes()`, `validateData(data)`) don't count.
 */
function definesMember(file, name) {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest);
  const visit = (node) =>
    (DEFINITION_KINDS.has(node.kind) && node.name?.getText(source) === name) ||
    ts.forEachChild(node, visit) === true;
  return visit(source);
}

/** Which checks a plugin must cover, read from its source. */
function requiredChecks(pluginId) {
  const dir = path.join(PLUGINS_ROOT, pluginId);
  const parsers = readdirSync(dir, { recursive: true }).filter(
    (f) => /Parser\.ts$/.test(f) && !f.includes('__tests__')
  );
  const selectable = parsers.some((f) => definesMember(path.join(dir, f), 'getSelectableNodes'));
  return {
    render: true,
    bootstrap: true,
    update: true,
    guard: definesMember(path.join(dir, 'ui/main.tsx'), 'validateData'),
    'vibe-edit': selectable,
  };
}

/** Map of spec file name -> Set of tags (without `@`) across all its tests. */
function collectTags() {
  const out = execFileSync(
    'npx',
    ['playwright', 'test', '--config', CONFIG, '--list', '--reporter=json'],
    {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
      maxBuffer: 64 * 1024 * 1024,
    }
  );
  const report = JSON.parse(out);
  const byFile = new Map();
  const walk = (suite, file) => {
    const tags = byFile.get(file) ?? new Set();
    for (const spec of suite.specs ?? []) {
      for (const tag of spec.tags ?? []) {
        tags.add(tag.replace(/^@/, ''));
      }
    }
    byFile.set(file, tags);
    for (const child of suite.suites ?? []) {
      walk(child, file);
    }
  };
  for (const suite of report.suites ?? []) {
    walk(suite, suite.file);
  }
  return byFile;
}

const allPluginIds = readdirSync(PLUGINS_ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();
const hasUi = (id) => existsSync(path.join(PLUGINS_ROOT, id, 'ui/main.tsx'));
const pluginIds = allPluginIds.filter(hasUi);

// No UI means nothing to load in a browser, so web e2e does not apply. Logged
// to stderr so it shows in the job log without breaking --json output.
for (const id of allPluginIds.filter((id) => !hasUi(id))) {
  console.warn(`[coverage] ${id}: no ui/main.tsx, web e2e n/a`);
}

const tagsByFile = collectTags();

const rows = pluginIds.map((pluginId) => {
  const required = requiredChecks(pluginId);
  const tags = tagsByFile.get(`${pluginId}.e2e.ts`) ?? new Set();
  const status = Object.fromEntries(
    CHECKS.map((check) => {
      if (!required[check]) {
        return [check, 'n/a'];
      }
      return [check, tags.has(check) ? 'covered' : 'missing'];
    })
  );
  return { pluginId, spec: tagsByFile.has(`${pluginId}.e2e.ts`), ...status };
});

const gaps = rows.flatMap((row) =>
  CHECKS.filter((check) => row[check] === 'missing').map((check) => `${row.pluginId}: @${check}`)
);
const required = rows.reduce((n, row) => n + CHECKS.filter((c) => row[c] !== 'n/a').length, 0);
const covered = required - gaps.length;

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ covered, required, gaps, plugins: rows }, null, 2));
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
  ].join('\n');
  console.log(table);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${table}\n`);
  }
}

if (gaps.length > 0) {
  console.error(`Missing web e2e coverage:\n  ${gaps.join('\n  ')}`);
  process.exit(1);
}
