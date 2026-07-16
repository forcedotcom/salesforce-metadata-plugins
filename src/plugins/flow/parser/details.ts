/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Per-element detail rendering for the inspector panel.
 *
 * `deriveDetail`  — one-line subtitle shown under a node's label.
 * `deriveDetails` — structured, grouped rows shown in the sidebar's element
 *                   inspector. Each `FlowNodeKind` maps to a renderer that
 *                   pushes `FlowDetailGroup`s. Anything a renderer can't
 *                   cleanly destructure degrades to a `note` rather than
 *                   dumping raw XML.
 * `isAutoLabel`   — whether a node's display label looks auto-generated (used
 *                   for the "Auto-labeled" chip in the inspector).
 */

import type { FlowDetailGroup, FlowDetailRow, FlowNodeKind } from '../types/FlowData.js';
import { CONNECTOR_LABELS, DETAIL_TITLES } from './flowLabels.js';
import {
  XmlValue,
  arr,
  bool,
  connectorTarget,
  formatValue,
  str,
  unwrapRule,
} from './xmlPrimitives.js';

/** Short, kind-specific subtitle shown under a node's label. */
export function deriveDetail(
  kind: FlowNodeKind,
  record: Record<string, unknown>
): string | undefined {
  switch (kind) {
    case 'recordCreate':
    case 'recordLookup':
    case 'recordUpdate':
    case 'recordDelete': {
      const object = str(record.object);
      return object ? `Object: ${object}` : undefined;
    }
    case 'subflow': {
      const ref = str(record.flowName);
      return ref ? `Flow: ${ref}` : undefined;
    }
    case 'action': {
      // Orchestrator stage — no actionName/Type, but has <stageSteps>.
      if (
        Array.isArray(record.stageSteps) ||
        (record.stageSteps && typeof record.stageSteps === 'object')
      ) {
        const count = arr(record.stageSteps as XmlValue).length;
        return `${count} step${count === 1 ? '' : 's'}`;
      }
      const type = str(record.actionType);
      const name = str(record.actionName);
      return [type, name].filter(Boolean).join(': ') || undefined;
    }
    case 'decision': {
      const ruleCount = arr(record.rules as XmlValue).length;
      return `${ruleCount} outcome${ruleCount === 1 ? '' : 's'} + default`;
    }
    case 'loop': {
      const coll = str(record.collectionReference);
      return coll ? `Over: ${coll}` : undefined;
    }
    default:
      return undefined;
  }
}

/**
 * A label looks auto-generated when it's absent, identical to the API name, or
 * the API name is just the label with spaces swapped for underscores (Flow
 * Builder's default when you don't type a custom label).
 */
export function isAutoLabel(apiName: string, label: string | undefined): boolean {
  if (!label) {
    return true;
  }
  if (label === apiName) {
    return true;
  }
  const norm = (s: string) => s.replace(/[\s_]+/g, '').toLowerCase();
  return norm(label) === norm(apiName);
}

/** Render a filter/condition row: "Field operator value". */
function formatCondition(cond: Record<string, unknown>): string {
  const field = str(cond.field) ?? str(cond.leftValueReference) ?? '';
  const op = str(cond.operator) ?? '';
  const val = formatValue(cond.value) ?? formatValue(cond.rightValue) ?? '';
  return [field, op, val].filter(Boolean).join(' ');
}

const rowsFromConditions = (conds: XmlValue): FlowDetailRow[] =>
  arr(conds)
    .map((c) => c as Record<string, unknown>)
    .map((c, i) => ({ label: `Condition ${i + 1}`, value: formatCondition(c) }))
    .filter((r) => r.value.length > 0);

/** Screen fields can nest (`<fields>` containing `<fields>`); flatten one level deep enough for display. */
function collectScreenFields(
  record: Record<string, unknown>
): Array<{ name: string; type: string }> {
  const out: Array<{ name: string; type: string }> = [];
  const walk = (fields: XmlValue) => {
    for (const f of arr(fields)) {
      const rec = f as Record<string, unknown>;
      const name = str(rec.name);
      if (name) {
        out.push({ name, type: str(rec.fieldType) ?? str(rec.dataType) ?? 'Component' });
      }
      if (rec.fields) {
        walk(rec.fields);
      }
    }
  };
  walk(record.fields);
  return out;
}

/**
 * A DetailRenderer produces the detail groups for a single element kind.
 * Registered in `DETAIL_RENDERERS` so `deriveDetails` is just a dispatch.
 */
type DetailRenderer = (record: Record<string, unknown>, kind: FlowNodeKind) => FlowDetailGroup[];

