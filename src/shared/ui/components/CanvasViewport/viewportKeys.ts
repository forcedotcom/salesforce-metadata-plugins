/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Pure keyboard-intent resolver for the shared {@link CanvasViewport}. Split out
 * from the component so the modifier policy and key map are unit-testable
 * without rendering (the Jest env is node, no DOM).
 *
 * The one rule that matters for correctness: the viewport must NOT swallow a
 * key the host owns. Arrow keys and +/-/0 are only ours when pressed with no
 * Ctrl/Cmd/Alt modifier — so Cmd/Ctrl +/-/0 still reaches the browser/webview
 * as zoom, and Alt+Arrow still reaches the host (history / word nav). Shift is
 * ours: it is the coarse-pan step. When this returns `null` the component
 * returns early WITHOUT preventDefault, leaving the key to the host.
 */

/** The modifier flags we read off a keyboard event (subset of KeyboardEvent). */
export interface KeyModifiers {
  shiftKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}

/**
 * A resolved viewport intent. `pan` carries a direction per axis (the component
 * multiplies by the pixel step, tripled when `coarse`); `zoom` carries a
 * direction (the component applies the ±0.1 pill step about the viewport
 * center); `fit` resets to the fit-to-view transform.
 */
export type ViewportKeyAction =
  | { type: 'pan'; axis: 'x' | 'y'; direction: 1 | -1; coarse: boolean }
  | { type: 'zoom'; direction: 1 | -1 }
  | { type: 'fit' };

/**
 * Map a key + modifiers to a viewport action, or `null` when the viewport
 * should not handle the key (a host-owned modifier combo, or an unmapped key).
 * Pan directions match the component's original sign convention: ArrowUp/Left
 * add to pan.y/pan.x, ArrowDown/Right subtract.
 */
export function resolveKeyAction(key: string, mods: KeyModifiers): ViewportKeyAction | null {
  // Never capture host shortcuts. Cmd/Ctrl +/-/0 is browser/webview zoom and
  // Alt+Arrow is host navigation; only Shift (coarse pan) is ours.
  if (mods.ctrlKey || mods.metaKey || mods.altKey) return null;
  const coarse = Boolean(mods.shiftKey);
  switch (key) {
    case 'ArrowUp':
      return { type: 'pan', axis: 'y', direction: 1, coarse };
    case 'ArrowDown':
      return { type: 'pan', axis: 'y', direction: -1, coarse };
    case 'ArrowLeft':
      return { type: 'pan', axis: 'x', direction: 1, coarse };
    case 'ArrowRight':
      return { type: 'pan', axis: 'x', direction: -1, coarse };
    case '+':
    case '=':
      return { type: 'zoom', direction: 1 };
    case '-':
    case '_':
      return { type: 'zoom', direction: -1 };
    case '0':
      return { type: 'fit' };
    default:
      return null;
  }
}
