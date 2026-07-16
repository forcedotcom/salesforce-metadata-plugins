/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Mapping tables that turn Flow XML tags and action-type discriminators into a
 * concrete `FlowNodeKind` + display type-label pair. These are kept together so
 * new element kinds only need one edit.
 */

import type { FlowNodeKind } from '../types/FlowData.js';
import { str } from './xmlPrimitives.js';

/**
 * Maps each Flow element container tag to its node kind and the short type
 * word rendered on the node. Order here also defines a stable fallback order
 * when laying out elements that share a depth.
 */
export interface ElementTypeEntry {
  tag: string;
  kind: FlowNodeKind;
  typeLabel: string;
  metaTypeLabel: string;
}

export const ELEMENT_TYPES: ElementTypeEntry[] = [
  { tag: 'screens', kind: 'screen', typeLabel: 'Screen', metaTypeLabel: 'Screen' },
  { tag: 'actionCalls', kind: 'action', typeLabel: 'Action', metaTypeLabel: 'ActionCall' },
  {
    tag: 'apexPluginCalls',
    kind: 'apexPluginCall',
    typeLabel: 'Apex (Legacy)',
    metaTypeLabel: 'ApexPluginCall',
  },
  {
    tag: 'assignments',
    kind: 'assignment',
    typeLabel: 'Assignment',
    metaTypeLabel: 'Assignment',
  },
  { tag: 'decisions', kind: 'decision', typeLabel: 'Decision', metaTypeLabel: 'Decision' },
  { tag: 'loops', kind: 'loop', typeLabel: 'Loop', metaTypeLabel: 'Loop' },
  {
    tag: 'recordCreates',
    kind: 'recordCreate',
    typeLabel: 'Create Records',
    metaTypeLabel: 'RecordCreate',
  },
  {
    tag: 'recordLookups',
    kind: 'recordLookup',
    typeLabel: 'Get Records',
    metaTypeLabel: 'RecordLookup',
  },
  {
    tag: 'recordUpdates',
    kind: 'recordUpdate',
    typeLabel: 'Update Records',
    metaTypeLabel: 'RecordUpdate',
  },
  {
    tag: 'recordDeletes',
    kind: 'recordDelete',
    typeLabel: 'Delete Records',
    metaTypeLabel: 'RecordDelete',
  },
  {
    tag: 'recordRollbacks',
    kind: 'recordRollback',
    typeLabel: 'Roll Back',
    metaTypeLabel: 'RecordRollback',
  },
  // Some hand-authored flows use the shorter `<rollbacks>` tag for the same
  // Record Rollback element — accept both so either form renders.
  {
    tag: 'rollbacks',
    kind: 'recordRollback',
    typeLabel: 'Roll Back',
    metaTypeLabel: 'RecordRollback',
  },
  { tag: 'subflows', kind: 'subflow', typeLabel: 'Subflow', metaTypeLabel: 'Subflow' },
  { tag: 'waits', kind: 'wait', typeLabel: 'Wait', metaTypeLabel: 'Wait' },
  {
    tag: 'collectionProcessors',
    kind: 'collectionProcessor',
    typeLabel: 'Collection',
    metaTypeLabel: 'CollectionProcessor',
  },
  { tag: 'transforms', kind: 'transform', typeLabel: 'Transform', metaTypeLabel: 'Transform' },
  {
    tag: 'customErrors',
    kind: 'customError',
    typeLabel: 'Custom Error',
    metaTypeLabel: 'CustomError',
  },
  // Orchestrator flows: each <orchestratedStages> is a stage container on the canvas.
  {
    tag: 'orchestratedStages',
    kind: 'stage',
    typeLabel: 'Stage',
    metaTypeLabel: 'OrchestratedStage',
  },
  // Flow Orchestrator (`FlowOrchestrator` processType) authors stage containers
  // under a bare `<stages>` tag with nested `<stageSteps>`. The `<stages>` tag
  // *also* names non-canvas stage resources on regular flows — the nodes pass
  // filters those out by requiring `<stageSteps>` before emitting a node.
  {
    tag: 'stages',
    kind: 'stage',
    typeLabel: 'Stage',
    metaTypeLabel: 'Stage',
  },
];

/**
 * Maps an ActionCall's `actionType` (or related tags) to a more specific
 * FlowNodeKind so the tile picks up a dedicated icon instead of the generic
 * "core action" chrome. Unknown types keep the default `action` kind.
 */
export function refineActionKind(record: Record<string, unknown>): FlowNodeKind | undefined {
  const actionType = (str(record.actionType) ?? '').toLowerCase();
  if (!actionType) {
    return undefined;
  }
  if (actionType === 'apex') {
    return 'apexAction';
  }
  if (actionType === 'emailsimple' || actionType === 'emailalert') {
    return 'emailAction';
  }
  if (actionType.startsWith('externalservice') || actionType === 'httpcallout') {
    return 'externalCallout';
  }
  if (actionType === 'routework') {
    return 'routeWork';
  }
  if (actionType === 'addscreenpop') {
    return 'addScreenPop';
  }
  if (actionType === 'addskillrequirement' || actionType === 'skillsbasedrouting') {
    return 'addSkillRequirement';
  }
  if (
    actionType === 'checkavailability' ||
    actionType === 'checkroutingavailability' ||
    actionType.startsWith('lightningscheduler')
  ) {
    return 'checkAvailability';
  }
  if (actionType === 'setscreencomponentproperty') {
    return 'setScreenProperty';
  }
  if (actionType === 'managedcontentrolestepinteractive') {
    return 'managedContentStep';
  }
  return undefined;
}

/**
 * `<collectionProcessors>` splits into Filter vs Sort by `collectionProcessorType`.
 */
export function refineCollectionProcessorKind(
  record: Record<string, unknown>
): FlowNodeKind | undefined {
  const type = (str(record.collectionProcessorType) ?? '').toLowerCase();
  if (type === 'sortcollectionprocessor') {
    return 'collectionSort';
  }
  return undefined;
}

/**
 * `<assignments>` in Prompt Flows may carry `<elementSubtype>AddPromptInstructions</elementSubtype>`,
 * which Flow Builder renders as an "Add Prompt Instructions" action tile rather
 * than a generic assignment. `elementSubtype` in the XML is typically a string,
 * but our XML reader occasionally hands back an object shape — read defensively.
 */
export function refineAssignmentKind(record: Record<string, unknown>): FlowNodeKind | undefined {
  const raw = record.elementSubtype;
  const subtype =
    str(raw) ?? str((raw as Record<string, unknown> | undefined)?.['#text']) ?? undefined;
  if ((subtype ?? '').toLowerCase() === 'addpromptinstructions') {
    return 'addPromptInstructions';
  }
  return undefined;
}

/**
 * Compose the base kind (from ELEMENT_TYPES) with any per-kind refinement so a
 * caller can get the final FlowNodeKind in one step.
 */
export function resolveKind(baseKind: FlowNodeKind, record: Record<string, unknown>): FlowNodeKind {
  if (baseKind === 'action') {
    return refineActionKind(record) ?? baseKind;
  }
  if (baseKind === 'collectionProcessor') {
    return refineCollectionProcessorKind(record) ?? baseKind;
  }
  if (baseKind === 'assignment') {
    return refineAssignmentKind(record) ?? baseKind;
  }
  return baseKind;
}
