/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  flowSelectableNodes,
  flowStepId,
  flowRowId,
  FLOW_PROPERTIES_GROUP_KEY,
} from '../flowSelectionGraph.js';
import type { FlowModel, FlowNode } from '../types/FlowData.js';

/** Minimal FlowNode factory — only the fields the projection reads. */
function node(partial: Partial<FlowNode> & Pick<FlowNode, 'id' | 'kind'>): FlowNode {
  return {
    label: partial.id,
    typeLabel: partial.kind,
    metaTypeLabel: '',
    details: [],
    autoLabel: false,
    ...partial,
  };
}

/** A model with the two synthetic bookends, two real elements, and a stage. */
function buildModel(): FlowModel {
  const nodes: FlowNode[] = [
    node({ id: 'FLOW_START', kind: 'start', label: 'My Flow', typeLabel: 'Start' }),
    node({
      id: 'Get_Account',
      kind: 'recordLookup',
      label: 'Get Account',
      typeLabel: 'Get Records',
      metaTypeLabel: 'RecordLookup',
      detail: 'Account',
      description: 'Loads the account',
      groupId: 'grp1',
      details: [
        {
          title: 'Get Records of This Object',
          rows: [{ label: 'Object', value: 'Account' }],
        },
        {
          title: 'Filter Account Records',
          rows: [
            { label: 'Condition Requirements', value: 'AND' },
            { label: 'Condition 1', value: 'Name = Acme' },
          ],
        },
      ],
    }),
    node({
      id: 'Decide',
      kind: 'decision',
      label: 'Is VIP?',
      typeLabel: 'Decision',
      metaTypeLabel: 'Decision',
    }),
    node({
      id: 'Stage1',
      kind: 'stage',
      label: 'Onboarding',
      typeLabel: 'Stage',
      metaTypeLabel: 'StageStep',
      steps: [
        {
          name: 'Step_A',
          label: 'Collect Info',
          actionType: 'stepInteractive',
          stepSubtype: 'interactiveStep',
        },
        { name: 'Step_B', label: 'Send Email', actionName: 'SendEmailAction' },
      ],
    }),
    node({ id: 'FLOW_END', kind: 'end', label: 'End', typeLabel: 'End' }),
  ];
  return {
    flowName: 'My_Flow',
    label: 'My Flow',
    start: { filters: [] },
    nodes,
    edges: [],
    variables: [],
    formulas: [],
    constants: [],
    choices: [],
    textTemplates: [],
    stages: [],
    resources: [],
    groups: [],
    hasDesignerCoordinates: false,
    sourcePath: 'force-app/main/default/flows/My_Flow.flow-meta.xml',
    metadata: { nodeCount: 5, edgeCount: 0, decisionCount: 1 },
  };
}

