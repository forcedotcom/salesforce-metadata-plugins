/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  bool,
  connectorTarget,
  formatValue,
  mapNamedList,
  num,
  str,
  unwrapRule,
} from '../parser/xmlPrimitives';

describe('xmlPrimitives.str', () => {
  it('trims strings and returns undefined for empty', () => {
    expect(str('  hi  ')).toBe('hi');
    expect(str('')).toBeUndefined();
    expect(str('   ')).toBeUndefined();
  });

  it('coerces numbers and booleans to strings', () => {
    expect(str(42)).toBe('42');
    expect(str(true)).toBe('true');
    expect(str(false)).toBe('false');
  });

  it('unwraps `#text` payloads recursively', () => {
    expect(str({ '#text': '  boxed  ' })).toBe('boxed');
    expect(str({ '#text': 7 })).toBe('7');
  });

  it('returns undefined for null / undefined / unhandled shapes', () => {
    expect(str(null)).toBeUndefined();
    expect(str(undefined)).toBeUndefined();
    expect(str({ noText: 'x' })).toBeUndefined();
  });

  it('decodes XML entities so encoded text renders as authored', () => {
    // The core-sdk XML parser has processEntities disabled for DoS safety, so
    // these entities reach us intact and must be decoded for display.
    expect(str('variant&apos;s')).toBe("variant's");
    expect(str('A &amp; B')).toBe('A & B');
    expect(str('&lt;tag&gt;')).toBe('<tag>');
    expect(str('&quot;quoted&quot;')).toBe('"quoted"');
    expect(str('&#39;num&#39;')).toBe("'num'");
    expect(str('&#x27;hex&#x27;')).toBe("'hex'");
    // &amp; must decode last so &amp;lt; stays as literal "&lt;", not "<"
    expect(str('&amp;lt;')).toBe('&lt;');
    expect(str({ '#text': 'variant&apos;s' })).toBe("variant's");
  });
});

describe('xmlPrimitives.num', () => {
  it('parses numeric strings', () => {
    expect(num('12.5')).toBe(12.5);
    expect(num(3)).toBe(3);
  });

  it('rejects non-finite / non-numeric values', () => {
    expect(num('nope')).toBeUndefined();
    expect(num('')).toBeUndefined();
    expect(num(undefined)).toBeUndefined();
    expect(num('Infinity')).toBeUndefined();
  });
});

describe('xmlPrimitives.bool', () => {
  it('is true only for case-insensitive "true"', () => {
    expect(bool('true')).toBe(true);
    expect(bool('TRUE')).toBe(true);
    expect(bool('True')).toBe(true);
  });

  it('is false for anything else', () => {
    expect(bool('false')).toBe(false);
    expect(bool('1')).toBe(false);
    expect(bool(undefined)).toBe(false);
    expect(bool(null)).toBe(false);
  });
});

describe('xmlPrimitives.formatValue', () => {
  it('produces `{!ref}` for element references', () => {
    expect(formatValue({ elementReference: 'MyVar' })).toBe('{!MyVar}');
  });

  it('reads each typed literal wrapper', () => {
    expect(formatValue({ stringValue: 'hi' })).toBe('hi');
    expect(formatValue({ numberValue: 5 })).toBe('5');
    expect(formatValue({ booleanValue: true })).toBe('true');
    expect(formatValue({ dateValue: '2026-01-01' })).toBe('2026-01-01');
    expect(formatValue({ dateTimeValue: '2026-01-01T00:00:00Z' })).toBe('2026-01-01T00:00:00Z');
  });

  it('falls back to str() for scalars', () => {
    expect(formatValue('  hi ')).toBe('hi');
    expect(formatValue(42)).toBe('42');
  });

  it('returns undefined for null / empty objects', () => {
    expect(formatValue(null)).toBeUndefined();
    expect(formatValue(undefined)).toBeUndefined();
    expect(formatValue({})).toBeUndefined();
  });
});

describe('xmlPrimitives.unwrapRule', () => {
  it('descends into a `rule` wrapper when present', () => {
    const inner = { label: 'X' };
    expect(unwrapRule({ rule: inner })).toBe(inner);
  });

  it('returns the record directly when no wrapper is present', () => {
    const flat = { label: 'X' };
    expect(unwrapRule(flat)).toBe(flat);
  });

  it('returns an empty object for non-object input', () => {
    expect(unwrapRule(null)).toEqual({});
    expect(unwrapRule('nope')).toEqual({});
  });

  it('does not descend if `rule` is an array', () => {
    // Arrays of rules are common (multiple rules) — descending would drop siblings.
    const rec = { rule: [{ a: 1 }, { b: 2 }] };
    expect(unwrapRule(rec)).toBe(rec);
  });
});

describe('xmlPrimitives.connectorTarget', () => {
  it('reads targetReference from a connector object', () => {
    expect(connectorTarget({ targetReference: 'Node_A' })).toBe('Node_A');
  });

  it('returns undefined for non-object / empty', () => {
    expect(connectorTarget(undefined)).toBeUndefined();
    expect(connectorTarget('x')).toBeUndefined();
    expect(connectorTarget({})).toBeUndefined();
  });
});

describe('xmlPrimitives.mapNamedList', () => {
  it('skips entries without a `name`', () => {
    const src = [{ name: 'A' }, { noName: true }, 'skipped', null];
    const out = mapNamedList(src, (_, name) => name);
    expect(out).toEqual(['A']);
  });

  it('handles a single (non-arrayed) record', () => {
    expect(mapNamedList({ name: 'One' }, (_, n) => n)).toEqual(['One']);
  });
});
