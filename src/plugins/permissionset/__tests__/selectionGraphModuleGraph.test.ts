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
 *      `dist/plugins/permissionset/ui/`, so any tsc-emitted `ui/` module is
 *      DELETED from the published package. A value import of a `ui/` module
 *      would `ERR_MODULE_NOT_FOUND` at load and break `getAllVisualizers()` for
 *      EVERY plugin. (`npm run build` still exits 0 — the wipe is silent — and
 *      jest imports from `src/`, so no other gate catches this. Hence this
 *      source-level guard.)
 *   2. `react` — it's a devDependency only (bundled into the UI at build), not
 *      a runtime dependency, so the parser graph pulling it in would fail in a
 *      pure-Node host too.
 *
 * Type-only imports (`import type … from '…/ui/…'`) are erased at compile and
 * are fine, so this guard only inspects VALUE imports.
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';

// Jest transforms specs to CommonJS, so `__dirname` is available (mirrors the
// approach in src/__tests__/architecture.test.ts). This test dir is
// `<plugin>/__tests__`, so the plugin root is one level up.
const PLUGIN_ROOT = resolve(__dirname, '..');

/**
 * The static VALUE-import closure of the SelectionGraph projection. If the
 * projection grows a new value dependency, add it here (only pure, non-`ui/`,
 * non-`react` modules are allowed to enter this list).
 */
const PROJECTION_GRAPH = [
  'permissionsetSelectionGraph.ts',
  'PermissionSetParser.ts',
  'selection/objectRows.ts',
  'selection/toPermissionSetView.ts',
  'selection/sections.ts',
  'selection/helpers.ts',
];

/** Match `import … from '<spec>'` and `export … from '<spec>'` that are NOT type-only. */
function valueImportSpecifiers(source: string): string[] {
  const specs: string[] = [];
  // Strip block/line comments so prose mentioning "react" or "ui/" is ignored.
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
  const re = /(?:^|\n)\s*(import|export)\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code)) !== null) {
    const [, , clause, spec] = m;
    // `import type …` / `export type …` are erased at compile — ignore them.
    if (/^type\b/.test(clause.trim())) {
      continue;
    }
    specs.push(spec);
  }
  return specs;
}

describe('permissionset SelectionGraph module graph (packaging guard)', () => {
  it.each(PROJECTION_GRAPH)('%s has no value import from the Vite-wiped ui/ tree', (relPath) => {
    const source = readFileSync(resolve(PLUGIN_ROOT, relPath), 'utf8');
    const offenders = valueImportSpecifiers(source).filter((s) => /(^|\/)ui\//.test(s));
    expect(offenders).toEqual([]);
  });

  it.each(PROJECTION_GRAPH)('%s has no value import of react', (relPath) => {
    const source = readFileSync(resolve(PLUGIN_ROOT, relPath), 'utf8');
    const offenders = valueImportSpecifiers(source).filter(
      (s) => s === 'react' || s === 'react-dom' || s.startsWith('react/')
    );
    expect(offenders).toEqual([]);
  });
});
