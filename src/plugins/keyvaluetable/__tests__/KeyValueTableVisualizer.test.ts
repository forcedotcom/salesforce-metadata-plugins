/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { KeyValueTableVisualizer } from '../KeyValueTableVisualizer';
import { KeyValueTableParser } from '../KeyValueTableParser';

describe('KeyValueTableVisualizer', () => {
  const viz = new KeyValueTableVisualizer();

  it('has an id that matches its folder name', () => {
    expect(viz.getMetadataPluginInfo().id).toBe('keyvaluetable');
  });

  it('exposes a KeyValueTableParser', () => {
    expect(viz.parser).toBeInstanceOf(KeyValueTableParser);
  });

  it.each([
    '/p/customMetadata/Tax_Rate.US_CA.md-meta.xml',
    '/p/remoteSiteSettings/Billing_API.remoteSite-meta.xml',
    '/p/tabs/My_Tab.tab-meta.xml',
    '/p/labels/CustomLabels.labels-meta.xml',
    'C:\\p\\roles\\Boss.role-meta.xml',
  ])('handles %s', (file) => {
    expect(viz.canHandle(file)).toBe(true);
  });

  it.each([
    '/p/flows/F.flow-meta.xml',
    '/p/objects/Account/Account.object-meta.xml',
    '/p/package.xml',
    '/p/a.agent',
    '/p/x.customThing-meta.xml',
    '/p/Tax_Rate.US_CA.md-meta.xml.bak',
    '/p/Tax_Rate.US_CA.md-meta.xml~',
    '/p/Tax_Rate.US_CA.md-meta.xml.json',
    '/p/notes.md',
    '/p/role-meta.xml',
  ])('does not handle %s', (file) => {
    expect(viz.canHandle(file)).toBe(false);
  });

  it('has a priority of 10', () => {
    expect(viz.getMetadataPluginInfo().priority).toBe(10);
  });

  it('claims exactly 26 unique patterns, each a -meta.xml suffix', () => {
    const patterns = viz.getMetadataPluginInfo().filePatterns;
    expect(patterns).toHaveLength(26);
    expect(new Set(patterns).size).toBe(26);
    expect(patterns.every((p) => /^\.[A-Za-z]+-meta\.xml$/.test(p))).toBe(true);
  });

  it('claims no pattern owned by another plugin', () => {
    const patterns = viz.getMetadataPluginInfo().filePatterns;
    for (const owned of [
      '.flow-meta.xml',
      '.object-meta.xml',
      '.field-meta.xml',
      '.permissionset-meta.xml',
    ]) {
      expect(patterns).not.toContain(owned);
    }
  });

  it('initializes the parser and disposes without throwing', async () => {
    const logger = { info: jest.fn(), createChild: jest.fn() };
    logger.createChild.mockReturnValue(logger);
    const setPlatformContext = jest.spyOn(
      viz.parser as unknown as { setPlatformContext(c: unknown): void },
      'setPlatformContext'
    );
    await viz.initialize({
      logger,
      telemetry: { createChild: jest.fn() },
    } as never);
    expect(setPlatformContext).toHaveBeenCalledTimes(1);
    expect(() => viz.dispose?.()).not.toThrow();
  });
});
