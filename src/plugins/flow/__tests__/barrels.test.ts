/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Smoke tests for barrel `index.ts` re-exports. These files carry no logic of
 * their own, but coverage tools count them separately — importing through the
 * barrel confirms every re-export resolves correctly.
 */

import * as layoutBarrel from '../ui/components/FlowVisualization/layout';
import * as routingBarrel from '../ui/components/FlowVisualization/routing';

describe('layout barrel', () => {
  it('re-exports functions and geometry constants', () => {
    expect(typeof layoutBarrel.computeLayout).toBe('function');
    expect(typeof layoutBarrel.placeGroups).toBe('function');
    expect(typeof layoutBarrel.sizeFor).toBe('function');
    expect(typeof layoutBarrel.edgeRank).toBe('function');
  });

  it('re-exports every dimension constant', () => {
    const constants: Array<keyof typeof layoutBarrel> = [
      'BRANCH_STUB',
      'COL_GAP',
      'END_SIZE',
      'FAULT_BADGE_W',
      'FAULT_LANE_GAP',
      'FAULT_STUB_LEN',
      'GROUP_COLLAPSED_H',
      'GROUP_COLLAPSED_W',
      'GROUP_HEADER_H',
      'GROUP_INNER_PAD',
      'GROUP_PAD',
      'GROUP_SUMMARY_CARD_H',
      'LABEL_DROP',
      'LAYER_GAP',
      'NODE_H',
      'NODE_W',
      'PAD_BOTTOM',
      'PAD_LEFT',
      'PAD_RIGHT',
      'PAD_TOP',
    ];
    for (const name of constants) {
      expect(typeof layoutBarrel[name]).toBe('number');
    }
  });
});

describe('routing barrel', () => {
  it('re-exports edgeGeometry', () => {
    expect(typeof routingBarrel.edgeGeometry).toBe('function');
  });
});

describe('canvas barrel', () => {
  it('resolves without error and re-exports each canvas symbol', async () => {
    const barrel = await import('../ui/components/FlowVisualization/canvas');
    expect(barrel.Canvas).toBeDefined();
    expect(barrel.ToolbarButton).toBeDefined();
    expect(barrel.EmptyState).toBeDefined();
    expect(barrel.LoadingState).toBeDefined();
    expect(barrel.ErrorState).toBeDefined();
    expect(typeof barrel.buildLegend).toBe('function');
  });
});

describe('sidebar barrel', () => {
  it('resolves without error and re-exports FlowInfoSidebar', async () => {
    const barrel = await import('../ui/components/FlowVisualization/sidebar');
    expect(barrel.FlowInfoSidebar).toBeDefined();
  });
});
