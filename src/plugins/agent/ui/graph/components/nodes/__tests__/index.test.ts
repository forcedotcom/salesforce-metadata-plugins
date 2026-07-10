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

  it('re-exports every node component as valid React components', () => {
    // React.memo wraps components in an object, so check for function OR object (memo wrapper)
    expect(typeof MetaInfoNode === 'function' || typeof MetaInfoNode === 'object').toBe(true);
    expect(typeof StartAgentNode === 'function' || typeof StartAgentNode === 'object').toBe(true);
    expect(typeof SubagentNode === 'function' || typeof SubagentNode === 'object').toBe(true);
    expect(typeof JunctionNode).toBe('function');
  });
});
