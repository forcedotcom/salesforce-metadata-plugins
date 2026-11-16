/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { DevOpsCenterVisualizer } from '../DevOpsCenterVisualizer';
import { DevOpsCenterParser } from '../DevOpsCenterParser';
import { DEVOPS_CENTER_PLUGIN_ID } from '../types';
import { getAllVisualizers } from '../../../index';
import { makeContext } from './testUtils';

describe('DevOpsCenterVisualizer', () => {
  let visualizer: DevOpsCenterVisualizer;

  beforeEach(() => {
    visualizer = new DevOpsCenterVisualizer();
  });

  it('returns payload-only plugin metadata', () => {
    const info = visualizer.getMetadataPluginInfo();

    expect(info.id).toBe(DEVOPS_CENTER_PLUGIN_ID);
    expect(info.id).toBe('devopscenter'); // must match the folder name
    expect(info.displayName).toBe('DevOps Center');
    expect(info.filePatterns).toEqual([]);
    expect(info.defaultEnabled).toBe(false);
    expect(info.payloadOnly).toBe(true);
  });

  it('uses a DevOpsCenterParser', () => {
    expect(visualizer.parser).toBeInstanceOf(DevOpsCenterParser);
  });

  it('never handles a file', () => {
    expect(visualizer.canHandle('work-items.json')).toBe(false);
    expect(visualizer.canHandle('/path/to/sample.devopscenter.json')).toBe(false);
    expect(visualizer.canHandle('MyFlow.flow-meta.xml')).toBe(false);
    expect(visualizer.canHandle('')).toBe(false);
  });

  it('initialize creates a child logger and passes the context to the parser', async () => {
    const context = makeContext();
    const createChild = jest.spyOn(context.logger, 'createChild');
    const setPlatformContext = jest.spyOn(visualizer.parser, 'setPlatformContext');

    await visualizer.initialize(context);

    expect(createChild).toHaveBeenCalledWith(DEVOPS_CENTER_PLUGIN_ID);
    expect(setPlatformContext).toHaveBeenCalledWith(context);
  });

  it('dispose is safe before and after initialize', async () => {
    expect(() => visualizer.dispose?.()).not.toThrow();
    await visualizer.initialize(makeContext());
    expect(() => visualizer.dispose?.()).not.toThrow();
  });

  // The repo has no index.test.ts, so these guard the getAllVisualizers() entry.
  describe('registration in getAllVisualizers()', () => {
    it('is included by default', () => {
      const all = getAllVisualizers();

      expect(all.some((p) => p instanceof DevOpsCenterVisualizer)).toBe(true);
      expect(all.map((p) => p.getMetadataPluginInfo().id)).toContain(DEVOPS_CENTER_PLUGIN_ID);
    });

    it('is filtered out when disabled through pluginSettings', () => {
      const all = getAllVisualizers({ pluginSettings: { [DEVOPS_CENTER_PLUGIN_ID]: false } });

      expect(all.some((p) => p instanceof DevOpsCenterVisualizer)).toBe(false);
    });
  });
});
