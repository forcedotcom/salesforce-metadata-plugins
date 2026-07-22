/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { deriveDetail, deriveDetails, isAutoLabel } from '../parser/details';

describe('isAutoLabel', () => {
  it('is true when label is missing / equal to api name / normalizes to the same', () => {
    expect(isAutoLabel('MyElement', undefined)).toBe(true);
    expect(isAutoLabel('MyElement', 'MyElement')).toBe(true);
    expect(isAutoLabel('My_Element', 'My Element')).toBe(true);
    expect(isAutoLabel('MyElement', 'my element')).toBe(true);
  });

  it('is false when label is meaningfully different from api name', () => {
    expect(isAutoLabel('MyElement', 'Something Else Entirely')).toBe(false);
  });
});

describe('deriveDetail', () => {
  it('reports the record object on record CRUD kinds', () => {
    expect(deriveDetail('recordCreate', { object: 'Account' })).toBe('Object: Account');
    expect(deriveDetail('recordLookup', { object: 'Contact' })).toBe('Object: Contact');
    expect(deriveDetail('recordUpdate', {})).toBeUndefined();
  });

  it('reports the referenced flow on subflows', () => {
    expect(deriveDetail('subflow', { flowName: 'ChildFlow' })).toBe('Flow: ChildFlow');
    expect(deriveDetail('subflow', {})).toBeUndefined();
  });

  it('reports rule count on decisions (pluralization)', () => {
    expect(deriveDetail('decision', { rules: [{ name: 'A' }] })).toBe('1 outcome + default');
    expect(deriveDetail('decision', { rules: [{ name: 'A' }, { name: 'B' }] })).toBe(
      '2 outcomes + default'
    );
  });

  it('reports collection on loops', () => {
    expect(deriveDetail('loop', { collectionReference: 'MyList' })).toBe('Over: MyList');
    expect(deriveDetail('loop', {})).toBeUndefined();
  });

  it('reports stageSteps count on orchestrator stages (action kind)', () => {
    expect(deriveDetail('action', { stageSteps: [{ name: 's1' }, { name: 's2' }] })).toBe(
      '2 steps'
    );
    expect(deriveDetail('action', { stageSteps: [{ name: 's1' }] })).toBe('1 step');
  });

  it('reports actionType:actionName on plain actions', () => {
    expect(deriveDetail('action', { actionType: 'apex', actionName: 'MyClass' })).toBe(
      'apex: MyClass'
    );
    expect(deriveDetail('action', {})).toBeUndefined();
  });

  it('is undefined for kinds with no bespoke detail', () => {
    expect(deriveDetail('assignment', { anything: 1 })).toBeUndefined();
    expect(deriveDetail('screen', {})).toBeUndefined();
  });
});

describe('deriveDetails — universal fault handling', () => {
  it('appends a Fault Handling group whenever a faultConnector is present', () => {
    const groups = deriveDetails('assignment', {
      faultConnector: { targetReference: 'FaultTarget' },
    });
    expect(groups.some((g) => g.title === 'Fault Handling')).toBe(true);
  });

  it('does not append Fault Handling when absent', () => {
    const groups = deriveDetails('assignment', {});
    expect(groups.some((g) => g.title === 'Fault Handling')).toBe(false);
  });
});

describe('deriveDetails — assignment', () => {
  it('renders assignmentItems as {!ref} = value rows', () => {
    const groups = deriveDetails('assignment', {
      assignmentItems: [
        {
          assignToReference: 'MyVar',
          operator: 'Assign',
          value: { stringValue: 'hello' },
        },
      ],
    });
    expect(groups[0].title).toBe('Set Variable Values');
    expect(groups[0].rows).toEqual([{ label: '{!MyVar}', value: 'Assign hello' }]);
  });

  it('skips rows without an assignToReference', () => {
    const groups = deriveDetails('assignment', {
      assignmentItems: [{ operator: 'Assign', value: { stringValue: 'x' } }],
    });
    expect(groups.length).toBe(0);
  });
});

describe('deriveDetails — decision', () => {
  it('emits one Outcome group per rule and a default outcome when reachable', () => {
    const groups = deriveDetails('decision', {
      rules: [
        {
          name: 'R1',
          label: 'Rule One',
          conditions: [{ field: 'Status', operator: 'EqualTo', value: { stringValue: 'New' } }],
          conditionLogic: 'and',
          connector: { targetReference: 'Node_A' },
        },
      ],
      defaultConnector: { targetReference: 'Node_B' },
      defaultConnectorLabel: 'Otherwise',
    });
    expect(groups.length).toBe(2);
    expect(groups[0].title).toBe('Outcome: Rule One');
    expect(groups[0].rows).toEqual(
      expect.arrayContaining([
        { label: 'Condition Logic', value: 'and' },
        { label: 'Condition 1', value: 'Status EqualTo New' },
        { label: 'Go to', value: 'Node_A' },
      ])
    );
    expect(groups[1].title).toBe('Outcome: Otherwise');
    expect(groups[1].note).toMatch(/no other outcome matches/i);
  });

  it('notes "Always" on rules without conditions', () => {
    const groups = deriveDetails('decision', {
      rules: [{ name: 'AlwaysGo', connector: { targetReference: 'A' } }],
      // No defaultConnector — so only the rule group appears.
    });
    expect(groups[0].note).toMatch(/Always/);
  });
});

