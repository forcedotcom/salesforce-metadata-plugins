/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Design tokens used by the shared {@link CanvasViewport} chrome (grid
 * background + zoom controls). This is the minimal subset of the repo's
 * `--mv-*` design-system tokens the viewport paints with, each with a VS Code
 * Dark+ fallback after the comma so unthemed consumers still render correctly.
 * Kept standalone (rather than importing a plugin's full token table) so the
 * viewport stays plugin-agnostic and reusable by any canvas plugin.
 */
export const VIEWPORT_TOKENS = {
  // Surfaces
  canvasBg: 'var(--mv-canvas-bg, #1e1e1e)',
  panelBg: 'var(--mv-panel-bg, #252526)',
  panelShadow: 'var(--mv-panel-shadow, 0 4px 16px rgba(0, 0, 0, 0.16))',

  // Borders / dividers
  borderDefault: 'var(--mv-border-default, #454545)',

  // Text
  textPrimary: 'var(--mv-text-primary, #cccccc)',
  textSecondary: 'var(--mv-text-secondary, #999999)',

  // Interactive
  interactivePrimary: 'var(--mv-interactive-primary, #3794ff)',

  // Grid background dots — pinned to a subtle theme-invariant rgba so the dots
  // stay faint on every canvas (the `--mv-canvas-grid` bridge resolves to an
  // often-unset VS Code ruler token that falls through to bright near-white).
  dotsColor: 'rgba(120, 120, 130, 0.4)',

  // Typography (theme-invariant)
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',

  // Radii (theme-invariant, must stay numeric for React style props)
  radiusMd: 4,
  radiusLg: 8,
};

/**
 * Clamp a zoom factor to the viewport's supported range. The floor is very low
 * so wide/tall diagrams (deeply-nested decisions, hundreds of elements) can
 * shrink enough to fit the entire canvas on screen at initial load.
 */
export function clampZoom(z: number): number {
  return Math.min(2.5, Math.max(0.05, z));
}
