/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Bounding-box placement for 264 canvas group containers.
 */

import type { FlowModelView } from '../../../../types/FlowData.js';
import { GROUP_HEADER_H, GROUP_PAD, Placed, PlacedGroup } from './types.js';

/**
 * Compute bounding-box containers for any groups whose members are placed.
 * Adds `GROUP_PAD` around the members plus a full-width `GROUP_HEADER_H` band
 * on top for the header chip (spec parity — the header is attached to the box).
 */
export function placeGroups(model: FlowModelView, byId: Map<string, Placed>): PlacedGroup[] {
  if (!model.groups || model.groups.length === 0) {
    return [];
  }
  const out: PlacedGroup[] = [];
  for (const g of model.groups) {
    const members = g.memberIds.map((id) => byId.get(id)).filter((p): p is Placed => Boolean(p));
    if (members.length === 0) {
      continue;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const m of members) {
      minX = Math.min(minX, m.x);
      minY = Math.min(minY, m.y);
      maxX = Math.max(maxX, m.x + m.w);
      maxY = Math.max(maxY, m.y + m.h);
    }
    out.push({
      id: g.id,
      label: g.label,
      count: members.length,
      x: minX - GROUP_PAD,
      y: minY - GROUP_PAD - GROUP_HEADER_H,
      w: maxX - minX + GROUP_PAD * 2,
      h: maxY - minY + GROUP_PAD * 2 + GROUP_HEADER_H,
    });
  }
  return out;
}
