/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { readdirSync, readFileSync, statSync } from 'fs';
import * as path from 'path';

/**
 * Metadata is untrusted (an agent can write it), so no source file may use an API that parses a
 * string as HTML or code. Rendering through React children / attributes escapes by default.
 * The one allowed exception is the bootstrap error block, which escapes every value
 * (see `escapeHtml`).
 */
const SINKS =
  /dangerouslySetInnerHTML|\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML|document\.write|createContextualFragment|\beval\s*\(|new Function\s*\(|\bsrcDoc\b/;

const ALLOWED = new Set([path.join('shared', 'bootstrap', 'createPluginApp.tsx')]);

const srcRoot = path.resolve(__dirname, '..');

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === '__tests__' || name === '__mocks__' || name === 'node_modules') {
      continue;
    }
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      sourceFiles(full, out);
    } else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) {
      out.push(full);
    }
  }
  return out;
}

describe('no raw HTML / code sinks', () => {
  it('only the allow-listed bootstrap file may parse strings as HTML or code', () => {
    const offenders = sourceFiles(srcRoot)
      .filter((file) => !ALLOWED.has(path.relative(srcRoot, file)))
      .filter((file) => SINKS.test(readFileSync(file, 'utf8')))
      .map((file) => path.relative(srcRoot, file));
    expect(offenders).toEqual([]);
  });

  it('the allow-listed file escapes what it writes with innerHTML', () => {
    const source = readFileSync(
      path.join(srcRoot, 'shared', 'bootstrap', 'createPluginApp.tsx'),
      'utf8'
    );
    expect(source).toContain('escapeHtml(filePath)');
    expect(source).toContain('escapeHtml(message)');
    expect(source).toContain('escapeHtml(title)');
  });
});
