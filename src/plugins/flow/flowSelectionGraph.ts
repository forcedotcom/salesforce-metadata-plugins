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
 * The synthetic group key used for the leading "Properties" block (Label / API
 * Name / Description) that every element inspector shows. It is NOT one of the
 * parser's `details` groups — it's rendered directly by `PropertiesGroup` — so
 * it gets a fixed key here that both the projection and the sidebar agree on.
 */
export const FLOW_PROPERTIES_GROUP_KEY = 'Properties';

/**
 * Deterministic id for one label/value ROW inside an element's inspector panel
 * (a Properties row or a detail-group row). Sidebar rows have no standalone API
 * name, so — exactly like a stage step — the id is derived from the owning
 * element's id plus the row's coordinates within the panel:
 *
 *   - `groupKey`  identifies the containing block. For the leading Properties
 *     block it is {@link FLOW_PROPERTIES_GROUP_KEY}; for a detail group it is
 *     `"<groupIndex>:<groupTitle>"` so duplicate group titles can't collide.
 *   - `rowLabel`  the row's left-column label ("Object", "API Name", …).
 *   - `index`     the row's position within its group, disambiguating rows that
 *     share a label.
 *
 * The sidebar renders each row with this exact id as `data-mv-id`, so the
 * engine's `Map.get(id)` inversion resolves a clicked row to this projected
 * node. Host (DOM-less) and render (iframe) compute byte-identical ids.
 */
export function flowRowId(
  elementId: string,
  groupKey: string,
  rowLabel: string,
  index: number
): string {
  return structuralId(elementId, 'detail', `${groupKey}::${rowLabel}`, index);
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

/**
 * Project the element's inspector-panel ROWS into child selectable nodes — one
 * per label/value row the sidebar's `SelectedElement` renders, so each row is
 * individually selectable for vibe-edit (parented to the element).
 *
 * This MIRRORS the render side exactly (DetailGroup.tsx's `PropertiesGroup` +
 * `DetailGroup`), because the sidebar stamps each row with `flowRowId(...)` as
 * its `data-mv-id` and the engine resolves the click by a pure id lookup — the
 * projected id and the rendered id MUST be byte-identical:
 *
 *   - the leading "Properties" block: Label (always), API Name (every kind
 *     except the synthetic Start bookend, which has no real API name), and
 *     Description (only when present); then
 *   - every row of every element-specific detail group (`node.details`).
 */
function elementRowNodes(node: FlowNode, filePath: string | undefined): SelectableNode[] {
  const rows: SelectableNode[] = [];
  const rowNode = (
    groupKey: string,
    groupTitle: string,
    rowLabel: string,
    index: number,
    value: string
  ): SelectableNode => ({
    id: flowRowId(node.id, groupKey, rowLabel, index),
    type: 'detail',
    apiName: rowLabel,
    parentId: node.id,
    attributes: {
      group: groupTitle,
      label: rowLabel,
      ...(value ? { value } : {}),
    },
    ...(filePath ? { filePath } : {}),
  });

  // Properties block — the fixed leading group rendered by PropertiesGroup.
  // Labels are distinct within it, so index 0 keeps every id unique.
  rows.push(rowNode(FLOW_PROPERTIES_GROUP_KEY, 'Properties', 'Label', 0, node.label));
  // API Name is shown for every genuine element; the synthetic Start bookend
  // carries a prefixed id that isn't a real API name, so it's omitted there
  // (PropertiesGroup skips it for kind 'group' / 'start'; 'group' never reaches
  // this projection).
  if (node.kind !== 'group' && node.kind !== 'start') {
    rows.push(rowNode(FLOW_PROPERTIES_GROUP_KEY, 'Properties', 'API Name', 0, node.id));
  }
  if (node.description) {
    rows.push(rowNode(FLOW_PROPERTIES_GROUP_KEY, 'Properties', 'Description', 0, node.description));
  }

  // Element-specific detail groups. The group key carries the group's INDEX so
  // duplicate group titles (e.g. two "Outcome: …" decision groups) can't
  // collide; the row index disambiguates rows sharing a label within a group.
  (node.details ?? []).forEach((group, gi) => {
    const groupKey = `${gi}:${group.title}`;
    (group.rows ?? []).forEach((row, i) => {
      rows.push(rowNode(groupKey, group.title, row.label, i, row.value));
    });
  });

  return rows;
}

/** Project one element (+ its inspector rows and stage steps) into selectable nodes. */
function elementToNodes(node: FlowNode, filePath: string | undefined): SelectableNode[] {
  const element: SelectableNode = {
    id: node.id,
    type: node.kind,
    apiName: node.id,
    attributes: elementAttributes(node),
    ...(filePath ? { filePath } : {}),
  };

  const rowNodes = elementRowNodes(node, filePath);

  const steps = node.steps ?? [];
  if (steps.length === 0) {
    return [element, ...rowNodes];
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

  return [element, ...rowNodes, ...stepNodes];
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
