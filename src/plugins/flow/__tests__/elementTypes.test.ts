/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  ELEMENT_TYPES,
  refineActionKind,
  refineCollectionProcessorKind,
  resolveKind,
} from '../parser/elementTypes';

describe('ELEMENT_TYPES', () => {
  it('has unique tags — each Flow XML container is mapped exactly once', () => {
    const tags = ELEMENT_TYPES.map((e) => e.tag);
    expect(new Set(tags).size).toBe(tags.length);
  });
});

describe('refineActionKind', () => {
  it.each([
    ['apex', 'apexAction'],
    ['emailSimple', 'emailAction'],
    ['emailAlert', 'emailAction'],
    ['externalService_x', 'externalCallout'],
    ['httpCallout', 'externalCallout'],
    ['routeWork', 'routeWork'],
    ['addScreenPop', 'addScreenPop'],
    ['addSkillRequirement', 'addSkillRequirement'],
    ['skillsBasedRouting', 'addSkillRequirement'],
    ['checkAvailability', 'checkAvailability'],
    ['checkRoutingAvailability', 'checkAvailability'],
    ['lightningSchedulerBookAppt', 'checkAvailability'],
    ['setScreenComponentProperty', 'setScreenProperty'],
  ])('maps actionType=%s → %s', (actionType, expected) => {
    expect(refineActionKind({ actionType })).toBe(expected);
  });

  it('returns undefined for unknown / missing actionType', () => {
    expect(refineActionKind({})).toBeUndefined();
    expect(refineActionKind({ actionType: 'unknownFoo' })).toBeUndefined();
  });
});

describe('refineCollectionProcessorKind', () => {
  it('splits Sort out of the generic collection processor', () => {
    expect(
      refineCollectionProcessorKind({ collectionProcessorType: 'SortCollectionProcessor' })
    ).toBe('collectionSort');
  });

  it('leaves Filter (the base) unrefined', () => {
    expect(
      refineCollectionProcessorKind({ collectionProcessorType: 'FilterCollectionProcessor' })
    ).toBeUndefined();
  });
});

describe('resolveKind', () => {
  it('refines action kinds based on actionType', () => {
    expect(resolveKind('action', { actionType: 'apex' })).toBe('apexAction');
  });

  it('refines collectionProcessor kinds', () => {
    expect(
      resolveKind('collectionProcessor', { collectionProcessorType: 'SortCollectionProcessor' })
    ).toBe('collectionSort');
  });

  it('leaves unrelated kinds untouched', () => {
    expect(resolveKind('screen', {})).toBe('screen');
    expect(resolveKind('recordCreate', {})).toBe('recordCreate');
  });

  it('falls back to the base kind when no refinement matches', () => {
    expect(resolveKind('action', { actionType: 'nothingSpecial' })).toBe('action');
  });
});