describe('flowSelectableNodes (SelectionGraph / vibe-edit)', () => {
  const model = buildModel();
  const nodes = flowSelectableNodes(model);
  const byId = new Map(nodes.map((n) => [n.id, n]));

  it('emits the Start bookend (it carries editable trigger/entry config)', () => {
    // The Start element is a first-class selectable element — Flow Builder treats
    // it as clickable and it has real configuration (see startDetails), so it IS
    // projected under its stable FLOW_START id and stamped in the DOM.
    expect(byId.has('FLOW_START')).toBe(true);
    expect(byId.get('FLOW_START')?.type).toBe('start');
    expect(byId.get('FLOW_START')?.apiName).toBe('FLOW_START');
  });

  it('omits the synthetic End bookend (a bare glyph with no editable config)', () => {
    expect(byId.has('FLOW_END')).toBe(false);
  });

  it('emits a selectable for every real element, reusing the element id verbatim', () => {
    // The crux of C4 determinism: NodeView/StageCard render data-mv-id={node.id},
    // so the projected id MUST equal the element's own API name.
    expect(byId.has('Get_Account')).toBe(true);
    expect(byId.has('Decide')).toBe(true);
    expect(byId.has('Stage1')).toBe(true);
    expect(byId.get('Get_Account')?.apiName).toBe('Get_Account');
  });

  it('carries the element kind as the selectable type', () => {
    expect(byId.get('Get_Account')?.type).toBe('recordLookup');
    expect(byId.get('Decide')?.type).toBe('decision');
    expect(byId.get('Stage1')?.type).toBe('stage');
  });

  it('surfaces salient attributes (label/typeLabel/detail/description/groupId)', () => {
    expect(byId.get('Get_Account')?.attributes).toMatchObject({
      label: 'Get Account',
      typeLabel: 'Get Records',
      metaTypeLabel: 'RecordLookup',
      detail: 'Account',
      description: 'Loads the account',
      groupId: 'grp1',
    });
    // Optional fields absent on the Decision element are not emitted.
    expect(byId.get('Decide')?.attributes).not.toHaveProperty('detail');
    expect(byId.get('Decide')?.attributes).not.toHaveProperty('groupId');
  });

  it('attributes every node to the flow source file', () => {
    expect(nodes.every((n) => n.filePath === model.sourcePath)).toBe(true);
  });

  it('emits a child selectable per Orchestrator stage step, parented to the stage', () => {
    const stepA = byId.get(flowStepId('Stage1', 'Step_A'));
    const stepB = byId.get(flowStepId('Stage1', 'Step_B'));
    expect(stepA?.type).toBe('step');
    expect(stepA?.apiName).toBe('Step_A');
    expect(stepA?.parentId).toBe('Stage1');
    expect(stepB?.parentId).toBe('Stage1');
    expect(stepA?.attributes).toMatchObject({
      label: 'Collect Info',
      actionType: 'stepInteractive',
      stepSubtype: 'interactiveStep',
    });
    expect(stepB?.attributes).toMatchObject({ label: 'Send Email', actionName: 'SendEmailAction' });
  });

  it('flowStepId is deterministic and stable across calls (host === render)', () => {
    expect(flowStepId('Stage1', 'Step_A')).toBe(flowStepId('Stage1', 'Step_A'));
    // Distinct inputs → distinct ids.
    expect(flowStepId('Stage1', 'Step_A')).not.toBe(flowStepId('Stage1', 'Step_B'));
    expect(flowStepId('Stage1', 'Step_A')).not.toBe(flowStepId('Stage2', 'Step_A'));
  });

  it('ACCEPTANCE: the step id the StageCard renders resolves to the projected node', () => {
    // StageCard renders data-mv-id={flowStepId(node.id, step.name)}; that exact
    // id must be present in the parser-side projection so the engine's Map.get
    // inversion succeeds.
    const rendered = flowStepId('Stage1', 'Step_A');
    expect(nodes.find((n) => n.id === rendered)?.apiName).toBe('Step_A');
  });

  it('emits a selectable per Properties row (Label / API Name / Description), parented to the element', () => {
    // These ids MUST equal what PropertiesGroup renders as data-mv-id, so the
    // sidebar's click resolves back to this projected node by pure Map.get.
    const labelRow = byId.get(flowRowId('Get_Account', FLOW_PROPERTIES_GROUP_KEY, 'Label', 0));
    const apiRow = byId.get(flowRowId('Get_Account', FLOW_PROPERTIES_GROUP_KEY, 'API Name', 0));
    const descRow = byId.get(flowRowId('Get_Account', FLOW_PROPERTIES_GROUP_KEY, 'Description', 0));
    expect(labelRow?.type).toBe('detail');
    expect(labelRow?.parentId).toBe('Get_Account');
    expect(labelRow?.attributes).toMatchObject({
      group: 'Properties',
      label: 'Label',
      value: 'Get Account',
    });
    expect(apiRow?.attributes).toMatchObject({ label: 'API Name', value: 'Get_Account' });
    expect(descRow?.attributes).toMatchObject({ label: 'Description', value: 'Loads the account' });
  });

  it('omits the API Name Properties row for the Start bookend (no real API name)', () => {
    // PropertiesGroup renders no API Name row for kind 'start', so the parser
    // must not project one either — otherwise a phantom node has no DOM twin.
    expect(byId.has(flowRowId('FLOW_START', FLOW_PROPERTIES_GROUP_KEY, 'Label', 0))).toBe(true);
    expect(byId.has(flowRowId('FLOW_START', FLOW_PROPERTIES_GROUP_KEY, 'API Name', 0))).toBe(false);
  });

  it('omits the Description Properties row when the element has no description', () => {
    // Decide has no description → PropertiesGroup renders no Description block.
    expect(byId.has(flowRowId('Decide', FLOW_PROPERTIES_GROUP_KEY, 'Description', 0))).toBe(false);
  });

  it('emits a selectable per detail-group row, keyed on group index + title so duplicate titles never collide', () => {
    // Group 0 "Get Records of This Object" → one row; group 1 "Filter Account
    // Records" → two rows. Row-id group key = "<index>:<title>".
    const objectRow = byId.get(
      flowRowId('Get_Account', '0:Get Records of This Object', 'Object', 0)
    );
    const condReq = byId.get(
      flowRowId('Get_Account', '1:Filter Account Records', 'Condition Requirements', 0)
    );
    const cond1 = byId.get(flowRowId('Get_Account', '1:Filter Account Records', 'Condition 1', 1));
    expect(objectRow?.type).toBe('detail');
    expect(objectRow?.attributes).toMatchObject({
      group: 'Get Records of This Object',
      label: 'Object',
      value: 'Account',
    });
    expect(condReq?.parentId).toBe('Get_Account');
    expect(cond1?.attributes).toMatchObject({
      group: 'Filter Account Records',
      label: 'Condition 1',
      value: 'Name = Acme',
    });
  });

  it('does not project detail rows for excluded (End) bookends', () => {
    // FLOW_END is filtered out entirely, so neither it nor any of its rows exist.
    expect(nodes.some((n) => n.parentId === 'FLOW_END')).toBe(false);
  });

  it('flowRowId is deterministic and distinguishes group / label / index', () => {
    expect(flowRowId('E', 'G', 'L', 0)).toBe(flowRowId('E', 'G', 'L', 0));
    expect(flowRowId('E', 'G', 'L', 0)).not.toBe(flowRowId('E', 'G', 'L', 1));
    expect(flowRowId('E', 'G', 'L', 0)).not.toBe(flowRowId('E', 'G2', 'L', 0));
    expect(flowRowId('E', 'G', 'L', 0)).not.toBe(flowRowId('E2', 'G', 'L', 0));
  });

  it('produces no duplicate ids (first-wins indexing stays lossless)', () => {
    const ids = nodes.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
