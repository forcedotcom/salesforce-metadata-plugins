/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Design tokens used by the shared {@link CanvasViewport} chrome (grid
 * background + zoom controls). This is the minimal subset of the repo's
 * `--mv-*` design-system tokens the viewport paints with. Each resolves to the
 * `--mv-*` token if a plugin defines it, else the matching `--vscode-*` theme
 * variable (so the chrome tracks the active VS Code theme — light or dark — the
 * same way the flowintent chrome does), with a final Dark+ literal for hosts
 * that expose neither. Kept standalone (rather than importing a plugin's full
 * token table) so the viewport stays plugin-agnostic and reusable by any canvas
 * plugin.
 */
export const VIEWPORT_TOKENS = {
  // Surfaces
  canvasBg: 'var(--mv-canvas-bg, var(--vscode-editor-background, #1e1e1e))',
  panelBg: 'var(--mv-panel-bg, var(--vscode-editorWidget-background, #252526))',
  // No `--vscode-*` box-shadow token exists, so this stays a literal.
  panelShadow: 'var(--mv-panel-shadow, 0 4px 16px rgba(0, 0, 0, 0.16))',

  // Borders / dividers
  borderDefault:
    'var(--mv-border-default, var(--vscode-editorWidget-border, var(--vscode-widget-border, #454545)))',

  // Text
  textPrimary: 'var(--mv-text-primary, var(--vscode-foreground, #cccccc))',
  textSecondary: 'var(--mv-text-secondary, var(--vscode-descriptionForeground, #999999))',

  // Interactive
  interactivePrimary: 'var(--mv-interactive-primary, var(--vscode-focusBorder, #3794ff))',

  // Grid background dots — a deliberately theme-invariant mid-gray at low alpha.
  // Mid-gray reads as a faint dot on both light and dark surfaces, so it needs
  // no theme token: the `--mv-canvas-grid` / VS Code ruler bridge resolves to an
  // often-unset token that falls through to bright near-white on dark themes.
  dotsColor: 'rgba(120, 120, 130, 0.35)',

  // Typography (theme-invariant)
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',

  // Radii (theme-invariant, must stay numeric for React style props)
  radiusMd: 4,
  radiusLg: 8,
};

/** A width/height pair in CSS pixels. */
export interface ViewportSize {
  width: number;
  height: number;
}

/** A pan offset (CSS pixels) applied before the zoom scale. */
export interface PanOffset {
  x: number;
  y: number;
}

/** Pan step (CSS px) for an arrow-key press; Shift takes the larger stride. */
export const KEY_PAN_STEP = 48;
export const KEY_PAN_STEP_LARGE = 160;
/** Additive zoom delta for a `+`/`-` key press. */
export const KEY_ZOOM_STEP = 0.1;

/**
 * The viewport action a keypress maps to, or null for keys the viewport ignores.
 * Pan deltas are in CSS pixels (Right/Down are negative so content moves the
 * natural way); `zoom.delta` feeds {@link clampZoom}; `reset` fits to view.
 */
export type ViewportKeyAction =
  | { type: 'pan'; dx: number; dy: number }
  | { type: 'zoom'; delta: number }
  | { type: 'reset' };

/**
 * Pure keyboard map for the viewport (WCAG 2.1.1): arrows pan, `+`/`=` and
 * `-`/`_` zoom, `0` fits to view. Returns null for any other key. Extracted so
 * the interaction logic is unit-testable without a DOM; the component just
 * dispatches the returned action.
 */
export function resolveKeyAction(key: string, shiftKey: boolean): ViewportKeyAction | null {
  const step = shiftKey ? KEY_PAN_STEP_LARGE : KEY_PAN_STEP;
  switch (key) {
    case 'ArrowLeft':
      return { type: 'pan', dx: step, dy: 0 };
    case 'ArrowRight':
      return { type: 'pan', dx: -step, dy: 0 };
    case 'ArrowUp':
      return { type: 'pan', dx: 0, dy: step };
    case 'ArrowDown':
      return { type: 'pan', dx: 0, dy: -step };
    case '+':
    case '=':
      return { type: 'zoom', delta: KEY_ZOOM_STEP };
    case '-':
    case '_':
      return { type: 'zoom', delta: -KEY_ZOOM_STEP };
    case '0':
      return { type: 'reset' };
    default:
      return null;
  }
}

