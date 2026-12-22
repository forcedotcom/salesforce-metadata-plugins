/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { flowStepId } from '../../../flowSelectionGraph';
import { FLOW_START } from '../../../parser/flowLabels';
import type { FlowModelView } from '../../../types/FlowData';
import type { ResolvedCanvasActivation } from './FlowCanvasHost';

export type CanvasSelection =
  | { kind: 'node'; id: string }
  | { kind: 'group'; id: string }
  | { kind: 'step'; stageId: string; stepName: string };

export function selectionForCanvasNode(
  identity: ResolvedCanvasActivation,
  model: FlowModelView
): CanvasSelection | null {
  if (identity.kind === 'start') return { kind: 'node', id: FLOW_START };
  if (!identity.name) return null;
  if (identity.kind === 'group') {
    return model.groups?.some((group) => group.id === identity.name)
      ? { kind: 'group', id: identity.name }
      : null;
  }
  if (identity.kind === 'step' && identity.parentName) {
    const stage = model.nodes.find((node) => node.id === identity.parentName);
    return stage?.steps?.some((step) => step.name === identity.name)
      ? { kind: 'step', stageId: identity.parentName, stepName: identity.name }
      : null;
  }
  return model.nodes.some((node) => node.id === identity.name)
    ? { kind: 'node', id: identity.name }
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