describe('deriveDetails — record*', () => {
  it('emits object + filters + input assignments for recordCreate', () => {
    const groups = deriveDetails('recordCreate', {
      object: 'Account',
      filterLogic: 'and',
      filters: [{ field: 'Industry', operator: 'EqualTo', value: { stringValue: 'Tech' } }],
      inputAssignments: [{ field: 'Name', value: { stringValue: 'Acme' } }],
    });
    const titles = groups.map((g) => g.title);
    expect(titles).toContain('Create Records of This Object');
    expect(titles.some((t) => t.startsWith('Filter'))).toBe(true);
    expect(titles).toContain('Set Field Values');
  });

  it('emits queriedFields + storage details for recordLookup', () => {
    const groups = deriveDetails('recordLookup', {
      object: 'Contact',
      getFirstRecordOnly: 'true',
      storeOutputAutomatically: 'true',
      queriedFields: ['Id', 'Email'],
    });
    const titles = groups.map((g) => g.title);
    expect(titles).toContain('How Many Records to Store');
    expect(titles).toContain('Fields to Store');
  });
});

describe('deriveDetails — loop', () => {
  it('renders collection + iteration direction', () => {
    const asc = deriveDetails('loop', {
      collectionReference: 'MyList',
      iterationOrder: 'Asc',
    });
    expect(asc[0].rows).toEqual([
      { label: 'Collection Variable', value: '{!MyList}' },
      { label: 'Direction', value: 'First to last item' },
    ]);
    const desc = deriveDetails('loop', {
      collectionReference: 'MyList',
      iterationOrder: 'Desc',
    });
    expect(desc[0].rows?.[1]).toEqual({ label: 'Direction', value: 'Last to first item' });
  });
});

describe('deriveDetails — action + subflow', () => {
  it('renders inputs/outputs and action metadata for plain actions', () => {
    const groups = deriveDetails('action', {
      actionType: 'apex',
      actionName: 'MyClass',
      inputParameters: [{ name: 'in1', value: { stringValue: 'x' } }],
      outputParameters: [{ name: 'out1', assignToReference: 'MyVar' }],
    });
    const titles = groups.map((g) => g.title);
    expect(titles).toContain('Set Input Values');
    expect(titles).toContain('Store Output Values');
    expect(titles).toContain('Action');
  });

  it('renders Steps for orchestrator stages instead of the action layout', () => {
    const groups = deriveDetails('action', {
      stageSteps: [{ name: 's1', label: 'Step 1', actionName: 'Do', stepSubtype: 'ScreenStep' }],
    });
    expect(groups.map((g) => g.title)).toContain('Steps');
  });

  it('labels the referenced flow on subflow', () => {
    const groups = deriveDetails('subflow', { flowName: 'ChildFlow' });
    const action = groups.find((g) => g.title === 'Subflow');
    expect(action?.rows).toEqual([{ label: 'Referenced Flow', value: 'ChildFlow' }]);
  });
});

describe('deriveDetails — screen / transform / wait', () => {
  it('flattens screen fields (including nested groups)', () => {
    const groups = deriveDetails('screen', {
      fields: [
        {
          name: 'Section',
          fieldType: 'RegionContainer',
          fields: [{ name: 'Inner', fieldType: 'Text' }],
        },
      ],
    });
    const rows = groups[0].rows ?? [];
    expect(rows.map((r) => r.label)).toEqual(expect.arrayContaining(['Section', 'Inner']));
  });

  it('emits transform mapping count + note', () => {
    const groups = deriveDetails('transform', {
      transformInputReference: 'InVar',
      transformValues: [{ x: 1 }, { x: 2 }],
    });
    expect(groups[0].title).toBe('Transform');
    expect(groups[0].rows).toEqual(expect.arrayContaining([{ label: 'Mappings', value: '2' }]));
    expect(groups[0].note).toMatch(/Mapping details/);
  });

  it('emits pauseConditions from wait events', () => {
    const groups = deriveDetails('wait', {
      waitEvents: [{ name: 'e1', label: 'One', eventType: 'AlarmEvent' }],
    });
    expect(groups[0].title).toBe('Pause Conditions');
    expect(groups[0].rows).toEqual([{ label: 'One', value: 'AlarmEvent' }]);
  });
});