/** WheelEvent.deltaMode values (not all browsers expose the DOM constants). */
const DOM_DELTA_LINE = 1;
const DOM_DELTA_PAGE = 2;
/** Nominal line height (CSS px) for a line-mode wheel notch. */
const WHEEL_LINE_HEIGHT = 16;

/**
 * Normalise a wheel delta to CSS pixels. Line-mode mice (`deltaMode === 1`)
 * report tiny integer deltas; page-mode (`2`) reports whole pages. Without this
 * a line-mode notch pans only a pixel or two. Pure so it can be unit-tested.
 *
 * @param delta    raw `event.deltaX` / `event.deltaY`
 * @param deltaMode `event.deltaMode` (0 = pixel, 1 = line, 2 = page)
 * @param pageExtent viewport length on this axis, used for page-mode deltas
 */
export function wheelDeltaToPixels(delta: number, deltaMode: number, pageExtent: number): number {
  if (deltaMode === DOM_DELTA_LINE) {
    return delta * WHEEL_LINE_HEIGHT;
  }
  if (deltaMode === DOM_DELTA_PAGE) {
    return delta * pageExtent;
  }
  return delta;
}

/**
 * Clamp a zoom factor to the viewport's supported range. The floor is very low
 * so wide/tall diagrams (deeply-nested decisions, hundreds of elements) can
 * shrink enough to fit the entire canvas on screen at initial load.
 */
export function clampZoom(z: number): number {
  return Math.min(2.5, Math.max(0.05, z));
}

/**
 * Pick the zoom that fits the whole content box inside the viewport, capped at
 * 1× so small flows aren't magnified. Returns 1 when the viewport or content
 * size isn't known yet (avoids an initial jitter). `pad` reserves room for the
 * toolbar / zoom pill. Pure — the component feeds it measured DOM/content dims.
 */
export function fitZoom(viewport: ViewportSize, content: ViewportSize, pad = 48): number {
  if (viewport.width <= 0 || viewport.height <= 0 || !content.width || !content.height) {
    return 1;
  }
  const zx = (viewport.width - pad) / content.width;
  const zy = (viewport.height - pad) / content.height;
  return clampZoom(Math.min(1, zx, zy));
}

/**
 * Clamp one axis of the pan so the scaled content can never be dragged fully
 * off-screen. The content edge can travel until it meets the opposite viewport
 * edge, plus a small overscroll margin for comfort. The margin is capped at half
 * the on-screen content size so it can never exceed what's visible: when the
 * flow is zoomed far down a flat 120 px margin would be larger than the content
 * itself and could carry it fully off-screen. Tying the cap to `scaled` keeps at
 * least half the flow visible at any zoom; for larger content the 120 /
 * 40%-viewport caps still dominate, so normal zoomed-in panning is unchanged.
 *
 * @param val   candidate pan offset for this axis
 * @param vp    viewport length on this axis
 * @param content raw (unscaled) content length on this axis
 * @param zoom  active zoom factor
 */
export function clampAxis(val: number, vp: number, content: number, zoom: number): number {
  const scaled = content * zoom;
  const margin = Math.min(120, vp * 0.4, scaled * 0.5);
  // The two pan values that sit the content flush against each viewport edge;
  // min/max makes this correct whether content is larger or smaller than the
  // viewport. The margin loosens both ends by the same overscroll.
  const lo = Math.min(0, vp - scaled);
  const hi = Math.max(0, vp - scaled);
  return Math.max(lo - margin, Math.min(hi + margin, val));
}

/**
 * Clamp a pan vector against the viewport, content box and zoom so the content
 * can never be lost off-screen (see {@link clampAxis}). Pure: the component
 * supplies the measured viewport rect and content dimensions.
 */
export function clampPan(
  pan: PanOffset,
  viewport: ViewportSize,
  content: ViewportSize,
  zoom: number
): PanOffset {
  return {
    x: clampAxis(pan.x, viewport.width, content.width, zoom),
    y: clampAxis(pan.y, viewport.height, content.height, zoom),
  };
}
