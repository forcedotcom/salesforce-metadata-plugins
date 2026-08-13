/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type { LayoutedEdge } from '../layout/computeIntentFlowLayout.js';

export const MAX_EDGE_LABEL_CODE_POINTS = 40;

export function truncateEdgeLabel(label: string): string {
  const codePoints = Array.from(label);
  return codePoints.length <= MAX_EDGE_LABEL_CODE_POINTS
    ? label
    : `${codePoints.slice(0, MAX_EDGE_LABEL_CODE_POINTS - 1).join('')}…`;
}

type EdgeLayerProps = {
  edges: LayoutedEdge[];
  width: number;
  height: number;
};

/**
 * Connector lines + labels, painted BELOW the node cards.
 *
 * Edge kind is distinguished by line STYLE, not color: every stroke is the same
 * grey (`.edge-path`). Only `fault` edges are dashed (via the `--fault` modifier
 * class); `loop-back` stays solid and reads as distinct through its curved
 * bezier routing, and a plain `sequence` edge is a solid straight/elbow line.
 * Each label sits on an opaque background rect so the connector behind the words
 * is fully hidden.
 */
export function EdgeLayer({ edges, width, height }: EdgeLayerProps): React.ReactElement {
  return (
    <svg
      width={width}
      height={height}
      style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}
      aria-hidden="true"
    >
      {edges.map((e, i) => (
        <path key={`p${i}`} className={`edge-path edge-path--${e.kind}`} d={e.d} fill="none" />
      ))}
      {edges
        .filter((e) => e.label)
        .map((e, i) => {
          const label = truncateEdgeLabel(e.label as string);
          const boxWidth = Array.from(label).length * 6.5 + 10;
          const boxHeight = 16;
          return (
            <g key={`l${i}`}>
              <rect
                className="edge-label__bg"
                x={e.labelX - boxWidth / 2}
                y={e.labelY - boxHeight / 2}
                width={boxWidth}
                height={boxHeight}
                rx={3}
              />
              <text
                className="edge-label"
                x={e.labelX}
                y={e.labelY}
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {label}
              </text>
            </g>
          );
        })}
    </svg>
  );
}

/**
 * Endpoint dots, painted ABOVE the node cards so a dot sitting on a card edge is
 * never clipped by the card. Each dot has a background-colored ring so it reads
 * as a distinct marker on top of both the connector line and the card border.
 * These replace arrowheads.
 */
export function EndpointLayer({ edges, width, height }: EdgeLayerProps): React.ReactElement {
  return (
    <svg
      width={width}
      height={height}
      style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}
      aria-hidden="true"
    >
      {edges.flatMap((e, i) => [
        <circle key={`sp${i}`} className="edge-endpoint" cx={e.startX} cy={e.startY} r={4} />,
        <circle key={`ep${i}`} className="edge-endpoint" cx={e.endX} cy={e.endY} r={4} />,
      ])}
    </svg>
  );
}
