/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { ActionDetail } from '../../../extract/ast-to-graph.js';
import { buildLabelMap, buildActionTargets, nullProtoRecord } from '../labelMaps';

const action = (over: Partial<ActionDetail>): ActionDetail =>
  ({
    name: 'do_thing',
    inputs: [],
    outputs: [],
    ...over,
  }) as ActionDetail;

describe('buildLabelMap', () => {
  it('uses declared label when present', () => {
    const m = buildLabelMap([action({ name: 'send_email', label: 'Send Email' })]);
    expect(m.get('send_email')).toBe('Send Email');
  });

  it('falls back to humanized name when label is missing', () => {
    const m = buildLabelMap([action({ name: 'send_email' })]);
    // humanize replaces underscores with spaces.
    expect(m.get('send_email')).toBe('send email');
  });

  it('returns an empty map for no actions', () => {
    expect(buildLabelMap([]).size).toBe(0);
  });
});

describe('buildActionTargets', () => {
  it('maps name → target for every action with a target', () => {
    const targets = buildActionTargets([
      action({ name: 'a', target: 'apex://A' }),
      action({ name: 'b', target: 'flow://B' }),
    ]);
    expect(targets.a).toBe('apex://A');
    expect(targets.b).toBe('flow://B');
  });

  it('skips actions without a target', () => {
    const targets = buildActionTargets([action({ name: 'a' })]);
    expect(Object.keys(targets)).toEqual([]);
  });

  it('lets top-level actions win on conflict with extras', () => {
    const targets = buildActionTargets(
      [action({ name: 'a', target: 'apex://Top' })],
      [action({ name: 'a', target: 'flow://Extra' })]
    );
    expect(targets.a).toBe('apex://Top');
  });

  it('seeds extras when there is no top-level conflict', () => {
    const targets = buildActionTargets(
      [action({ name: 'a', target: 'apex://A' })],
      [action({ name: 'b', target: 'flow://B' })]
    );
    expect(targets.a).toBe('apex://A');
    expect(targets.b).toBe('flow://B');
  });

  it('uses a null-prototype object so inherited keys cannot leak', () => {
    const targets = buildActionTargets([]);
    expect(Object.getPrototypeOf(targets)).toBeNull();
    // `toString` is normally inherited from Object.prototype — confirm it is
    // not visible on this map so a user-authored action named "toString" is
    // not shadowed by a function.
    expect((targets as Record<string, unknown>).toString).toBeUndefined();
  });
});

describe('nullProtoRecord', () => {
  it('returns an empty null-proto record for null / undefined input', () => {
    const a = nullProtoRecord<number>(null);
    const b = nullProtoRecord<number>(undefined);
    expect(Object.getPrototypeOf(a)).toBeNull();
    expect(Object.getPrototypeOf(b)).toBeNull();
    expect(Object.keys(a)).toEqual([]);
    expect(Object.keys(b)).toEqual([]);
  });

  it('copies own enumerable keys onto a null-proto record', () => {
    const out = nullProtoRecord<string>({ a: 'x', b: 'y' });
    expect(out.a).toBe('x');
    expect(out.b).toBe('y');
    expect(Object.getPrototypeOf(out)).toBeNull();
  });

  it('drops inherited keys (eg. JSON-revived objects with poisoned __proto__ are safe)', () => {
    // Object.create with a polluted source — copies should NOT carry constructor.
    const src = JSON.parse('{"safe": 1}') as Record<string, number>;
    const out = nullProtoRecord(src);
    expect(out.safe).toBe(1);
    // constructor is inherited from Object.prototype on `src`, but should NOT
    // leak into the null-proto copy.
    expect((out as Record<string, unknown>).constructor).toBeUndefined();
  });
});
