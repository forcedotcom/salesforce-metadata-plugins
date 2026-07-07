/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { VSCODE_TOKENS as T } from './theme';

/** Visual style for a legend swatch. */
export type LegendSwatchKind =
  | { type: 'fill'; color: string }
  | { type: 'outline'; color: string }
  | { type: 'line'; color: string; dashed?: boolean }
  | { type: 'node'; element: React.ReactNode };

export interface LegendItem {
  label: string;
  swatch: LegendSwatchKind;
}

interface CanvasLegendProps {
  items: LegendItem[];
  title?: string;
  /** Corner to pin to. Defaults to bottom-right. */
  position?: 'bottom-right' | 'bottom-left' | 'top-right';
  /** Extra offset from the bottom edge, to clear other overlays (e.g. a pill). */
  bottomOffset?: number;
}

/**
 * Floating, collapsible legend overlay for canvas-based visualizers. Pinned to
 * a corner and rendered above the panning canvas (so it stays put while the
 * diagram moves). Used by the ERD and Flow designer.
 */
export function CanvasLegend({
  items,
  title = 'Legend',
  position = 'bottom-right',
  bottomOffset = 72,
}: CanvasLegendProps) {
  const corner: React.CSSProperties =
    position === 'bottom-left'
      ? { bottom: bottomOffset, left: 16 }
      : position === 'top-right'
        ? { top: 16, right: 16 }
        : { bottom: bottomOffset, right: 16 };

  return (
    <div
      style={{
        position: 'absolute',
        ...corner,
        width: 230,
        borderRadius: T.radiusLg,
        border: `1px solid ${T.borderDefault}`,
        backgroundColor: T.panelBg,
        boxShadow: T.panelShadow,
        fontFamily: T.fontFamily,
        zIndex: 6,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: '10px 14px',
          borderBottom: `1px solid ${T.separator}`,
          color: T.textSecondary,
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: 0.8,
          textTransform: 'uppercase',
        }}
      >
        {title}
      </div>
      <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {items.map((item) => (
          <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span
              style={{
                width: 34,
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Swatch swatch={item.swatch} />
            </span>
            <span style={{ fontSize: 14, color: T.textPrimary }}>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Swatch({ swatch }: { swatch: LegendSwatchKind }) {
  switch (swatch.type) {
    case 'fill':
      return (
        <span
          style={{
            width: 26,
            height: 18,
            borderRadius: T.radiusSm,
            backgroundColor: swatch.color,
            display: 'block',
          }}
        />
      );
    case 'outline':
      return (
        <span
          style={{
            width: 26,
            height: 18,
            borderRadius: T.radiusSm,
            border: `2px solid ${swatch.color}`,
            display: 'block',
          }}
        />
      );
    case 'line':
      return (
        <svg width="30" height="10" style={{ display: 'block' }}>
          <line
            x1="1"
            y1="5"
            x2="29"
            y2="5"
            stroke={swatch.color}
            strokeWidth="2.5"
            strokeDasharray={swatch.dashed ? '5 4' : undefined}
            strokeLinecap="round"
          />
        </svg>
      );
    case 'node':
      return <>{swatch.element}</>;
    default:
      return null;
  }
}
