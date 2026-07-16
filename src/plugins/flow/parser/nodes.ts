/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Node materialization pass.
 *
 * Turns each `<screens>`, `<decisions>`, `<recordLookups>`, etc. entry into a
 * `FlowNode` with the right kind/label/detail. The synthetic Start node and
 * per-branch End nodes are minted in `edges.ts` — this file only handles the
 * user-authored element containers listed in `ELEMENT_TYPES`.
 */

import type { FlowNode, FlowStageStep } from '../types/FlowData.js';
import { ELEMENT_TYPES, resolveKind } from './elementTypes.js';
import { deriveDetail, deriveDetails, isAutoLabel } from './details.js';
import { readGroupId } from './groups.js';
import { XmlValue, arr, num, str } from './xmlPrimitives.js';

/**
 * Read a `<stages>` element's nested `<stageSteps>` into typed step rows. The
 * `<stages>` tag is also used for non-canvas stage resources in classic flows;
 * a stage element without `stageSteps` is filtered out by the caller.
 */
function readStageSteps(record: Record<string, unknown>): FlowStageStep[] {
  return arr(record.stageSteps as XmlValue)
    .map((s) => s as Record<string, unknown>)
    .filter((s) => str(s.name))
    .map((s) => ({
      name: str(s.name)!,
      label: str(s.label) ?? str(s.name)!,
      actionName: str(s.actionName),
      actionType: str(s.actionType),
      stepSubtype: str(s.stepSubtype),
    }));
}

export interface NodesPassResult {
  nodes: FlowNode[];
  /** All discovered element ids plus START_ID/END_ID, so edge resolution can identify targets. */
  knownIds: Set<string>;
  /** Whether any element carried `<locationX>`/`<locationY>` (used to pick free-form vs auto-layout). */
  sawCoordinates: boolean;
}

/** First pass: one `FlowNode` per authored element. */
export function collectNodes(
  flow: Record<string, unknown>,
  reservedIds: string[]
): NodesPassResult {
  const nodes: FlowNode[] = [];
  const knownIds = new Set<string>(reservedIds);
  let sawCoordinates = false;

  for (const { tag, kind, typeLabel, metaTypeLabel } of ELEMENT_TYPES) {
    for (const el of arr(flow[tag] as XmlValue)) {
      if (!el || typeof el !== 'object') {
        continue;
      }
      const record = el as Record<string, unknown>;
      const id = str(record.name);
      if (!id) {
        continue;
      }
      // `<stages>` doubles as a canvas container (Flow Orchestrator, with nested
      // `<stageSteps>`) and as a non-canvas stage resource on classic flows. Only
      // the former belongs on the canvas — the resource-only variant is still
      // surfaced in the Toolbox via `flow.stages` parsing. `<orchestratedStages>`
      // is always a canvas container and also carries `<stageSteps>` (Approval /
      // Managed Content orchestrators).
      const stageSteps =
        tag === 'stages' || tag === 'orchestratedStages' ? readStageSteps(record) : undefined;
      if (tag === 'stages' && (!stageSteps || stageSteps.length === 0)) {
        continue;
      }
      knownIds.add(id);
      const locationX = num(record.locationX);
      const locationY = num(record.locationY);
      if (locationX !== undefined && locationY !== undefined) {
        sawCoordinates = true;
      }
      const label = str(record.label) ?? id;
      // Some kinds subclassify off a discriminator field (actionType, etc.).
      // Refine the base kind so the tile picks up its dedicated icon; the
      // typeLabel stays the base so the legend still groups them together —
      // except Prompt Flow's Add Prompt Instructions, which Flow Builder
      // presents as its own element type (subtitle "Add Prompt Instructions"
      // rather than "Assignment").
      const refinedKind = resolveKind(kind, record);
      const refinedTypeLabel =
        refinedKind === 'addPromptInstructions' ? 'Add Prompt Instructions' : typeLabel;
      nodes.push({
        id,
        kind: refinedKind,
        label,
        typeLabel: refinedTypeLabel,
        metaTypeLabel,
        detail: deriveDetail(kind, record),
        description: str(record.description),
        details: deriveDetails(kind, record),
        autoLabel: isAutoLabel(id, str(record.label)),
        locationX,
        locationY,
        groupId: readGroupId(record),
        steps: stageSteps,
      });
    }
  }

  return { nodes, knownIds, sawCoordinates };
}