/** Renderer shared by all four `record*` kinds. */
const recordRenderer: DetailRenderer = (record, kind) => {
  const groups: FlowDetailGroup[] = [];
  const verb =
    kind === 'recordCreate'
      ? 'Create'
      : kind === 'recordUpdate'
        ? 'Update'
        : kind === 'recordDelete'
          ? 'Delete'
          : 'Get';
  const object = str(record.object);
  if (object) {
    groups.push({
      title: `${verb} Records of This Object`,
      rows: [{ label: 'Object', value: object }],
    });
  }

  const filters = rowsFromConditions(record.filters);
  if (filters.length) {
    const logic = str(record.filterLogic);
    groups.push({
      title: `Filter ${object ?? ''} Records`.replace(/\s+/g, ' ').trim(),
      rows: [...(logic ? [{ label: 'Condition Requirements', value: logic }] : []), ...filters],
    });
  }

  if (kind === 'recordLookup') {
    const store: FlowDetailRow[] = [];
    if (str(record.getFirstRecordOnly)) {
      store.push({
        label: 'Records to Store',
        value: bool(record.getFirstRecordOnly) ? 'First record only' : 'All records',
      });
    }
    if (str(record.storeOutputAutomatically)) {
      store.push({
        label: 'How to Store',
        value: bool(record.storeOutputAutomatically) ? 'Automatically' : 'Manually',
      });
    }
    if (store.length) {
      groups.push({ title: DETAIL_TITLES.howManyToStore, rows: store });
    }

    const fields = arr(record.queriedFields as XmlValue)
      .map((f) => str(f))
      .filter((f): f is string => Boolean(f));
    if (fields.length) {
      groups.push({
        title: DETAIL_TITLES.fieldsToStore,
        rows: fields.map((f) => ({ label: f, value: '' })),
      });
    }
  }

  const inputAssignments = arr(record.inputAssignments as XmlValue)
    .map((a) => a as Record<string, unknown>)
    .map((a) => ({ label: str(a.field) ?? '', value: formatValue(a.value) ?? '' }))
    .filter((r) => r.label);
  if (inputAssignments.length) {
    groups.push({ title: DETAIL_TITLES.setFieldValues, rows: inputAssignments });
  }

  const outputAssignments = arr(record.outputAssignments as XmlValue)
    .map((a) => a as Record<string, unknown>)
    .map((a) => ({
      label: formatValue(a.value) ?? str(a.field) ?? '',
      value: `→ {!${str(a.assignToReference) ?? ''}}`,
    }))
    .filter((r) => r.label);
  if (outputAssignments.length) {
    groups.push({ title: DETAIL_TITLES.storeOutputValues, rows: outputAssignments });
  }
  return groups;
};

const assignmentRenderer: DetailRenderer = (record) => {
  const items = arr(record.assignmentItems as XmlValue)
    .map((a) => a as Record<string, unknown>)
    .map((a) => ({
      label: `{!${str(a.assignToReference) ?? ''}}`,
      value: `${str(a.operator) ?? '='} ${formatValue(a.value) ?? ''}`.trim(),
    }))
    .filter((r) => r.label !== '{!}');
  // Flow Builder labels this section "Set Variable Values".
  return items.length ? [{ title: DETAIL_TITLES.setVariableValues, rows: items }] : [];
};

const decisionRenderer: DetailRenderer = (record) => {
  const groups: FlowDetailGroup[] = [];
  for (const rule of arr(record.rules as XmlValue)) {
    const r = unwrapRule(rule);
    const conds = rowsFromConditions(r.conditions);
    const logic = str(r.conditionLogic);
    const dest = connectorTarget(r.connector);
    const title = `Outcome: ${str(r.label) ?? str(r.name) ?? ''}`.trim();
    groups.push({
      title,
      rows: [
        ...(logic ? [{ label: 'Condition Logic', value: logic }] : []),
        ...conds,
        ...(dest ? [{ label: 'Go to', value: dest }] : []),
      ],
      note: conds.length === 0 ? 'Always (no conditions)' : undefined,
    });
  }
  // The default outcome (the path taken when no rule matches) is real config
  // too — surface its label + destination so the inspector isn't missing a
  // branch the canvas shows.
  const defLabel = str(record.defaultConnectorLabel) ?? CONNECTOR_LABELS.defaultOutcome;
  const defDest = connectorTarget(record.defaultConnector);
  if (defDest) {
    groups.push({
      title: `Outcome: ${defLabel}`,
      rows: [{ label: 'Go to', value: defDest }],
      note: 'Taken when no other outcome matches',
    });
  }
  return groups;
};

const loopRenderer: DetailRenderer = (record) => {
  // Flow Builder: "Loop Through this Collection" + iteration direction.
  const rows: FlowDetailRow[] = [];
  const coll = str(record.collectionReference);
  if (coll) {
    rows.push({ label: 'Collection Variable', value: `{!${coll}}` });
  }
  const order = str(record.iterationOrder);
  if (order) {
    rows.push({
      label: 'Direction',
      value: /desc/i.test(order) ? 'Last to first item' : 'First to last item',
    });
  }
  return rows.length ? [{ title: DETAIL_TITLES.loopThrough, rows }] : [];
};

