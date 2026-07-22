/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { collectGroups, readGroupId } from '../parser/groups';
import type { FlowNode } from '../types/FlowData';

function node(id: string, groupId?: string): FlowNode {
  return {
    id,
    kind: 'assignment',
    label: id,
    typeLabel: 'Assignment',
    metaTypeLabel: 'Assignment',
    details: [],
    autoLabel: false,
    groupId,
  };
}

describe('readGroupId', () => {
  it('reads groupName / group / elementSubtype.group defensively', () => {
    expect(readGroupId({ groupName: 'A' })).toBe('A');
    expect(readGroupId({ group: 'B' })).toBe('B');
    expect(readGroupId({ elementSubtype: { group: 'C' } })).toBe('C');
    expect(readGroupId({})).toBeUndefined();
  });

  it('prefers groupName over group', () => {
    expect(readGroupId({ groupName: 'X', group: 'Y' })).toBe('X');
  });
});

describe('collectGroups', () => {
  it('reads explicit <groups> containers', () => {
    const flow = {
      groups: [
        {
          name: 'G1',
          label: 'Group One',
          groupType: 'ALC_GENERIC_GROUP',
          members: ['A', 'B'],
        },
      ],
    };
    const out = collectGroups(flow, [node('A'), node('B')]);
    expect(out).toEqual([
      {
        id: 'G1',
        label: 'Group One',
        groupType: 'ALC_GENERIC_GROUP',
        memberIds: ['A', 'B'],
      },
    ]);
  });

  it('reads member ids from `{element: id}`-shaped entries', () => {
    const flow = {
      groups: [{ name: 'G1', members: [{ element: 'A' }, { element: 'B' }] }],
    };
    const out = collectGroups(flow, []);
    expect(out[0].memberIds).toEqual(['A', 'B']);
  });

  it('back-fills membership from element groupId pointers', () => {
    const flow = { groups: [{ name: 'G1', label: 'One', members: ['A'] }] };
    const nodes = [node('A', 'G1'), node('B', 'G1')];
    const out = collectGroups(flow, nodes);
    expect(out[0].memberIds).toEqual(['A', 'B']);
  });

  it('synthesizes a new group when only element pointers exist', () => {
    const nodes = [node('A', 'Provisioning'), node('B', 'Provisioning')];
    const out = collectGroups({}, nodes);
    expect(out).toEqual([{ id: 'Provisioning', label: 'Provisioning', memberIds: ['A', 'B'] }]);
  });

  it('does not duplicate an already-listed member', () => {
    const flow = { groups: [{ name: 'G1', members: ['A'] }] };
    const nodes = [node('A', 'G1')];
    const out = collectGroups(flow, nodes);
    expect(out[0].memberIds).toEqual(['A']);
  });

  it('skips group records missing a name', () => {
    const flow = { groups: [{ label: 'No id' }] };
    expect(collectGroups(flow, [])).toEqual([]);
  });
});
