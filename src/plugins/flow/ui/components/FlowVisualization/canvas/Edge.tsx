/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Connector primitives: the SVG `<path>` for one edge, plus the neutral chip
 * that carries an outcome label. Path geometry is computed by `routing/`; this
 * module only handles paint (color / dash / marker) and label styling.
 */

import React from 'react';
import { SCHEMA_TOKENS as T } from '../theme';
import { edgeGeometry, type EdgeSiblingContext } from '../routing';
import type { FlowEdgeView } from '../../../../types/FlowData';
import type { Placed } from '../layout';

export function Edge({
  edge,
  from,
  to,
  boxes,
  siblings,
}: {
  edge: FlowEdgeView;
  from?: Placed;
  to?: Placed;
  boxes: Placed[];
  siblings?: EdgeSiblingContext;
}) {
  // A collapsed fault edge renders as a stub off the source with no target box.
  if (!from || (!to && !edge.isFaultStub)) return null;

  const stroke = edge.isFault ? T.statusNegative : T.edgeNeutral;
  const marker = edge.isFault ? 'url(#fd-arrow-fault)' : 'url(#fd-arrow)';
  const dash = edge.isFault ? '5 4' : undefined;
  const { d } = edgeGeometry(edge, from, to, boxes, siblings);

  return (
    <path
      d={d}
      stroke={stroke}
      strokeWidth={1.6}
      fill="none"
      strokeDasharray={dash}
      markerEnd={marker}
    />
  );
}

export function EdgeLabel({
  x,
  y,
  text,
  fault,
}: {
  x: number;
  y: number;
  text: string;
  fault?: boolean;
}) {
  const w = Math.max(30, text.length * 7 + 16);
  const h = 20;
  // Neutral, opaque chip that reads on any IDE theme: it borrows the elevated
  // surface + border + primary text used everywhere else, so it follows
  // Dark+/Light+/High-Contrast automatically. Fault labels get a red accent.
  const fill = T.bgElevated;
  const border = fault ? T.statusNegative : T.borderStrong;
  const color = fault ? T.statusNegative : T.textPrimary;
  const moat = 4;
  return (
    <g>
      {/* Moat: a canvas-colored backing slightly larger than the chip so any
          connector running alongside reads as separated rather than grazing. */}
      <rect
        x={x - w / 2 - moat}
        y={y - h / 2 - moat}
        width={w + moat * 2}
        height={h + moat * 2}
        rx={4 + moat}
        fill={T.canvasBg}
      />
      <rect
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={4}
        fill={fill}
        stroke={border}
        strokeWidth={1}
      />
      <text
        x={x}
        y={y + 1}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={11}
        fontWeight={700}
        fontFamily={T.fontFamily}
        fill={color}
      >
        {text}
      </text>
    </g>
  );
}
