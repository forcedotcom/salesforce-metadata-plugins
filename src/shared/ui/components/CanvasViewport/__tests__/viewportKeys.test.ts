/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { resolveKeyAction } from '../viewportKeys.js';

/**
 * Unit coverage for the viewport's pure keyboard-intent resolver. The component
 * uses this to decide whether a key is the viewport's (and should pan/zoom/fit
 * + preventDefault) or the host's (and should be left alone). The correctness
 * rule under test: a Ctrl/Cmd/Alt combo is NEVER the viewport's, so the browser
 * / webview keeps its own zoom (Cmd/Ctrl +/-/0) and history nav (Alt+Arrow).
 */
describe('resolveKeyAction', () => {
  const NONE = { shiftKey: false, ctrlKey: false, metaKey: false, altKey: false };

  describe('no-modifier keys the viewport owns', () => {
    it('maps arrows to pan with the original sign convention', () => {
      expect(resolveKeyAction('ArrowUp', NONE)).toEqual({
        type: 'pan',
        axis: 'y',
        direction: 1,
        coarse: false,
      });
      expect(resolveKeyAction('ArrowDown', NONE)).toEqual({
        type: 'pan',
        axis: 'y',
        direction: -1,
        coarse: false,
      });
      expect(resolveKeyAction('ArrowLeft', NONE)).toEqual({
        type: 'pan',
        axis: 'x',
        direction: 1,
        coarse: false,
      });
      expect(resolveKeyAction('ArrowRight', NONE)).toEqual({
        type: 'pan',
        axis: 'x',
        direction: -1,
        coarse: false,
      });
    });

    it('maps +/= and -/_ to zoom, and 0 to fit', () => {
      expect(resolveKeyAction('+', NONE)).toEqual({ type: 'zoom', direction: 1 });
      expect(resolveKeyAction('=', NONE)).toEqual({ type: 'zoom', direction: 1 });
      expect(resolveKeyAction('-', NONE)).toEqual({ type: 'zoom', direction: -1 });
      expect(resolveKeyAction('_', NONE)).toEqual({ type: 'zoom', direction: -1 });
      expect(resolveKeyAction('0', NONE)).toEqual({ type: 'fit' });
    });

    it('returns null for unmapped keys', () => {
      expect(resolveKeyAction('a', NONE)).toBeNull();
      expect(resolveKeyAction('Enter', NONE)).toBeNull();
      expect(resolveKeyAction('Tab', NONE)).toBeNull();
    });
  });

  describe('Shift is the viewport coarse-pan modifier (not host-owned)', () => {
    it('sets coarse on arrows and still handles zoom/fit', () => {
      expect(resolveKeyAction('ArrowUp', { ...NONE, shiftKey: true })).toEqual({
        type: 'pan',
        axis: 'y',
        direction: 1,
        coarse: true,
      });
      // Shift+'+'/'0' still resolve (the key itself typically needs Shift on many layouts).
      expect(resolveKeyAction('+', { ...NONE, shiftKey: true })).toEqual({
        type: 'zoom',
        direction: 1,
      });
      expect(resolveKeyAction('0', { ...NONE, shiftKey: true })).toEqual({ type: 'fit' });
    });
  });

  describe('Ctrl/Cmd/Alt combos are left to the host (regression: do not hijack webview zoom)', () => {
    for (const mod of ['ctrlKey', 'metaKey', 'altKey'] as const) {
      it(`returns null for every viewport key when ${mod} is held`, () => {
        for (const key of [
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          '+',
          '=',
          '-',
          '_',
          '0',
        ]) {
          expect(resolveKeyAction(key, { ...NONE, [mod]: true })).toBeNull();
        }
      });
    }

    it('returns null even when Shift is also held (Cmd+Shift+key stays the host’s)', () => {
      expect(
        resolveKeyAction('+', { shiftKey: true, metaKey: true, ctrlKey: false, altKey: false })
      ).toBeNull();
      expect(
        resolveKeyAction('ArrowLeft', {
          shiftKey: true,
          altKey: true,
          ctrlKey: false,
          metaKey: false,
        })
      ).toBeNull();
    });
  });
});
