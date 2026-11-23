/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { parseFormula } from '../analyzeFormula.js';
import { astTokens as tokens } from '../astTokens.js';

describe('Formula Engine parser parity', () => {
  it('preserves upstream precedence and canonical AST tokens', () => {
    const { ast, references } = parseFormula('a * b ^ -c == d && !e');
    const shape = (node: typeof ast): unknown[] => [
      node.type,
      node.text,
      ...node.children.map(shape),
    ];

    expect(shape(ast)).toEqual([
      tokens.ROOT,
      'root',
      [
        tokens.AND,
        'and',
        [
          tokens.EQUAL,
          '=',
          [
            tokens.EXPONENT,
            '^',
            [tokens.STAR, '*', [tokens.IDENT, 'a'], [tokens.IDENT, 'b']],
            [tokens.UNARY_MINUS, '-', [tokens.IDENT, 'c']],
          ],
          [tokens.IDENT, 'd'],
        ],
        [tokens.NOT, 'not', [tokens.IDENT, 'e']],
      ],
    ]);
    expect(references).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('collects identifiers without treating function names, literals, or map keys as references', () => {
    const { references } = parseFormula(
      'UnregisteredFunction([IgnoredKey = ID:Durable], "$User.Literal", $User.Id, $User.Id)'
    );
    expect(references).toEqual(['$User.Id', 'Durable']);
  });

  it('uses the reference root and keeps dynamic selector names out of references', () => {
    const { ast, references } = parseFormula('Records[$User.Id].Name', {
      allowSubscripts: true,
      parseAsReference: true,
    });
    expect(ast.type).toBe(tokens.DYNAMIC_REF_ROOT);
    expect(references).toEqual(['$User.Id', 'Records']);
  });

  it('scans template delimiters outside of formula strings and comments', () => {
    const { references } = parseFormula('Hi {! /* } */ IF(Flag, "}", Account.Name) }!', {
      parseAsTemplate: true,
    });
    expect(references).toEqual(['Account.Name', 'Flag']);
  });

  it.each(['', 'Amount @ 0', 'AND(Amount,)', '"raw\nnewline"'])('rejects %j', (source) => {
    expect(() => parseFormula(source)).toThrow(SyntaxError);
  });
});
