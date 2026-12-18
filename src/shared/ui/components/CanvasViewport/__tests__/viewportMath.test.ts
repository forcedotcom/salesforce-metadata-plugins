/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { clampZoom } from '../viewportTheme.js';

/**
 * Unit coverage for the viewport's pure zoom maths. `clampZoom` is the one
 * piece of the shared CanvasViewport that is pure (no refs / DOM), so it is the
 * part that is unit-testable without rendering; fit-to-view, centering and
 * focal zoom read the live viewport rect and stay under the web-adapter e2e.
 *
 * The bounds (floor 0.05, ceiling 2.5) are the contract both consumers rely on:
 * the floor lets a very wide/tall diagram shrink enough to fit on load, and the
 * ceiling caps how far a user can zoom in. Every zoom path (the ± pill buttons,
 * modifier-wheel / pinch, and the initial fit) funnels through this function.
 */
describe('clampZoom', () => {
  const FLOOR = 0.05;
  const CEILING = 2.5;

  it('returns the value unchanged when it is inside the range', () => {
    expect(clampZoom(1)).toBe(1);
    expect(clampZoom(0.5)).toBe(0.5);
    expect(clampZoom(2)).toBe(2);
  });

  it('keeps the exact boundary values', () => {
    expect(clampZoom(FLOOR)).toBe(FLOOR);
    expect(clampZoom(CEILING)).toBe(CEILING);
  });

  it('clamps anything below the floor up to the floor', () => {
    expect(clampZoom(0.04)).toBe(FLOOR);
    expect(clampZoom(0)).toBe(FLOOR);
    expect(clampZoom(-3)).toBe(FLOOR);
  });

  it('clamps anything above the ceiling down to the ceiling', () => {
    expect(clampZoom(2.51)).toBe(CEILING);
    expect(clampZoom(10)).toBe(CEILING);
    expect(clampZoom(Number.POSITIVE_INFINITY)).toBe(CEILING);
  });

  it('saturates when the additive pill steps (±0.1) walk past a bound', () => {
    // Zooming out from the floor never drops below it...
    expect(clampZoom(FLOOR - 0.1)).toBe(FLOOR);
    // ...and zooming in from the ceiling never climbs above it.
    expect(clampZoom(CEILING + 0.1)).toBe(CEILING);
    // A representative in-range step is passed straight through.
    expect(clampZoom(1 + 0.1)).toBeCloseTo(1.1, 10);
  });
});
