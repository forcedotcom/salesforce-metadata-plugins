/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type { ActionDetail } from '../../extract/ast-to-graph.js';
import { humanize } from './chips/RefChip';

export function buildLabelMap(actions: ActionDetail[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const a of actions) m.set(a.name, a.label ?? humanize(a.name));
  return m;
}

/**
 * Map action-name → `target` string for chip-icon decoration. Optional
 * `extras` (e.g. `reasoning.actions:` entries) are seeded first so the
 * subagent's top-level `actions:` win on conflict.
 *
 * `Object.create(null)` keeps the map free of inherited Object.prototype
 * keys so an action named e.g. `__proto__` cannot collide with prototype
 * pollution-style lookups when this map is indexed by user-authored names.
 */
export function buildActionTargets(
  actions: ActionDetail[],
  extras?: ActionDetail[]
): Record<string, string> {
  const m: Record<string, string> = Object.create(null);
  for (const a of extras ?? []) if (a.target) m[a.name] = a.target;
  for (const a of actions) if (a.target) m[a.name] = a.target;
  return m;
}

/**
 * Rehydrate a plain object (JSON-deserialized) into a null-prototype record.
 * Copies only own enumerable string keys, eliminating inherited prototype
 * properties. This protects lookups from poisoned keys like `constructor`,
 * `__proto__`, `toString`, etc. that become callable functions when indexed.
 *
 * Used for `variableTypes` maps that originate from the host side
 * (`Object.create(null)` in the parser) but lose their null prototype
 * after JSON round-trip across the message bus.
 */
export function nullProtoRecord<V>(input: Record<string, V> | null | undefined): Record<string, V> {
  const out: Record<string, V> = Object.create(null);
  if (input) {
    for (const key of Object.keys(input)) {
      out[key] = input[key];
    }
  }
  return out;
}
