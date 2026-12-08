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
const SINKS = new RegExp(
  [
    'dangerouslySetInnerHTML',
    'insertAdjacentHTML',
    'document\\.write',
    'createContextualFragment',
    // innerHTML / outerHTML written with any assignment operator (=, +=, ||=, ??=)
    '\\.(?:inner|outer)HTML\\s*(?:[-+*|&?]{1,2})?=',
    // ... or through bracket access
    '\\[\\s*[\'"`](?:inner|outer)HTML[\'"`]\\s*\\]',
    // eval in any form, including indirect `(0, eval)(x)`
    '\\beval\\b',
    // `new Function(x)` and `Function(x)`
    '\\bFunction\\s*\\(',
    // string form of the timers is code
    '\\bset(?:Timeout|Interval)\\s*\\(\\s*[\'"`]',
    // setAttribute('srcdoc' | 'onclick' | ...)
    'setAttribute\\s*\\(\\s*[\'"`](?:srcdoc|on)',
  ].join('|') + '|[sS]rc[dD]oc'
);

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

  it('the sink pattern catches the spellings a naive regex misses', () => {
    const bypasses = [
      'el.innerHTML = x',
      'el.innerHTML += x',
      'el.outerHTML += x',
      'el["innerHTML"] = x',
      'f.setAttribute("srcdoc", x)',
      'f.setAttribute("onload", x)',
      '<iframe srcDoc={x} />',
      'Function(x)()',
      'new Function(x)',
      '(0, eval)(x)',
      'setTimeout("alert(1)", 0)',
      'el.insertAdjacentHTML("beforeend", x)',
    ];
    for (const snippet of bypasses) {
      expect(SINKS.test(snippet)).toBe(true);
    }
  });

  it('the sink pattern leaves ordinary code alone', () => {
    const safe = [
      'el.textContent = x',
      'setTimeout(() => run(), 0)',
      'const fn = function () {}',
      'getFunction(x)',
      'el.setAttribute("class", x)',
    ];
    for (const snippet of safe) {
      expect(SINKS.test(snippet)).toBe(false);
    }
  });
});
