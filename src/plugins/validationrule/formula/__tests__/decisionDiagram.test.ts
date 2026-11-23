/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { analyzeFormula } from '../analyzeFormula.js';

function trace(source: string, answers: Record<string, boolean>) {
  const { diagram } = analyzeFormula(source);
  if (!diagram) {
    throw new Error('Expected a parsed diagram');
  }
  const visited: string[] = [];
  let id = diagram.entry;
  for (let step = 0; step < diagram.nodes.length; step++) {
    const node = diagram.nodes[id];
    if (node.kind === 'outcome') {
      return { visited, blocksSave: node.blocksSave };
    }
    const check = node.kind === 'match' ? `${node.label} matches ${node.match}` : node.label;
    if (!Object.hasOwn(answers, check)) {
      throw new Error(`Missing answer for ${check}`);
    }
    visited.push(check);
    id = answers[check] ? node.yes : node.no;
  }
  throw new Error('Diagram has a cycle');
}

describe('validation rule decision diagram', () => {
  it('routes nested AND and OR checks and keeps comparisons and call inputs intact', () => {
    const formula = 'AND(Amount > 0, OR(IsPriority__c, ISBLANK(TEXT(LeadSource))))';
    expect(trace(formula, { 'Amount > 0': false })).toEqual({
      visited: ['Amount > 0'],
      blocksSave: false,
    });
    expect(
      trace(formula, {
        'Amount > 0': true,
        IsPriority__c: false,
        'ISBLANK(TEXT(LeadSource))': true,
      })
    ).toEqual({
      visited: ['Amount > 0', 'IsPriority__c', 'ISBLANK(TEXT(LeadSource))'],
      blocksSave: true,
    });
  });

  it('preserves authored expression text for infix, aliases and Unicode literals', () => {
    const formula = 'Name  ==  "😊" || (Amount>=0)';
    expect(trace(formula, { 'Name  ==  "😊"': false, '(Amount>=0)': true })).toEqual({
      visited: ['Name  ==  "😊"', '(Amount>=0)'],
      blocksSave: true,
    });
  });

  it('connects IF branches to CASE selection and the default outcome', () => {
    const formula = 'IF(Enabled__c, CASE(StageName, "Won", TRUE, "Lost", FALSE, Review__c), FALSE)';
    expect(trace(formula, { Enabled__c: false })).toEqual({
      visited: ['Enabled__c'],
      blocksSave: false,
    });
    expect(
      trace(formula, {
        Enabled__c: true,
        'StageName matches "Won"': false,
        'StageName matches "Lost"': false,
        Review__c: true,
      })
    ).toEqual({
      visited: ['Enabled__c', 'StageName matches "Won"', 'StageName matches "Lost"', 'Review__c'],
      blocksSave: true,
    });
  });

  it('reverses known Boolean outcomes and retains nullable negation as a check', () => {
    expect(trace('NOT(FALSE)', {})).toEqual({ visited: [], blocksSave: true });
    expect(trace('NOT(Amount > 0)', { 'NOT(Amount > 0)': true })).toEqual({
      visited: ['NOT(Amount > 0)'],
      blocksSave: true,
    });
  });

  it('leaves the original formula view available for invalid syntax', () => {
    expect(analyzeFormula('AND(Amount,)')).toMatchObject({
      references: [],
      error: expect.any(String),
    });
    expect(analyzeFormula('AND(Amount,)').diagram).toBeUndefined();
  });
});
