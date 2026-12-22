/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { flowStepId } from '../../../../flowSelectionGraph';
import { FLOW_START } from '../../../../parser/flowLabels';
import type { FlowModelView } from '../../../../types/FlowData';
import { selectionForCanvasNode, selectionForMvId } from '../canvasIds';

const model = {
  nodes: [
    { id: FLOW_START },
    { id: 'Get_Account' },
    { id: 'Approval_Stage', steps: [{ name: 'Manager_Review' }] },
  ],
  groups: [{ id: 'Fulfillment_Group' }],
} as FlowModelView;

describe('canvas selection identities', () => {
  it.each([
    [{ kind: 'start' as const }, { kind: 'node', id: FLOW_START }],
    [
      { kind: 'element' as const, name: 'Get_Account' },
      { kind: 'node', id: 'Get_Account' },
    ],
    [
      { kind: 'group' as const, name: 'Fulfillment_Group' },
      { kind: 'group', id: 'Fulfillment_Group' },
    ],
    [
      { kind: 'step' as const, name: 'Manager_Review', parentName: 'Approval_Stage' },
      { kind: 'step', stageId: 'Approval_Stage', stepName: 'Manager_Review' },
    ],
  ])('maps a resolved canvas activation', (identity, expected) => {
    expect(selectionForCanvasNode(identity, model)).toEqual(expected);
  });

  it('ignores unknown or unresolved canvas activations', () => {
    expect(selectionForCanvasNode({ kind: 'element', name: 'Missing' }, model)).toBeNull();
    expect(selectionForCanvasNode({ kind: 'group' }, model)).toBeNull();
    expect(
      selectionForCanvasNode(
        { kind: 'step', name: 'Manager_Review', parentName: 'Missing_Stage' },
        model
      )
    ).toBeNull();
  });

  it('maps metadata-visualizer ids for nodes, groups, and stage steps', () => {
    expect(selectionForMvId('Get_Account', model)).toEqual({
      kind: 'node',
      id: 'Get_Account',
    });
    expect(selectionForMvId('Fulfillment_Group', model)).toEqual({
      kind: 'group',
      id: 'Fulfillment_Group',
    });
    expect(selectionForMvId(flowStepId('Approval_Stage', 'Manager_Review'), model)).toEqual({
      kind: 'step',
      stageId: 'Approval_Stage',
      stepName: 'Manager_Review',
    });
    expect(selectionForMvId('Missing', model)).toBeNull();
  });
});
