/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { validateFlowIntentData } from '../ui/validateFlowIntentData';
import type { FlowIntentViewData } from '../types';
import { makeIntentFlow } from './testUtils';

const asData = (v: unknown) => v as FlowIntentViewData;

describe('validateFlowIntentData', () => {
  it('accepts a valid flow', () => {
    expect(validateFlowIntentData(makeIntentFlow())).toBeNull();
  });

  it('accepts the empty view state', () => {
    expect(validateFlowIntentData({ viewState: 'empty' })).toBeNull();
  });

  it('rejects a payload with no nodes', () => {
    expect(validateFlowIntentData(asData({ nodes: [] }))).toBe('Flow Intent has no nodes');
  });

  it('rejects a dangling edge that the old nodes.length check accepted', () => {
    const flow = makeIntentFlow();
    const bad = { ...flow, edges: [...flow.edges, { from: flow.nodes[0].id, to: 'missing' }] };
    const message = validateFlowIntentData(asData(bad));
    expect(message).toMatch(/^Flow Intent is invalid: /);
  });
});
