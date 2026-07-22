/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { collectResources } from '../parser/resources';

describe('collectResources — variables', () => {
  it('categorizes Apex variables', () => {
    const out = collectResources(
      {
        variables: [{ name: 'v', dataType: 'Apex', apexClass: 'com.acme.Foo' }],
      },
      [],
      [],
      [],
      [],
      []
    );
    expect(out).toEqual(
      expect.arrayContaining([
        { name: 'v', category: 'apexVariable', dataType: 'com.acme.Foo', detail: undefined },
      ])
    );
  });

  it('categorizes SObject / record variables', () => {
    const out = collectResources(
      { variables: [{ name: 'r', dataType: 'SObject', objectType: 'Account' }] },
      [],
      [],
      [],
      [],
      []
    );
    expect(out[0]).toMatchObject({ category: 'recordVariable', dataType: 'Account' });
  });

  it('categorizes collection variables and appends "[]" to dataType', () => {
    const out = collectResources(
      { variables: [{ name: 'c', dataType: 'String', isCollection: 'true' }] },
      [],
      [],
      [],
      [],
      []
    );
    expect(out[0]).toMatchObject({ category: 'collectionVariable', dataType: 'String[]' });
  });

  it('categorizes primitives + notes I/O hint', () => {
    const both = collectResources(
      { variables: [{ name: 'io', dataType: 'String', isInput: 'true', isOutput: 'true' }] },
      [],
      [],
      [],
      [],
      []
    );
    expect(both[0]).toMatchObject({ category: 'variable', dataType: 'String', detail: 'In/Out' });
    const input = collectResources(
      { variables: [{ name: 'i', dataType: 'String', isInput: 'true' }] },
      [],
      [],
      [],
      [],
      []
    );
    expect(input[0].detail).toBe('Input');
    const output = collectResources(
      { variables: [{ name: 'o', dataType: 'String', isOutput: 'true' }] },
      [],
      [],
      [],
      [],
      []
    );
    expect(output[0].detail).toBe('Output');
    const neither = collectResources(
      { variables: [{ name: 'n', dataType: 'String' }] },
      [],
      [],
      [],
      [],
      []
    );
    expect(neither[0].detail).toBeUndefined();
  });

  it('skips variables missing a name', () => {
    const out = collectResources({ variables: [{ dataType: 'String' }] }, [], [], [], [], []);
    expect(out).toEqual([]);
  });
});

describe('collectResources — pass-through resource lists', () => {
  it('emits constants / formulas / choices / textTemplates / stages', () => {
    const out = collectResources(
      {},
      [{ name: 'f', dataType: 'String', expression: '1+1' }],
      [{ name: 'c', dataType: 'String', value: 'x' }],
      [
        { name: 'sc', dataType: 'String', kind: 'choice' as const },
        { name: 'dc', dataType: 'String', kind: 'dynamic' as const },
      ],
      [{ name: 't', detail: 'Rich text' }],
      [{ name: 's', detail: 'Stage One' }]
    );
    const byCat = (cat: string) => out.filter((r) => r.category === cat);
    expect(byCat('constant').map((r) => r.name)).toEqual(['c']);
    expect(byCat('formula').map((r) => r.name)).toEqual(['f']);
    // Dynamic choice gets a detail marker; static does not.
    const choices = byCat('choice');
    expect(choices.find((r) => r.name === 'sc')?.detail).toBeUndefined();
    expect(choices.find((r) => r.name === 'dc')?.detail).toBe('Dynamic');
    expect(byCat('textTemplate').map((r) => r.name)).toEqual(['t']);
    expect(byCat('stage').map((r) => r.name)).toEqual(['s']);
  });
});

describe('collectResources — synthesized outputs', () => {
  it('synthesizes actionCall auto-outputs when storeOutputAutomatically=true', () => {
    const out = collectResources(
      {
        actionCalls: [
          { name: 'call', label: 'Call Out', storeOutputAutomatically: 'true' },
          { name: 'callNo', label: 'Call No', storeOutputAutomatically: 'false' },
        ],
      },
      [],
      [],
      [],
      [],
      []
    );
    const names = out.filter((r) => r.category === 'actionOutput').map((r) => r.name);
    expect(names).toEqual(['Outputs from Call Out']);
  });

  it('recordLookups default to auto-storing (unless explicitly false)', () => {
    const out = collectResources(
      {
        recordLookups: [
          { name: 'get', label: 'Get Rec', object: 'Contact' },
          { name: 'off', label: 'Off', object: 'Contact', storeOutputAutomatically: 'false' },
        ],
      },
      [],
      [],
      [],
      [],
      []
    );
    const recs = out.filter((r) => r.category === 'recordOutput');
    expect(recs.map((r) => r.name)).toEqual(['Get Rec']);
    expect(recs[0].dataType).toBe('Contact');
  });

  it('synthesizes recordCreate "{Object} from {Label}"', () => {
    const out = collectResources(
      {
        recordCreates: [{ name: 'c1', label: 'Create Case', object: 'Case' }],
      },
      [],
      [],
      [],
      [],
      []
    );
    const rec = out.find(
      (r) => r.category === 'recordOutput' && r.name === 'Case from Create Case'
    );
    expect(rec).toBeDefined();
  });

  it('skips recordCreate when storeOutputAutomatically=false', () => {
    const out = collectResources(
      {
        recordCreates: [
          { name: 'c1', label: 'X', object: 'Case', storeOutputAutomatically: 'false' },
        ],
      },
      [],
      [],
      [],
      [],
      []
    );
    expect(out.filter((r) => r.category === 'recordOutput')).toEqual([]);
  });

  it('synthesizes one decisionOutcome per rule', () => {
    const out = collectResources(
      {
        decisions: [
          {
            name: 'D',
            label: 'Decide',
            rules: [
              { name: 'r1', label: 'Rule One' },
              { name: 'r2', label: 'Rule Two' },
            ],
          },
        ],
      },
      [],
      [],
      [],
      [],
      []
    );
    const outcomes = out.filter((r) => r.category === 'decisionOutcome');
    expect(outcomes.map((r) => r.name)).toEqual(['Rule One', 'Rule Two']);
    expect(outcomes[0].detail).toBe('from Decide');
  });
});
