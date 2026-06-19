/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { graphNodeTypes, JunctionNode, MetaInfoNode, StartAgentNode, SubagentNode } from '../index';

describe('graphNodeTypes registry', () => {
  it('maps every GraphNodeType key to its node component', () => {
    expect(Object.keys(graphNodeTypes).sort()).toEqual([
      'junction',
      'meta',
      'start-agent',
      'subagent',
    ]);
    expect(graphNodeTypes.meta).toBe(MetaInfoNode);
    expect(graphNodeTypes['start-agent']).toBe(StartAgentNode);
    expect(graphNodeTypes.subagent).toBe(SubagentNode);
    expect(graphNodeTypes.junction).toBe(JunctionNode);
  });

  it('re-exports every node component as functions', () => {
    expect(typeof MetaInfoNode).toBe('function');
    expect(typeof StartAgentNode).toBe('function');
    expect(typeof SubagentNode).toBe('function');
    expect(typeof JunctionNode).toBe('function');
  });
});
