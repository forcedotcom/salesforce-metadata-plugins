/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Regression guard for the packaging bug found in review round 1.
 *
 * The host-side parser statically imports the SelectionGraph projection. That
 * projection's VALUE-import closure must NEVER reach:
 *   1. the `ui/` tree — Vite builds the panel with `emptyOutDir` on
 *      `dist/plugins/keyvaluetable/ui/`, so any tsc-emitted `ui/` module is
 *      DELETED from the published package. A value import of a `ui/` module
 *      would `ERR_MODULE_NOT_FOUND` at load and break `getAllVisualizers()` for
 *      EVERY plugin. (`npm run build` still exits 0 — the wipe is silent — and
 *      jest imports from `src/`, so no other gate catches this. Hence this
 *      source-level guard.)
 *   2. `react` — it's a devDependency only (bundled into the UI at build), not
 *      a runtime dependency, so the parser graph pulling it in would fail in a
 *      pure-Node host too.
 *
 * Rather than hand-list the projection's files (which silently rots the moment
 * someone adds an intermediate module), this walks the ACTUAL value-import
 * closure from the parser: it follows every relative value import, transitively,
 * and asserts none of the reached files import `ui/` or `react`. So a NEW
 * indirect dependency — e.g. the projection starts importing a helper that
 * itself pulls in `react` — is caught with no test edit required.
 *
 * Type-only imports (`import type … from '…'`) are erased at compile and are
 * fine, so this only inspects VALUE imports. Package (non-relative) specifiers
 * are not followed, but ARE still checked for `react`.
 */

import { existsSync, readFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import * as ts from 'typescript';

// Jest transforms specs to CommonJS, so `__dirname` is available (mirrors the
// approach in src/__tests__/architecture.test.ts). This test dir is
// `<plugin>/__tests__`, so the plugin root is one level up.
const PLUGIN_ROOT = resolve(__dirname, '..');

/**
 * Roots of the host-side closure: the parser is the only host entry that
 * statically imports the SelectionGraph projection. Everything reachable from
 * here by relative value imports must stay `ui/`-free and `react`-free.
 */
const ROOTS = ['KeyValueTableParser.ts'];

/** Extract value-import specifiers from a TS source via AST (not regex). */
function valueImportSpecifiers(source: string): string[] {
  const specs: string[] = [];
  const sourceFile = ts.createSourceFile('temp.ts', source, ts.ScriptTarget.Latest, true);

  function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      // Skip type-only imports/exports (import type …, export type …).
      if (node.isTypeOnly) {
        return;
      }
      // Extract the module specifier (the string after `from`).
      if (node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        specs.push(node.moduleSpecifier.text);
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return specs;
}

const isReactSpec = (spec: string): boolean =>
  spec === 'react' ||
  spec === 'react-dom' ||
  spec.startsWith('react/') ||
  spec.startsWith('react-dom/');

const isUiSpec = (spec: string): boolean => /(^|\/)ui\//.test(spec);

/**
 * Resolve a RELATIVE specifier to a source file on disk, mirroring TS/ESM
 * resolution enough for this tree: strip a trailing `.js` (ESM-style import of
 * a `.ts` source) and try `.ts` / `.tsx` / directory index. Returns null for
 * package specifiers (not followed) or anything that doesn't resolve to source.
 */
function resolveRelative(importerAbs: string, spec: string): string | null {
  if (!spec.startsWith('.')) {
    return null;
  }
  const base = resolve(dirname(importerAbs), spec.replace(/\.js$/, ''));
  for (const cand of [
    base + '.ts',
    base + '.tsx',
    join(base, 'index.ts'),
    join(base, 'index.tsx'),
  ]) {
    if (existsSync(cand)) {
      return cand;
    }
  }
  return null;
}

interface Closure {
  /** Every source file reachable from ROOTS by relative value imports. */
  reached: Set<string>;
  /** Offending `{ file, spec }` pairs (file is PLUGIN_ROOT-relative). */
  uiOffenders: { file: string; spec: string }[];
  reactOffenders: { file: string; spec: string }[];
}

function walkValueImportClosure(): Closure {
  const reached = new Set<string>();
  const uiOffenders: { file: string; spec: string }[] = [];
  const reactOffenders: { file: string; spec: string }[] = [];
  const stack = ROOTS.map((r) => resolve(PLUGIN_ROOT, r));

  while (stack.length) {
    const file = stack.pop() as string;
    if (reached.has(file)) {
      continue;
    }
    reached.add(file);
    const rel = file.slice(PLUGIN_ROOT.length + 1);
    for (const spec of valueImportSpecifiers(readFileSync(file, 'utf8'))) {
      if (isReactSpec(spec)) {
        reactOffenders.push({ file: rel, spec });
      }
      if (isUiSpec(spec)) {
        uiOffenders.push({ file: rel, spec });
      }
      const resolved = resolveRelative(file, spec);
      if (resolved) {
        stack.push(resolved);
      }
    }
  }
  return { reached, uiOffenders, reactOffenders };
}

describe('keyvaluetable SelectionGraph module graph (packaging guard)', () => {
  const closure = walkValueImportClosure();

  it('the parser value-import closure reaches NO module in the Vite-wiped ui/ tree', () => {
    expect(closure.uiOffenders).toEqual([]);
  });

  it('the parser value-import closure never value-imports react', () => {
    expect(closure.reactOffenders).toEqual([]);
  });

  it('actually traversed the projection (guards against a silently-empty walk)', () => {
    // Relative to PLUGIN_ROOT. If the walk stopped early these would be missing
    // and the two guards above would pass vacuously.
    const reachedRel = [...closure.reached].map((f) => f.slice(PLUGIN_ROOT.length + 1));
    expect(reachedRel).toContain('keyvaluetableSelectionGraph.ts');
    expect(reachedRel).toContain('panelModel.ts');
  });
});
