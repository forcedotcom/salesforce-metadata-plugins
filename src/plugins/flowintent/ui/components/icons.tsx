import React from 'react';
import type { IntentNodeType } from '../../types/index.js';

/**
 * Node-type glyphs.
 *
 * These are ORIGINAL, first-party geometric marks authored for this plugin —
 * NOT the CC BY-ND icon set the soma prototype vendored. The CC BY-ND 4.0
 * "NoDerivatives" term forbids distributing a recolored/transformed copy, and
 * shipping the plugin (VSIX / npm) counts as distribution, so re-vendoring +
 * recoloring those icons to `currentColor` was a licensing risk. Each glyph
 * below is a trivial primitive (triangle, square, diamond, circular arrow,
 * ring) drawn from scratch, sized to a 24×24 viewBox, filled with
 * `currentColor` so the container's color drives it.
 *
 * The glyph is intentionally decorative: it repeats information already
 * conveyed by the container's `aria-label` ("{Type} step"), so the <svg> is
 * marked `aria-hidden` and the accessible name lives on the container (see
 * NodeCard). This is the fix for the PR#45 a11y BLOCKER, where node type was
 * conveyed by icon + color ALONE with no text alternative.
 */

type GlyphProps = { type: IntentNodeType };

const PATHS: Record<IntentNodeType, React.ReactNode> = {
  // Start — a "play"/entry triangle pointing right.
  start: <path d="M8 5.5 L18 12 L8 18.5 Z" />,
  // Process — a rounded square (a step / action box).
  process: <rect x="5.5" y="5.5" width="13" height="13" rx="2.5" />,
  // Decision — a diamond (branch point).
  decision: <path d="M12 4 L20 12 L12 20 L4 12 Z" />,
  // Loop — a circular arrow (repeat).
  loop: (
    <>
      <path
        d="M6 12 a6 6 0 1 1 2.2 4.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path d="M5 15.5 L6.4 11.2 L10.2 13 Z" />
    </>
  ),
  // End — a ring (terminal / stop).
  end: (
    <>
      <circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
};

/**
 * Render the decorative glyph for a node type. Returns an `aria-hidden` <svg>
 * filled with `currentColor`; the accessible name is supplied by the parent
 * container's `aria-label`.
 */
export function IconGlyph({ type }: GlyphProps): React.ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[type]}
    </svg>
  );
}
