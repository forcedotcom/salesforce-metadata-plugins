/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * XML coercion helpers used across the flow parser.
 *
 * The XML parser we consume returns loose `unknown` shapes: attributes may be
 * strings, numbers, booleans, or objects with a `#text` payload; repeated
 * elements collapse to a single object when there is only one occurrence. These
 * helpers normalize those shapes so downstream parser code can treat every
 * value uniformly.
 */

import { SalesforceXMLParser } from '@salesforce/metadata-core-sdk';

/** A raw value pulled from the parsed XML tree. */
export type XmlValue = unknown;

/** Ensure repeated XML elements are always seen as an array. */
export const arr = SalesforceXMLParser.arrayify;

/**
 * Decode the five predefined XML entities plus numeric character references.
 * `SalesforceXMLParser` runs with `processEntities: false` for DoS safety, so
 * strings arrive with `&apos;`, `&amp;`, etc. still encoded — we decode here so
 * user-facing text renders as authored (e.g. `variant&apos;s` → `variant's`).
 * `&amp;` is decoded last to avoid double-decoding sequences like `&amp;lt;`.
 */
function decodeXmlEntities(input: string): string {
  if (input.indexOf('&') === -1) {
    return input;
  }
  return input
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&#[xX]([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&amp;/g, '&');
}

/** Read an XML value as a trimmed non-empty string, or undefined. */
export function str(value: XmlValue): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? decodeXmlEntities(trimmed) : undefined;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (typeof value === 'object' && '#text' in (value as Record<string, unknown>)) {
    return str((value as Record<string, unknown>)['#text']);
  }
  return undefined;
}

/** Read an XML value as a finite number, or undefined. */
export function num(value: XmlValue): number | undefined {
  const s = str(value);
  if (s === undefined) {
    return undefined;
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

/** Read an XML value as a boolean (case-insensitive "true"). */
export function bool(value: XmlValue): boolean {
  return /^true$/i.test(str(value) ?? '');
}

/**
 * Format a `{!ref}`-style reference or literal value for display. Handles the
 * various `<*Value>` wrappers Flow XML uses for typed literals.
 */
export function formatValue(value: XmlValue): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === 'object') {
    const v = value as Record<string, unknown>;
    const ref = str(v.elementReference);
    if (ref) {
      return `{!${ref}}`;
    }
    for (const key of [
      'stringValue',
      'numberValue',
      'booleanValue',
      'dateValue',
      'dateTimeValue',
    ]) {
      const found = str(v[key]);
      if (found !== undefined) {
        return found;
      }
    }
    return undefined;
  }
  return str(value);
}

/**
 * Normalizes a decision `<rules>` entry. Standard Salesforce metadata puts
 * `connector`/`label`/`name` directly inside each repeated `<rules>` element,
 * but some hand-authored / legacy files nest them under an extra `<rule>`
 * wrapper. Descend through `.rule` when present so both shapes resolve.
 */
export function unwrapRule(rule: XmlValue): Record<string, unknown> {
  if (!rule || typeof rule !== 'object') {
    return {};
  }
  const record = rule as Record<string, unknown>;
  if (record.rule && typeof record.rule === 'object' && !Array.isArray(record.rule)) {
    return record.rule as Record<string, unknown>;
  }
  return record;
}

/** Pulls `<connector><targetReference>` from any element-shaped object. */
export function connectorTarget(connector: XmlValue): string | undefined {
  if (!connector || typeof connector !== 'object') {
    return undefined;
  }
  return str((connector as Record<string, unknown>).targetReference);
}

/**
 * Detect `<isGoTo>true</isGoTo>` on a connector. Flow Builder marks a "Go To"
 * connector this way when the source element jumps to an already-placed
 * downstream element rather than nesting it as a fan-out child.
 */
export function connectorIsGoTo(connector: XmlValue): boolean {
  if (!connector || typeof connector !== 'object') {
    return false;
  }
  return bool((connector as Record<string, unknown>).isGoTo);
}

/**
 * Iterate a repeated XML container and produce a typed list. Skips entries
 * that fail the `name` filter, so callers don't need to repeat the arrify +
 * record-cast + name-filter dance for every resource kind.
 */
export function mapNamedList<T>(
  container: XmlValue,
  build: (record: Record<string, unknown>, name: string) => T
): T[] {
  const out: T[] = [];
  for (const raw of arr(container)) {
    if (!raw || typeof raw !== 'object') {
      continue;
    }
    const record = raw as Record<string, unknown>;
    const name = str(record.name);
    if (!name) {
      continue;
    }
    out.push(build(record, name));
  }
  return out;
}
