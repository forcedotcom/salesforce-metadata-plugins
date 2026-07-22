/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Canvas-group parsing.
 *
 * A "group" is a collapsible cluster of elements on the canvas. Salesforce
 * serializes them two ways: explicit `<groups>` records with member ids, and
 * per-element `groupId` back-pointers. We fold both into one `FlowGroup[]`.
 */

import type { FlowGroup, FlowNode } from '../types/FlowData.js';
import { XmlValue, arr, str } from './xmlPrimitives.js';

/**
 * Read the group an element belongs to. The upstream `ALC_GENERIC_GROUP` tag
 * isn't finalized, so we probe several plausible shapes defensively.
 */
export function readGroupId(record: Record<string, unknown>): string | undefined {
  return (
    str(record.groupName) ??
    str(record.group) ??
    str((record.elementSubtype as Record<string, unknown>)?.group) ??
    undefined
  );
}

/**
 * Collect canvas groups. Reads explicit `<groups>` containers if present, and
 * also synthesizes groups from element `groupId` back-pointers so we render
 * something sensible regardless of which serialization the flow uses.
 */
export function collectGroups(flow: Record<string, unknown>, nodes: FlowNode[]): FlowGroup[] {
  const byId = new Map<string, FlowGroup>();

  for (const g of arr(flow.groups as XmlValue)) {
    const rec = g as Record<string, unknown>;
    const id = str(rec.name);
    if (!id) {
      continue;
    }
    byId.set(id, {
      id,
      label: str(rec.label) ?? id,
      groupType: str(rec.groupType),
      memberIds: arr(rec.members as XmlValue)
        .map((m) => str(m) ?? str((m as Record<string, unknown>)?.element))
        .filter((m): m is string => Boolean(m)),
    });
  }

  // Back-fill membership from element pointers.
  for (const node of nodes) {
    if (!node.groupId) {
      continue;
    }
    const existing = byId.get(node.groupId);
    if (existing) {
      if (!existing.memberIds.includes(node.id)) {
        existing.memberIds.push(node.id);
      }
    } else {
      byId.set(node.groupId, { id: node.groupId, label: node.groupId, memberIds: [node.id] });
    }
  }

  return [...byId.values()];
}
