/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type { FlowNodeKind } from '../../../types/FlowData';

/**
 * Salesforce Lightning Design System (SLDS) glyphs for Flow elements, inlined
 * as single-path SVGs so the canvas matches Flow Builder for user familiarity.
 *
 * Source: `@salesforce-ux/design-system` `assets/icons/utility/*.svg` (v2.30.4).
 * Inlining (rather than `<img src>` / a sprite) keeps the component drop-in
 * usable in both the demo-app Vite build and the VS Code webview with zero
 * asset-loader config — same approach as `AstroIcon`.
 *
 * Theming: the original SLDS files hardcode `fill="#fff"`. Here the glyph fill
 * defaults to `currentColor` so the *parent tile* decides the color. The tiles
 * set `color: textInverse`, which resolves to white on the saturated category
 * tiles in Dark+/Light+ and to black in High Contrast — correct contrast in
 * every VS Code theme without per-icon overrides.
 */

/** SLDS utility-icon path data, keyed by Flow element kind. All 0 0 520 520. */
const PATHS: Partial<Record<FlowNodeKind, string>> = {
  // record_create
  recordCreate:
    'M172 116h176c9 0 16-7 16-16V68c0-26-22-48-48-48H204a49 49 0 0 0-48 48v32c0 9 7 16 16 16m264-56h-16c-5 0-8 3-8 8v32c0 35-29 64-64 64H172a64 64 0 0 1-64-64V68c0-5-3-8-8-8H84a49 49 0 0 0-48 48v344c0 26 22 48 48 48h352c26 0 48-22 48-48V108c0-26-22-48-48-48m-59 282c0 4-4 8-8 8h-88c-3 0-5 2-5 5v88c0 4-4 8-8 8h-16a9 9 0 0 1-8-8v-88c0-3-2-5-5-5h-88a9 9 0 0 1-8-8v-16c0-4 4-8 8-8h88c3 0 5-2 5-5v-88c0-4 4-8 8-8h16c4 0 8 4 8 8v88c0 3 2 5 5 5h88c4 0 8 4 8 8z',
  // record_lookup
  recordLookup:
    'M172 116h176c9 0 16-7 16-16V68c0-26-22-48-48-48H204a49 49 0 0 0-48 48v32c0 9 7 16 16 16m264-56h-16c-5 0-8 3-8 8v32c0 35-29 64-64 64H172a64 64 0 0 1-64-64V68c0-5-3-8-8-8H84a49 49 0 0 0-48 48v344c0 26 22 48 48 48h352c26 0 48-22 48-48V108c0-26-22-48-48-48m-61 381-10 10c-3 3-7 3-10 0l-65-65a93 93 0 0 1-146-67 92 92 0 0 1 101-101 92 92 0 0 1 67 146l65 65c1 4 1 8-2 12M235 248a63 63 0 0 0-63 63c0 35 28 63 63 63s63-28 63-63-28-63-63-63',
  // record_update
  recordUpdate:
    'M172 116h176c9 0 16-7 16-16V68c0-26-22-48-48-48H204a49 49 0 0 0-48 48v32c0 9 7 16 16 16m264-56h-16c-5 0-8 3-8 8v32c0 35-29 64-64 64H172a64 64 0 0 1-64-64V68c0-5-3-8-8-8H84a49 49 0 0 0-48 48v344c0 26 22 48 48 48h352c26 0 48-22 48-48V108c0-26-22-48-48-48m-96 244L212 432l-56 16c-5 1-10-4-9-9l16-55 128-128c2-2 5-2 7 0l41 42c3 1 3 4 1 6m37-37-16 16c-2 2-5 2-7 0l-42-42a5 5 0 0 1 0-7l16-16c7-8 20-8 27 0l21 21c9 8 9 20 1 28',
  // record_delete
  recordDelete:
    'M172 116h176c9 0 16-7 16-16V68c0-26-22-48-48-48H204a49 49 0 0 0-48 48v32c0 9 7 16 16 16m264-56h-16c-5 0-8 3-8 8v32c0 35-29 64-64 64H172a64 64 0 0 1-64-64V68c0-5-3-8-8-8H84a49 49 0 0 0-48 48v344c0 26 22 48 48 48h352c26 0 48-22 48-48V108c0-26-22-48-48-48m-93 364c0 14-11 24-24 24H201a24 24 0 0 1-24-24V321c0-4 3-7 7-7h152c4 0 7 3 7 7zm20-149c0 4-3 7-7 7H165a7 7 0 0 1-7-7v-15c0-4 3-7 7-7h61v-20c0-11 9-20 20-20h29a20 20 0 0 1 20 20v20h61c4 0 7 3 7 7zm-123 73h-10c-3 0-5 2-5 5v57c0 3 2 5 5 5h10c3 0 5-2 5-5v-57c0-3-2-5-5-5m49 0h-10c-3 0-5 2-5 5v57c0 3 2 5 5 5h10c3 0 5-2 5-5v-57c0-3-2-5-5-5m-19-114h-20c-3 0-5 2-5 5v15h29v-15c1-3-1-5-4-5',
  // screen
  screen:
    'M500 60a40 40 0 0 0-40-40H60a40 40 0 0 0-40 40v277a40 40 0 0 0 40 40h400a40 40 0 0 0 40-40zm-60 242c0 8-7 15-15 15H95c-8 0-15-7-15-15V95c0-8 7-15 15-15h330c8 0 15 7 15 15zM190 440a40 40 0 0 0-40 40v5c0 8 7 15 15 15h190c8 0 15-7 15-15v-5a40 40 0 0 0-40-40zm-10-173h-41a10 10 0 0 1-10-10V140c0-6 4-10 10-10h41c5 0 10 4 10 10v117c0 6-5 10-10 10m201 0H248c-6 0-10-4-10-10V140c0-6 4-10 10-10h133c5 0 10 4 10 10v117c0 6-5 10-10 10',
  // loop
  loop: 'm472 326-1 2c-3 9-5 18-9 26-4 9-8 19-13 27a240 240 0 0 1-139 109A226 226 0 0 1 20 271 230 230 0 0 1 366 74a225 225 0 0 1 55 45c8 6 13 2 13-8V36c0-8 8-16 16-16h32c9 0 16 8 17 16v196c0 8-6 14-14 14H289c-9 0-15-6-15-15v-33c0-9 8-16 16-16h75c6 0 12-2 14-5a160 160 0 1 0 21 148s3-14 14-14h46c7 0 13 5 13 12z',
  // assignment
  assignment:
    'M36 298h446c9 0 16 7 16 16v32c0 9-7 16-16 16H36c-9 0-16-7-16-16v-32c0-9 7-16 16-16m0-142h446c9 0 16 7 16 16v32c0 9-7 16-16 16H36c-9 0-16-7-16-16v-32c0-8 7-16 16-16',
  // signpost (Decision) — the directional-sign glyph Flow Builder draws
  decision:
    'm495 90-42-31c-6-4-12-6-19-6H292V36c0-9-7-16-16-16h-32c-9 0-16 7-16 16v16H68c-9 0-16 7-16 16v64c0 9 7 16 16 16h366a30 30 0 0 0 19-6l42-31c7-6 7-16 0-21m-43 138H292v-24c0-5-3-8-8-8h-48c-5 0-8 3-8 8v24H86a30 30 0 0 0-19 6l-42 31c-7 5-7 15 0 21l42 31c6 4 12 6 19 6h366c9 0 16-7 16-16v-64c0-8-7-15-16-15M292 433v-53c0-5-3-8-8-8h-48c-5 0-8 3-8 8v53c-32 9-50 28-55 52-2 7 4 15 12 15h151c8 0 14-7 12-15-6-24-24-43-56-52',
  // fallback (Action) — the lightning-bolt glyph Flow Builder draws
  action:
    'm280 35-30 146c0 6 4 9 9 9h156c11 0 18 13 13 23L258 492c-7 14-28 9-28-7l30-172c0-6-5-4-11-4H85c-11 0-19-16-13-26L252 28c7-13 28-9 28 7',
  // flow (Subflow)
  subflow:
    'M499 106c-21-41-74-117-172-72l-95 44-88 38c-25 12-79-5-110-16-9-3-17 6-13 15 21 41 74 117 172 72l183-81c25-12 79 5 110 16 9 2 17-7 13-16M288 234l-55 26-44 19c-22 12-69-4-97-15-8-4-15 6-11 14 18 40 65 112 151 68 54-27 99-45 99-45 22-12 69 4 97 15 8 3 15-6 11-15-18-39-65-111-151-67m-32 177-24 14c-17 11-52-3-73-13-6-3-11 6-8 14 13 36 48 101 113 61l24-14c18-9 52 3 73 13 6 3 11-6 8-14-13-36-46-98-113-61',
  // waits
  wait: 'M500 184c0-8-7-15-15-15H275c-8 0-15 7-15 15v30c0 8 7 15 15 15h143L263 418v1c-2 2-3 5-3 8v30c0 8 7 15 15 15h210c8 0 15-7 15-15v-30c0-8-7-15-15-15H345l152-186c2-3 3-7 3-10zM260 63c0-8-7-15-15-15H35c-8 0-15 7-15 15v30c0 8 7 15 15 15h143L23 297v1c-2 2-3 5-3 8v30c0 8 7 15 15 15h210c8 0 15-7 15-15v-30c0-8-7-15-15-15H105l152-186c2-3 3-7 3-10z',
  // collection
  collectionProcessor:
    'M120 22h140v235l3 4h6l56-52 4-1h5l52 52 6 1 3-5V20h33a60 60 0 0 1 30 11 52 52 0 0 1 15 29v394a42 42 0 0 1-8 31 46 46 0 0 1-37 16H123c-2 0-15 3-34-15a53 53 0 0 1-14-36v-13H59a31 31 0 0 1-32-33c0-30 31-30 31-30h17v-80H59a30 30 0 0 1-32-34 32 32 0 0 1 32-34h16v-76H59a31 31 0 0 1-32-30 31 31 0 0 1 32-34h16V66a48 48 0 0 1 11-29 51 51 0 0 1 34-15',
  // data_mapping (Transform) — the merging-lines glyph Flow Builder draws
  transform:
    'M445 210a55 55 0 1 1-49 80h-10c-53 0-72 17-102 73l-2 4-2 3a202 202 0 0 1-46 66 150 150 0 0 1-104 34h-6a55 55 0 1 1 0-50h10c54 0 73-18 104-77l2-3a272 272 0 0 1 31-50H124a55 55 0 1 1 0-50h272a55 55 0 0 1 47-30Zm0-190a55 55 0 1 1-49 80H124a55 55 0 1 1 0-50h272a55 55 0 0 1 49-30',
  // error (Custom Error)
  customError:
    'M260 20C128 20 20 128 20 260s108 240 240 240 240-108 240-240S392 20 260 20M80 260a180 180 0 0 1 284-147L113 364a176 176 0 0 1-33-104m180 180c-39 0-75-12-104-33l251-251a180 180 0 0 1-147 284',
  // stop (End)
  end: 'M80 80h360v360H80z',
};

