/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  humanizeProcessType,
  readCanvasMode,
  readStartConfig,
  startDetails,
} from '../parser/startConfig';

describe('humanizeProcessType', () => {
  it('maps well-known process types', () => {
    expect(humanizeProcessType('Flow')).toBe('Screen Flow');
    expect(humanizeProcessType('AutoLaunchedFlow')).toBe('Autolaunched Flow');
    expect(humanizeProcessType('Orchestrator')).toBe('Orchestration');
  });

  it('splits CamelCase for unknown types', () => {
    expect(humanizeProcessType('CustomEvent')).toBe('Custom Event');
    expect(humanizeProcessType('MyThreeWord')).toBe('My Three Word');
  });
});

describe('readCanvasMode', () => {
  it('reads AUTO_LAYOUT_CANVAS from processMetadataValues', () => {
    const flow = {
      processMetadataValues: [{ name: 'CanvasMode', value: { stringValue: 'AUTO_LAYOUT_CANVAS' } }],
    };
    expect(readCanvasMode(flow)).toBe('AUTO_LAYOUT_CANVAS');
  });

  it('reads FREE_FORM_CANVAS from processMetadataValues', () => {
    const flow = {
      processMetadataValues: [{ name: 'CanvasMode', value: { stringValue: 'FREE_FORM_CANVAS' } }],
    };
    expect(readCanvasMode(flow)).toBe('FREE_FORM_CANVAS');
  });

  it('returns undefined when the entry is missing or unrecognized', () => {
    expect(readCanvasMode({})).toBeUndefined();
    expect(
      readCanvasMode({
        processMetadataValues: [{ name: 'OtherKey', value: { stringValue: 'x' } }],
      })
    ).toBeUndefined();
    expect(
      readCanvasMode({
        processMetadataValues: [{ name: 'CanvasMode', value: { stringValue: 'UNKNOWN_MODE' } }],
      })
    ).toBeUndefined();
  });
});

describe('readStartConfig', () => {
  it('returns an empty filters config when no start element is present', () => {
    expect(readStartConfig(undefined)).toEqual({ filters: [] });
  });

  it('reads trigger, object, and filters', () => {
    const cfg = readStartConfig({
      triggerType: 'RecordAfterSave',
      object: 'Account',
      recordTriggerType: 'Create',
      filterLogic: 'and',
      filters: [{ field: 'Industry', operator: 'EqualTo', value: { stringValue: 'Tech' } }],
    });
    expect(cfg.triggerType).toBe('RecordAfterSave');
    expect(cfg.object).toBe('Account');
    expect(cfg.recordTriggerType).toBe('Create');
    expect(cfg.filterLogic).toBe('and');
    expect(cfg.filters).toEqual([{ label: 'Industry', value: 'EqualTo Tech' }]);
  });

  it('reads schedule frequency / start date+time', () => {
    const cfg = readStartConfig({
      schedule: {
        frequency: 'Daily',
        startDate: '2026-01-01',
        startTime: '09:00:00.000Z',
      },
    });
    expect(cfg.schedule).toEqual({
      frequency: 'Daily',
      startDate: '2026-01-01',
      startTime: '09:00:00.000Z',
    });
  });

  it('drops filter rows missing a field name', () => {
    const cfg = readStartConfig({
      filters: [{ operator: 'EqualTo', value: { stringValue: 'X' } }],
    });
    expect(cfg.filters).toEqual([]);
  });
});

describe('startDetails', () => {
  it('renders a trigger group for record-triggered flows', () => {
    const groups = startDetails('AutoLaunchedFlow', {
      triggerType: 'RecordAfterSave',
      object: 'Account',
      recordTriggerType: 'Create',
      filters: [],
    });
    expect(groups[0].title).toBe('Start Configuration');
    const rows = groups[0].rows ?? [];
    expect(rows).toEqual(
      expect.arrayContaining([
        { label: 'Flow Type', value: 'Autolaunched Flow' },
        { label: 'Trigger', value: 'RecordAfterSave' },
        { label: 'Object', value: 'Account' },
        { label: 'Triggered When', value: 'Create' },
      ])
    );
  });

  it('renders entry conditions group when filters present', () => {
    const groups = startDetails('Flow', {
      triggerType: 'RecordAfterSave',
      filterLogic: 'and',
      filters: [{ label: 'Industry', value: 'EqualTo Tech' }],
    });
    const entry = groups.find((g) => g.title === 'Entry Conditions');
    expect(entry).toBeDefined();
    expect(entry!.rows).toEqual(
      expect.arrayContaining([
        { label: 'Condition Requirements', value: 'and' },
        { label: 'Industry', value: 'EqualTo Tech' },
      ])
    );
  });

  it('still lists the Flow Type row for launched-only flows (no trigger metadata)', () => {
    const groups = startDetails('Flow', { filters: [] });
    expect(groups[0].rows).toEqual([{ label: 'Flow Type', value: 'Screen Flow' }]);
    // No entry-conditions group when there are no filters.
    expect(groups.length).toBe(1);
  });

  it('adds a "no trigger" note only when processType is absent and no trigger data', () => {
    const groups = startDetails(undefined, { filters: [] });
    expect(groups[0].rows).toEqual([]);
    expect(groups[0].note).toMatch(/no trigger/i);
  });
});
