/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Chrome glyphs — the small stroke-based icons used for panel controls
 * (chevrons, close, expand/collapse) and Resources category markers. Inlined
 * as SVGs following lucide's geometry so the plugin carries no icon
 * dependency. `color` defaults to `currentColor` so the parent CSS drives it.
 *
 * These are distinct from `FlowIcons.tsx`, which renders the full-tile Flow
 * Builder element artwork (colored background + white glyph).
 */

import React from 'react';

export interface ChromeIconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

function chromeSvg(
  { size = 16, color = 'currentColor', strokeWidth = 2 }: ChromeIconProps,
  children: React.ReactNode
) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

export const ChevronDown = (p: ChromeIconProps) => chromeSvg(p, <path d="m6 9 6 6 6-6" />);
export const ChevronRight = (p: ChromeIconProps) => chromeSvg(p, <path d="m9 18 6-6-6-6" />);
export const ChevronLeft = (p: ChromeIconProps) => chromeSvg(p, <path d="m15 18-6-6 6-6" />);
export const X = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </>
  );
export const Maximize2 = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <polyline points="15 3 21 3 21 9" />
      <polyline points="9 21 3 21 3 15" />
      <line x1="21" x2="14" y1="3" y2="10" />
      <line x1="3" x2="10" y1="21" y2="14" />
    </>
  );
export const Minimize2 = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <polyline points="4 14 10 14 10 20" />
      <polyline points="20 10 14 10 14 4" />
      <line x1="14" x2="21" y1="10" y2="3" />
      <line x1="3" x2="10" y1="21" y2="14" />
    </>
  );
export const Database = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M3 5V19A9 3 0 0 0 21 19V5" />
      <path d="M3 12A9 3 0 0 0 21 12" />
    </>
  );
export const FileText = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <path d="M10 9H8" />
      <path d="M16 13H8" />
      <path d="M16 17H8" />
    </>
  );
export const Flag = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
      <line x1="4" x2="4" y1="22" y2="15" />
    </>
  );
export const GitBranch = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <line x1="6" x2="6" y1="3" y2="15" />
      <circle cx="18" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M18 9a9 9 0 0 1-9 9" />
    </>
  );
export const Hash = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <line x1="4" x2="20" y1="9" y2="9" />
      <line x1="4" x2="20" y1="15" y2="15" />
      <line x1="10" x2="8" y1="3" y2="21" />
      <line x1="16" x2="14" y1="3" y2="21" />
    </>
  );
export const LayoutGrid = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <rect width="7" height="7" x="3" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="14" rx="1" />
      <rect width="7" height="7" x="3" y="14" rx="1" />
    </>
  );
export const ListChecks = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <path d="m3 17 2 2 4-4" />
      <path d="m3 7 2 2 4-4" />
      <path d="M13 6h8" />
      <path d="M13 12h8" />
      <path d="M13 18h8" />
    </>
  );
export const Sigma = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <path d="M18 7V5a1 1 0 0 0-1-1H6.5a.5.5 0 0 0-.4.8l4.5 6a2 2 0 0 1 0 2.4l-4.5 6a.5.5 0 0 0 .4.8H17a1 1 0 0 0 1-1v-2" />
  );
export const Terminal = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <polyline points="4 17 10 11 4 5" />
      <line x1="12" x2="20" y1="19" y2="19" />
    </>
  );
export const TypeIcon = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <>
      <polyline points="4 7 4 4 20 4 20 7" />
      <line x1="9" x2="15" y1="20" y2="20" />
      <line x1="12" x2="12" y1="4" y2="20" />
    </>
  );
export const Zap = (p: ChromeIconProps) =>
  chromeSvg(
    p,
    <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />
  );
