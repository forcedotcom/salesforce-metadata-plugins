/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import {
  clampZoom,
  fitZoom,
  resolveKeyAction,
  wheelDeltaToPixels,
  KEY_PAN_STEP,
  KEY_PAN_STEP_LARGE,
  KEY_ZOOM_STEP,
} from '../viewportTheme.js';

describe('clampZoom', () => {
  it('passes a value already inside the range through unchanged', () => {
    expect(clampZoom(1)).toBe(1);
    expect(clampZoom(0.5)).toBe(0.5);
  });

  it('clamps to the 0.05 floor and the 2.5 ceiling', () => {
    expect(clampZoom(0)).toBe(0.05);
    expect(clampZoom(-3)).toBe(0.05);
    expect(clampZoom(10)).toBe(2.5);
  });

  it('keeps the exact bounds', () => {
    expect(clampZoom(0.05)).toBe(0.05);
    expect(clampZoom(2.5)).toBe(2.5);
  });
});

describe('fitZoom', () => {
  it('caps at 1x so content smaller than the viewport is never magnified', () => {
    expect(fitZoom({ width: 500, height: 500 }, { width: 100, height: 100 })).toBe(1);
  });

  it('shrinks content larger than the viewport to fit, minus the padding', () => {
    // zx = zy = (500 - 48) / 1000 = 0.452
    expect(fitZoom({ width: 500, height: 500 }, { width: 1000, height: 1000 })).toBeCloseTo(0.452);
  });

  it('picks the tighter of the two axes', () => {
    // width is the constraint: (500 - 48) / 2000 = 0.226 < (500 - 48) / 400
    expect(fitZoom({ width: 500, height: 500 }, { width: 2000, height: 400 })).toBeCloseTo(0.226);
  });

  it('respects the clampZoom floor for enormous content', () => {
    expect(fitZoom({ width: 500, height: 500 }, { width: 100000, height: 100000 })).toBe(0.05);
  });

  it('returns 1 when the viewport or content size is not known yet', () => {
    expect(fitZoom({ width: 0, height: 0 }, { width: 1000, height: 1000 })).toBe(1);
    expect(fitZoom({ width: 500, height: 500 }, { width: 0, height: 0 })).toBe(1);
  });

  it('honours a custom pad', () => {
    expect(fitZoom({ width: 500, height: 500 }, { width: 1000, height: 1000 }, 0)).toBe(0.5);
  });
});

describe('resolveKeyAction', () => {
  it('maps arrow keys to pans (Right/Down negative so content follows)', () => {
    expect(resolveKeyAction('ArrowLeft', false)).toEqual({ type: 'pan', dx: KEY_PAN_STEP, dy: 0 });
    expect(resolveKeyAction('ArrowRight', false)).toEqual({
      type: 'pan',
      dx: -KEY_PAN_STEP,
      dy: 0,
    });
    expect(resolveKeyAction('ArrowUp', false)).toEqual({ type: 'pan', dx: 0, dy: KEY_PAN_STEP });
    expect(resolveKeyAction('ArrowDown', false)).toEqual({ type: 'pan', dx: 0, dy: -KEY_PAN_STEP });
  });

  it('takes the larger stride when Shift is held', () => {
    expect(resolveKeyAction('ArrowLeft', true)).toEqual({
      type: 'pan',
      dx: KEY_PAN_STEP_LARGE,
      dy: 0,
    });
    expect(KEY_PAN_STEP_LARGE).toBeGreaterThan(KEY_PAN_STEP);
  });

  it('maps +/= to zoom in and -/_ to zoom out', () => {
    expect(resolveKeyAction('+', false)).toEqual({ type: 'zoom', delta: KEY_ZOOM_STEP });
    expect(resolveKeyAction('=', false)).toEqual({ type: 'zoom', delta: KEY_ZOOM_STEP });
    expect(resolveKeyAction('-', false)).toEqual({ type: 'zoom', delta: -KEY_ZOOM_STEP });
    expect(resolveKeyAction('_', false)).toEqual({ type: 'zoom', delta: -KEY_ZOOM_STEP });
  });

  it('maps 0 to reset', () => {
    expect(resolveKeyAction('0', false)).toEqual({ type: 'reset' });
  });

  it('ignores any other key', () => {
    expect(resolveKeyAction('a', false)).toBeNull();
    expect(resolveKeyAction('Enter', true)).toBeNull();
    expect(resolveKeyAction('Tab', false)).toBeNull();
  });
});

describe('wheelDeltaToPixels', () => {
  it('passes pixel-mode deltas through unchanged', () => {
    expect(wheelDeltaToPixels(42, 0, 800)).toBe(42);
    expect(wheelDeltaToPixels(-7.5, 0, 800)).toBe(-7.5);
  });

  it('scales line-mode notches to a nominal line height', () => {
    expect(wheelDeltaToPixels(3, 1, 800)).toBe(48); // 3 * 16
    expect(wheelDeltaToPixels(-1, 1, 800)).toBe(-16);
  });

  it('scales page-mode deltas by the viewport extent on that axis', () => {
    expect(wheelDeltaToPixels(1, 2, 800)).toBe(800);
    expect(wheelDeltaToPixels(-2, 2, 500)).toBe(-1000);
  });
});
