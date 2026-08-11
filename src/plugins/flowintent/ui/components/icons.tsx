import React from 'react';
import type { IntentNodeType } from '../../types/index.js';

/**
 * Node-type glyphs — the SLDS-family marks specified for this card before the
 * forcedotcom migration (start = play, process = flash/step, decision = filter,
 * loop = refresh, end = stop square).
 *
 * These reproduce the pre-migration glyph geometry inline as single `<path>`s
 * (no vendored asset files, no `?raw` / raw-SVG parsing — geometry only, so no
 * untrusted markup reaches the DOM). Each carries its native SLDS viewBox and
 * is filled with `currentColor` so the container's accent color drives it.
 *
 * Licensing note: the marks originate from SLDS, which Salesforce publishes to
 * *external* consumers under CC BY-ND 4.0. That NoDerivatives term binds
 * outside licensees redistributing SLDS; it does not constrain a first-party
 * Salesforce product shipping Salesforce's own design-system icons. (An earlier
 * migration pass took the conservative reading and substituted from-scratch
 * primitives; that is reversed here — see the forcedotcom-migration §R7 note.)
 *
 * The glyph is intentionally decorative: it repeats information already
 * conveyed by the container's `aria-label` ("{Type} step"), so the <svg> is
 * marked `aria-hidden` and the accessible name lives on the container (see
 * NodeCard). This is the fix for the PR#45 a11y BLOCKER, where node type was
 * conveyed by icon + color ALONE with no text alternative. The glyphs remain
 * distinct *shapes*, so WCAG SC 1.4.1 (Use of Color) still passes.
 */

type GlyphProps = { type: IntentNodeType };

type Glyph = { viewBox: string; d: string };

const PATHS: Record<IntentNodeType, Glyph> = {
  // Start — a "play"/entry triangle pointing right.
  start: {
    viewBox: '0 0 520 520',
    d: 'M80 437V83c0-10 13-17 22-9l332 173c8 6 8 19 0 25L102 447c-9 7-22 1-22-10',
  },
  // Process — a flash / step mark (an action).
  process: {
    viewBox: '0 0 1000 1000',
    d: 'm538 219-38 182a10 10 0 0 0 11 11h195a20 20 0 0 1 17 29L510 790a19 19 0 0 1-35-9l38-215c0-7-7-4-14-4l-205-1c-13 0-23-20-16-32l225-319a19 19 0 0 1 35 9',
  },
  // Decision — a filter (branch point).
  decision: {
    viewBox: '0 0 1000 1000',
    d: 'm794 288-52-39c-8-5-15-8-24-8H540v-21c0-11-9-20-20-20h-40c-11 0-20 9-20 20v20H260c-11 0-20 9-20 20v80c0 11 9 20 20 20h458c9 0 18-2 24-8l52-39c8-7 8-19 0-25m-54 172H540v-30c0-6-4-10-10-10h-60c-6 0-10 4-10 10v30H283c-9 0-18 2-24 8l-52 39c-9 6-9 19 0 26l52 39c8 5 15 8 24 8h457c11 0 20-9 20-20v-80c0-11-9-20-20-20M540 716v-49c0-6-4-10-10-10h-60c-6 0-10 4-10 10v49c-40 11-62 35-69 65-2 9 5 19 15 19h189c10 0 18-9 15-19-7-30-30-53-70-65',
  },
  // Loop — a refresh / circular arrow (repeat).
  loop: {
    viewBox: '0 0 1000 1000',
    d: 'm765 583-1 2-11 33-16 34q-18 33-45 60a271 271 0 0 1-129 77 286 286 0 1 1 69-522h1a242 242 0 0 1 68 56c9 8 16 3 16-9v-94c0-11 9-20 20-20h40c11 0 20 9 22 20v245c0 9-8 18-18 18H536c-11 0-19-8-19-19v-42c0-11 9-20 20-20h94c8 0 14-2 17-7a201 201 0 1 0 27 186s3-18 17-18h57c8 0 16 6 16 15z',
  },
  // End — a stop square (terminal).
  end: {
    viewBox: '0 0 520 520',
    d: 'M80 80h360v360H80z',
  },
};

/**
 * Render the decorative glyph for a node type. Returns an `aria-hidden` <svg>
 * filled with `currentColor`; the accessible name is supplied by the parent
 * container's `aria-label`.
 */
export function IconGlyph({ type }: GlyphProps): React.ReactElement {
  const glyph = PATHS[type];
  return (
    <svg
      viewBox={glyph.viewBox}
      xmlns="http://www.w3.org/2000/svg"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d={glyph.d} />
    </svg>
  );
}