/** Glyphs whose path needs even-odd fill to keep cut-outs correct. */
const EVEN_ODD: Partial<Record<FlowNodeKind, boolean>> = {};

interface FlowElementIconProps {
  kind: FlowNodeKind;
  size?: number;
  /** Glyph fill. Defaults to `currentColor` so the parent tile drives it. */
  color?: string;
  title?: string;
}

export function FlowElementIcon({
  kind,
  size = 20,
  color = 'currentColor',
  title,
}: FlowElementIconProps) {
  // Start has no SLDS utility equivalent — Flow Builder draws a distinct node.
  // Render a simple play glyph so it reads as the entry point in any theme.
  if (kind === 'start') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={color}
        xmlns="http://www.w3.org/2000/svg"
        role={title ? 'img' : 'presentation'}
        aria-hidden={title ? undefined : true}
      >
        {title ? <title>{title}</title> : null}
        <path d="M8 5.5v13a1 1 0 0 0 1.5.87l11-6.5a1 1 0 0 0 0-1.74l-11-6.5A1 1 0 0 0 8 5.5z" />
      </svg>
    );
  }

  const d = PATHS[kind];
  if (!d) {
    // Unknown/unmapped kind — neutral rounded square so the tile still reads.
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 520 520"
        fill={color}
        xmlns="http://www.w3.org/2000/svg"
        role={title ? 'img' : 'presentation'}
        aria-hidden={title ? undefined : true}
      >
        {title ? <title>{title}</title> : null}
        <rect x="120" y="120" width="280" height="280" rx="48" />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 520 520"
      fill={color}
      xmlns="http://www.w3.org/2000/svg"
      role={title ? 'img' : 'presentation'}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      <path d={d} fillRule={EVEN_ODD[kind] ? 'evenodd' : undefined} />
    </svg>
  );
}
