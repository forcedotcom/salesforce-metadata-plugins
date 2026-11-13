/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import type {
  FlowCanvasNodeActivation,
  FlowCanvasNodeRect,
} from '@sfdc-internal/reusable-flow-canvas';
import { flowStepId } from '../../../flowSelectionGraph';
import { FLOW_START } from '../../../parser/flowLabels';
import type { FlowModelView } from '../../../types/FlowData';

export type CanvasSelection =
  | { kind: 'node'; id: string }
  | { kind: 'group'; id: string }
  | { kind: 'step'; stageId: string; stepName: string };

export function selectionForCanvasNode(
  identity: Pick<FlowCanvasNodeActivation, 'guid' | 'kind' | 'parentGuid'>,
  model: FlowModelView
): CanvasSelection | null {
  if (identity.kind === 'end') return null;
  if (identity.kind === 'start') return { kind: 'node', id: FLOW_START };
  if (identity.kind === 'group') {
    return model.groups?.some((group) => group.id === identity.guid)
      ? { kind: 'group', id: identity.guid }
      : null;
  }
  if (identity.kind === 'step' && identity.parentGuid) {
    const stage = model.nodes.find((node) => node.id === identity.parentGuid);
    return stage?.steps?.some((step) => step.name === identity.guid)
      ? { kind: 'step', stageId: identity.parentGuid, stepName: identity.guid }
      : null;
  }
  return model.nodes.some((node) => node.id === identity.guid)
    ? { kind: 'node', id: identity.guid }
    : null;
}

export function selectionForMvId(id: string, model: FlowModelView): CanvasSelection | null {
  if (model.nodes.some((node) => node.id === id)) return { kind: 'node', id };
  if (model.groups?.some((group) => group.id === id)) return { kind: 'group', id };
  for (const stage of model.nodes) {
    for (const step of stage.steps ?? []) {
      if (flowStepId(stage.id, step.name) === id) {
        return { kind: 'step', stageId: stage.id, stepName: step.name };
      }
    }
  }
  return null;
}

export function mvIdForCanvasRect(rect: FlowCanvasNodeRect, model: FlowModelView): string | null {
  const selection = selectionForCanvasNode(rect, model);
  if (!selection || selection.kind === 'group') return null;
  return selection.kind === 'step'
    ? flowStepId(selection.stageId, selection.stepName)
    : selection.id;
}
