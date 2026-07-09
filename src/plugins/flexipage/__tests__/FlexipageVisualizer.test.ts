/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { FlexipageVisualizer } from '../FlexipageVisualizer';
import { FlexipageParser } from '../FlexipageParser';
import { FlexipageToUemTransformer } from '../transformer/FlexipageToUemTransformer';

jest.mock('../FlexipageParser');
jest.mock('../transformer/FlexipageToUemTransformer');

describe('FlexipageVisualizer', () => {
  let visualizer: FlexipageVisualizer;

  beforeEach(() => {
    jest.clearAllMocks();
    visualizer = new FlexipageVisualizer();
  });

  it('should return correct plugin metadata', () => {
    const info = visualizer.getMetadataPluginInfo();
    expect(info.id).toBe('flexipage');
    expect(info.name).toBe('Salesforce FlexiPage Visualizer');
    expect(info.description).toBe('Visualize Salesforce FlexiPages using UEM transformer');
    expect(info.author).toBe('FlexiPage Team');
    expect(info.filePatterns).toEqual(['.flexipage-meta.xml']);
  });

  it('should instantiate a FlexipageParser', () => {
    expect(visualizer.parser).toBeDefined();
    expect(FlexipageParser).toHaveBeenCalledWith(expect.objectContaining({ id: 'flexipage' }));
  });

  it('should instantiate a FlexipageToUemTransformer', () => {
    expect(FlexipageToUemTransformer).toHaveBeenCalled();
  });

  it('should handle .flexipage-meta.xml files', () => {
    expect(visualizer.canHandle('MyPage.flexipage-meta.xml')).toBe(true);
    expect(visualizer.canHandle('/path/to/Test.flexipage-meta.xml')).toBe(true);
  });

  it('should not handle non-flexipage files', () => {
    expect(visualizer.canHandle('MyObject.object-meta.xml')).toBe(false);
    expect(visualizer.canHandle('MyFlow.flow-meta.xml')).toBe(false);
  });
});
