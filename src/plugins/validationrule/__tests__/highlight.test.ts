/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { highlightFormula } from '../ui/components/highlight.js';

it.each([
  [String.raw`/* escaped \*/ NOT(A) */ OR(B)`, ['comment', 'logical', 'identifier']],
  ['AND(A, "OR(B)', ['logical', 'identifier', 'literal']],
  ['NOT(A) /* OR(B)', ['logical', 'identifier', 'comment']],
  [
    'NOT($Record.Name) || NOT Flag__c',
    ['logical', 'identifier', 'operator', 'operator', 'identifier'],
  ],
  [String.raw`"AND(\"x\")" & 'NOT(A)'`, ['literal', 'operator', 'literal']],
])('preserves and classifies %s', (source, expected) => {
  const tokens = highlightFormula(source);
  expect(tokens.map(({ text }) => text).join('')).toBe(source);
  expect(tokens.flatMap(({ kind }) => kind ?? [])).toEqual(expected);
});

it('keeps the styling boundaries of a long unfinished comment and an escaped terminator', () => {
  const divider = '-'.repeat(20000);
  const escaped = String.raw`/* note \*/`;
  expect(highlightFormula(`/*${divider}`)[0].commentParts).toEqual([`/*${divider}`, '', '']);
  expect(highlightFormula(escaped)[0].commentParts).toEqual(['/* ', String.raw`note \*/`, '']);
  expect(highlightFormula('/* -- note -- */')[0].commentParts).toEqual([
    '/* -- ',
    'note',
    ' -- */',
  ]);
});
