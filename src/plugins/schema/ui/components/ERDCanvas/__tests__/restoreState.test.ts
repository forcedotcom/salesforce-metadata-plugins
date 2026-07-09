/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Regression tests for the data-fingerprint restore logic in ERDCanvas.
 *
 * Background: viewport / position persistence (added so the visualization
 * survives VS Code theme reloads) was originally applied unconditionally on
 * every mount. That caused stale positions and zoom from one .object-meta.xml
 * to leak into the next when the user switched files (W-22198272). The fix
 * compares a per-model fingerprint before applying the saved state.
 *
 * These tests pin down the contract so the regression cannot reappear.
 */
import {
  computeFingerprint,
  resolveInitialRestore,
  type PersistedViewState,
} from '../restoreState';
import type { SchemaERDData } from '../../../../types/SchemaERDData';

function makeData(...apiNames: string[]): SchemaERDData {
  return {
    objects: apiNames.map((apiName) => ({
      apiName,
      label: apiName,
      type: 'custom' as const,
      nameFieldType: 'Text' as const,
      fields: [],
    })),
    relationships: [],
    metadata: {
      objectCount: apiNames.length,
      relationshipCount: 0,
      objectsRoot: '',
      parsedAt: '',
    },
  };
}

describe('computeFingerprint', () => {
  it('returns the sorted, comma-joined apiName list', () => {
    expect(computeFingerprint(makeData('Account', 'Contact', 'Opportunity'))).toBe(
      'Account,Contact,Opportunity'
    );
  });

  it('is order-independent so re-ordered objects produce the same fingerprint', () => {
    const a = computeFingerprint(makeData('B__c', 'A__c', 'C__c'));
    const b = computeFingerprint(makeData('C__c', 'B__c', 'A__c'));
    expect(a).toBe(b);
  });

  it('produces different fingerprints for different models (this guards the regression)', () => {
    const single = computeFingerprint(makeData('Account__c'));
    const multi = computeFingerprint(makeData('Account__c', 'Contact__c'));
    expect(single).not.toBe(multi);
  });

  it('returns an empty string for an empty model', () => {
    expect(computeFingerprint(makeData())).toBe('');
  });
});

describe('resolveInitialRestore', () => {
  const samePosCache = { Account__c: { x: 100, y: 200, zIndex: 10 } };
  const sampleViewport = { x: 50, y: 60, zoom: 1.5 };

  it('returns the live cache (no seed) when the live fingerprint matches', () => {
    const result = resolveInitialRestore(
      'Account__c',
      'Account__c', // current matches
      true,
      sampleViewport,
      undefined
    );

    expect(result.seed).toBeUndefined();
    expect(result.viewport).toEqual(sampleViewport);
    expect(result.hasLayout).toBe(true);
  });

  it('applies a fingerprint-matched PENDING_RESTORE on first mount (theme-change path)', () => {
    const restore: PersistedViewState = {
      fingerprint: 'Account__c',
      positionCache: samePosCache,
      viewport: sampleViewport,
    };

    const result = resolveInitialRestore(
      'Account__c',
      '', // no live cache
      false,
      undefined,
      restore
    );

    expect(result.hasLayout).toBe(true);
    expect(result.viewport).toEqual(sampleViewport);
    expect(result.seed).toBeDefined();
    expect(result.seed!.get('Account__c')).toEqual({ x: 100, y: 200, zIndex: 10 });
  });

  it('REGRESSION: discards PENDING_RESTORE when its fingerprint is for a different model', () => {
    // This is the original bug. User had Account__c open at 200% zoom, then
    // switched to a multi-object model. Without the fingerprint guard, the
    // single-object position cache + 200% zoom would leak into the new model
    // and pile every node on top of Account__c's saved position.
    const restore: PersistedViewState = {
      fingerprint: 'Account__c',
      positionCache: samePosCache,
      viewport: sampleViewport,
    };

    const result = resolveInitialRestore(
      'Contact__c,Order__c', // different incoming model
      '',
      false,
      undefined,
      restore
    );

    expect(result.hasLayout).toBe(false);
    expect(result.viewport).toBeUndefined();
    expect(result.seed).toBeDefined();
    expect(result.seed!.size).toBe(0);
  });

  it('REGRESSION: ignores stale SAVED_VIEWPORT from a previous model', () => {
    // The complement of the above: when the live module fingerprint is from
    // an earlier model, we must NOT pass its viewport through. The component
    // is about to re-init for a new model, so any stale viewport would
    // reproduce the wrong-zoom symptom.
    const result = resolveInitialRestore(
      'Account__c',
      'Contact__c,Order__c', // stale live fingerprint
      true,
      sampleViewport, // stale viewport
      undefined
    );

    expect(result.hasLayout).toBe(false);
    expect(result.viewport).toBeUndefined();
    expect(result.seed!.size).toBe(0);
  });

  it('falls through to a fresh layout when PENDING_RESTORE is missing for a new model', () => {
    const result = resolveInitialRestore('Account__c', '', false, undefined, undefined);
    expect(result.hasLayout).toBe(false);
    expect(result.viewport).toBeUndefined();
    expect(result.seed!.size).toBe(0);
  });

  it('does not throw and falls through cleanly when positionCache is malformed', () => {
    // A poisoned getter on positionCache. Without the try/catch, this would
    // throw mid-iteration -- and in the original (render-body mutation) design
    // would leave module state half-cleared and trigger an infinite loop.
    const poisoned: PersistedViewState = {
      fingerprint: 'Account__c',
      positionCache: new Proxy(
        {},
        {
          ownKeys() {
            throw new Error('boom');
          },
        }
      ) as any,
    };

    expect(() => resolveInitialRestore('Account__c', '', false, undefined, poisoned)).not.toThrow();

    const result = resolveInitialRestore('Account__c', '', false, undefined, poisoned);
    expect(result.hasLayout).toBe(false);
    expect(result.seed!.size).toBe(0);
  });

  it('treats a missing positionCache field as an empty cache', () => {
    const restore = {
      fingerprint: 'Account__c',
      // positionCache intentionally absent
    } as unknown as PersistedViewState;

    const result = resolveInitialRestore('Account__c', '', false, undefined, restore);
    expect(result.hasLayout).toBe(true);
    expect(result.seed!.size).toBe(0);
  });

  it('is pure: does not mutate the input PENDING_RESTORE', () => {
    const restore: PersistedViewState = {
      fingerprint: 'Account__c',
      positionCache: { Account__c: { x: 1, y: 2, zIndex: 3 } },
      viewport: { x: 0, y: 0, zoom: 1 },
    };
    const snapshot = JSON.parse(JSON.stringify(restore));

    resolveInitialRestore('Account__c', '', false, undefined, restore);
    resolveInitialRestore('Other__c', '', false, undefined, restore);

    expect(restore).toEqual(snapshot);
  });
});