const actionOrSubflowRenderer: DetailRenderer = (record, kind) => {
  const groups: FlowDetailGroup[] = [];

  // Orchestrator stage: list each stage step (name + action + type) under a
  // dedicated "Steps" section instead of the action-call layout.
  if (
    kind === 'action' &&
    (Array.isArray(record.stageSteps) ||
      (record.stageSteps && typeof record.stageSteps === 'object'))
  ) {
    const stepRows = arr(record.stageSteps as XmlValue)
      .map((s) => s as Record<string, unknown>)
      .map((s) => {
        const label = str(s.label) ?? str(s.name) ?? '';
        const action = str(s.actionName);
        const type = str(s.stepSubtype) ?? str(s.actionType);
        const detail = [action, type].filter(Boolean).join(' · ');
        return { label, value: detail };
      })
      .filter((r) => r.label);
    if (stepRows.length) {
      groups.push({ title: DETAIL_TITLES.steps, rows: stepRows });
    }
    return groups;
  }

  // Section names mirror Flow Builder's Action panel: Set Input Values,
  // Store Output Values, with the referenced action/flow under "Action".
  const inputs = arr(record.inputParameters as XmlValue)
    .map((p) => p as Record<string, unknown>)
    .map((p) => ({ label: str(p.name) ?? '', value: formatValue(p.value) ?? '' }))
    .filter((r) => r.label);
  if (inputs.length) {
    groups.push({ title: DETAIL_TITLES.setInputValues, rows: inputs });
  }

  const outputs = arr(record.outputParameters as XmlValue)
    .map((p) => p as Record<string, unknown>)
    .map((p) => ({ label: str(p.name) ?? '', value: `→ {!${str(p.assignToReference) ?? ''}}` }))
    .filter((r) => r.label);
  if (outputs.length) {
    groups.push({ title: DETAIL_TITLES.storeOutputValues, rows: outputs });
  }

  const actionRows: FlowDetailRow[] = [];
  const actionType = str(record.actionType);
  const actionName = str(record.actionName) ?? str(record.flowName);
  if (actionName) {
    actionRows.push({
      label: kind === 'subflow' ? 'Referenced Flow' : 'Action Name',
      value: actionName,
    });
  }
  if (actionType) {
    actionRows.push({ label: 'Type', value: actionType });
  }
  if (actionRows.length) {
    groups.push({
      title: kind === 'subflow' ? DETAIL_TITLES.subflow : DETAIL_TITLES.action,
      rows: actionRows,
    });
  }
  return groups;
};

const screenRenderer: DetailRenderer = (record) => {
  const fields = collectScreenFields(record);
  if (!fields.length) {
    return [];
  }
  return [
    {
      title: DETAIL_TITLES.screenComponents,
      rows: fields.map((f) => ({ label: f.name, value: f.type })),
    },
  ];
};

const transformRenderer: DetailRenderer = (record) => {
  // Transform is metadata-heavy (Formulas/Join/Sum sub-areas per Flow Version
  // Comparison). We surface what's safely readable and note the rest rather
  // than rendering a wall of nested mappings.
  const rows: FlowDetailRow[] = [];
  const inputRef = str(record.transformInputReference) ?? formatValue(record.inputReference);
  if (inputRef) {
    rows.push({ label: 'Input', value: inputRef });
  }
  const valueCount = arr(record.transformValues as XmlValue).length;
  if (valueCount) {
    rows.push({ label: 'Mappings', value: String(valueCount) });
  }
  return [
    {
      title: DETAIL_TITLES.transform,
      rows,
      note:
        valueCount > 0
          ? 'Mapping details (Formula/Join/Sum) shown in Flow Builder'
          : 'No mappings captured',
    },
  ];
};

const waitRenderer: DetailRenderer = (record) => {
  const events = arr(record.waitEvents as XmlValue)
    .map((e) => e as Record<string, unknown>)
    .map((e) => ({ label: str(e.label) ?? str(e.name) ?? '', value: str(e.eventType) ?? '' }))
    .filter((r) => r.label);
  return events.length ? [{ title: DETAIL_TITLES.pauseConditions, rows: events }] : [];
};

/**
 * Kind → renderer. Kinds not present here contribute no kind-specific groups
 * (fault handling is still appended universally in `deriveDetails`).
 */
const DETAIL_RENDERERS: Partial<Record<FlowNodeKind, DetailRenderer>> = {
  recordCreate: recordRenderer,
  recordLookup: recordRenderer,
  recordUpdate: recordRenderer,
  recordDelete: recordRenderer,
  assignment: assignmentRenderer,
  decision: decisionRenderer,
  loop: loopRenderer,
  action: actionOrSubflowRenderer,
  subflow: actionOrSubflowRenderer,
  screen: screenRenderer,
  transform: transformRenderer,
  wait: waitRenderer,
};

/**
 * Builds the structured, grouped detail for an element. Each group becomes a
 * collapsible section on the card.
 */
export function deriveDetails(
  kind: FlowNodeKind,
  record: Record<string, unknown>
): FlowDetailGroup[] {
  const renderer = DETAIL_RENDERERS[kind];
  const groups = renderer ? renderer(record, kind) : [];

  // Universal: fault handling presence is useful context on the card.
  if (connectorTarget(record.faultConnector)) {
    groups.push({
      title: DETAIL_TITLES.faultHandling,
      rows: [{ label: 'On error', value: '→ fault path' }],
    });
  }

  return groups;
}
