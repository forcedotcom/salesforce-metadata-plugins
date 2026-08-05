/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow SelectionGraph (C1) — the plugin's ENTIRE vibe-edit contribution.
 *
 * One forward projection of the parsed `FlowModel` into the normalized
 * `SelectableNode` contract. Because a Flow element's `id` is already its
 * globally-unique API name (`<name>` in the `.flow-meta.xml`), we reuse it
 * VERBATIM as the SelectableNode id — no `structuralId` needed for elements.
 * The id the parser emits here and the id the canvas cards render as
 * `data-mv-id` are therefore identical BY CONSTRUCTION, so the generic core-sdk
 * engine resolves a selected element by a pure `Map.get(id)` — no per-element
 * buildContext, no inverse resolver, no descriptor.
 *
 * The only derived id is for a Flow Orchestrator **stage step** (`<stageSteps>`),
 * which has no standalone element id: it is keyed deterministically on
 * `(stageId, stepName)` via the shared `structuralId`, so `flowStepId` gives the
 * same byte-identical id at parse-time (host, DOM-less) and render-time (iframe).
 *
 * What is NOT projected (and correspondingly never stamped in the DOM):
 *   - the synthetic `start` / `end` bookends the parser injects (graph
 *     terminators, not editable elements); and
 *   - the renderer-only `group` summary kind (synthesized by the collapse
 *     transform in the view model — the parser never emits it).
 */
import { structuralId, type SelectableNode } from '@salesforce/metadata-core-sdk';
import type { FlowModel, FlowNode } from './types/FlowData.js';

/**
 * Deterministic id for a Flow Orchestrator stage step. Stage steps have no
 * standalone API name at the element level, so their id is derived from the
 * owning stage's (already unique) id plus the step's `<name>`. StageCard renders
 * each step row with this exact id as `data-mv-id`.
 */
export function flowStepId(stageId: string, stepName: string): string {
  return structuralId(stageId, 'step', stepName);
}

/**
 * Element kinds that are graph scaffolding rather than editable elements, so
 * they are excluded from the selection graph (and never stamped in the DOM):
 *  - `end` — the synthetic terminal bookend the parser injects (a bare glyph
 *    with no editable configuration).
 *  - `group` — a renderer-only collapsed-group summary node (view model only).
 *
 * NOTE: `start` is intentionally NOT here. The Start element carries real,
 * editable configuration (trigger / entry criteria — see `startDetails`) and
 * Flow Builder treats it as a first-class selectable element, so it IS
 * projected into the graph and stamped in the DOM (its stable `FLOW_START` id).
 */
const NON_SELECTABLE_KINDS: ReadonlySet<FlowNode['kind']> = new Set(['end', 'group']);

/** Salient, JSON-safe attributes surfaced to the agent for one element. */
function elementAttributes(node: FlowNode): Record<string, unknown> {
  const attributes: Record<string, unknown> = {
    label: node.label,
    typeLabel: node.typeLabel,
  };
  if (node.metaTypeLabel) {
    attributes.metaTypeLabel = node.metaTypeLabel;
  }
  if (node.detail) {
    attributes.detail = node.detail;
  }
  if (node.description) {
    attributes.description = node.description;
  }
  if (node.groupId) {
    attributes.groupId = node.groupId;
  }
  return attributes;
}

/** Project one element (+ its stage steps, if any) into selectable nodes. */
function elementToNodes(node: FlowNode, filePath: string | undefined): SelectableNode[] {
  const element: SelectableNode = {
    id: node.id,
    type: node.kind,
    apiName: node.id,
    attributes: elementAttributes(node),
    ...(filePath ? { filePath } : {}),
  };

  const steps = node.steps ?? [];
  if (steps.length === 0) {
    return [element];
  }

  // Flow Orchestrator stage: each `<stageSteps>` row is a child selectable
  // node parented to the stage, mirroring how StageCard renders the rows inside
  // the stage container.
  const stepNodes: SelectableNode[] = steps.map((step) => ({
    id: flowStepId(node.id, step.name),
    type: 'step',
    apiName: step.name,
    parentId: node.id,
    attributes: {
      label: step.label,
      ...(step.actionName ? { actionName: step.actionName } : {}),
      ...(step.actionType ? { actionType: step.actionType } : {}),
      ...(step.stepSubtype ? { stepSubtype: step.stepSubtype } : {}),
    },
    ...(filePath ? { filePath } : {}),
  }));

  return [element, ...stepNodes];
}

/**
 * Emit the full Flow SelectionGraph. Used by `FlowParser.getSelectableNodes()`
 * (host-side) and — because element ids are the elements' own API names and
 * step ids are identity-derived — matched exactly by the ids the canvas cards
 * render as `data-mv-id`.
 */
export function flowSelectableNodes(data: FlowModel): SelectableNode[] {
  const filePath = data.sourcePath || undefined;
  return data.nodes
    .filter((node) => !NON_SELECTABLE_KINDS.has(node.kind))
    .flatMap((node) => elementToNodes(node, filePath));
}
