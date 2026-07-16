/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Parsing + presentation of the flow's Start element:
 *   - `readStartConfig`     — raw trigger / schedule / entry-filter shape
 *   - `startDetails`        — trigger-aware inspector groups
 *   - `readCanvasMode`      — AUTO_LAYOUT vs FREE_FORM from `<processMetadataValues>`
 *   - `humanizeProcessType` — camel-case process-type → display label
 */

import type {
  FlowDetailGroup,
  FlowDetailRow,
  FlowModel,
  FlowStartConfig,
} from '../types/FlowData.js';
import { DETAIL_TITLES } from './flowLabels.js';
import { XmlValue, arr, formatValue, str } from './xmlPrimitives.js';

/** Read a `CanvasMode` value from `<processMetadataValues>`. */
export function readCanvasMode(flow: Record<string, unknown>): FlowModel['canvasMode'] {
  for (const pmv of arr(flow.processMetadataValues as XmlValue)) {
    const rec = pmv as Record<string, unknown>;
    if (str(rec.name) === 'CanvasMode') {
      const val = formatValue(rec.value);
      if (val === 'AUTO_LAYOUT_CANVAS' || val === 'FREE_FORM_CANVAS') {
        return val;
      }
    }
  }
  return undefined;
}

/** Parse the Start element configuration (trigger, schedule, entry filters). */
export function readStartConfig(startEl: Record<string, unknown> | undefined): FlowStartConfig {
  if (!startEl) {
    return { filters: [] };
  }
  const schedule = startEl.schedule as Record<string, unknown> | undefined;
  return {
    triggerType: str(startEl.triggerType),
    object: str(startEl.object),
    recordTriggerType: str(startEl.recordTriggerType),
    schedule: schedule
      ? {
          frequency: str(schedule.frequency),
          startDate: str(schedule.startDate),
          startTime: str(schedule.startTime),
        }
      : undefined,
    filterLogic: str(startEl.filterLogic),
    filters: arr(startEl.filters as XmlValue)
      .map((c) => c as Record<string, unknown>)
      .map((c) => ({
        label: str(c.field) ?? '',
        value: `${str(c.operator) ?? ''} ${formatValue(c.value) ?? ''}`.trim(),
      }))
      .filter((r) => r.label),
  };
}

/**
 * The Start element's configuration as inspector detail groups — so clicking
 * the Start node opens the SAME element-details panel every other element uses
 * (instead of a bespoke flow-level section). Sections are trigger-aware: a
 * record-triggered flow shows its object + entry conditions, a scheduled flow
 * its schedule, an autolaunched/screen flow just "Runs when launched".
 */
export function startDetails(
  processType: string | undefined,
  start: FlowStartConfig
): FlowDetailGroup[] {
  const groups: FlowDetailGroup[] = [];
  const trigger: FlowDetailRow[] = [];
  if (processType) {
    trigger.push({ label: 'Flow Type', value: humanizeProcessType(processType) });
  }
  if (start.triggerType) {
    trigger.push({ label: 'Trigger', value: start.triggerType });
  }
  if (start.object) {
    trigger.push({ label: 'Object', value: start.object });
  }
  if (start.recordTriggerType) {
    trigger.push({ label: 'Triggered When', value: start.recordTriggerType });
  }

  if (start.schedule?.frequency) {
    trigger.push({ label: 'Frequency', value: start.schedule.frequency });
  }
  if (start.schedule?.startDate) {
    trigger.push({ label: 'Start Date', value: start.schedule.startDate });
  }
  if (start.schedule?.startTime) {
    trigger.push({ label: 'Start Time', value: start.schedule.startTime });
  }

  if (trigger.length) {
    groups.push({ title: DETAIL_TITLES.startConfiguration, rows: trigger });
  } else {
    // No trigger metadata (autolaunched / screen flow) — make that explicit.
    groups.push({
      title: DETAIL_TITLES.startConfiguration,
      rows: processType ? [{ label: 'Flow Type', value: humanizeProcessType(processType) }] : [],
      note: 'Runs when the flow is launched (no trigger).',
    });
  }

  // Entry conditions (record-triggered flows that filter which records run).
  if (start.filters.length) {
    groups.push({
      title: DETAIL_TITLES.entryConditions,
      rows: [
        ...(start.filterLogic
          ? [{ label: 'Condition Requirements', value: start.filterLogic }]
          : []),
        ...start.filters,
      ],
    });
  }
  return groups;
}

/** "AutoLaunchedFlow" → "Autolaunched Flow", "Flow" → "Screen Flow", etc. */
export function humanizeProcessType(pt: string): string {
  const map: Record<string, string> = {
    Flow: 'Screen Flow',
    AutoLaunchedFlow: 'Autolaunched Flow',
    Orchestrator: 'Orchestration',
  };
  if (map[pt]) {
    return map[pt];
  }
  // Generic: split CamelCase into words.
  return pt.replace(/([a-z])([A-Z])/g, '$1 $2');
}
