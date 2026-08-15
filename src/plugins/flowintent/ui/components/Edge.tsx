/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type {
  LayoutedEdge,
  LayoutedPort,
  LayoutedTrunk,
} from '../layout/computeIntentFlowLayout.js';
import { MAX_EDGE_LABEL_CODE_POINTS, measureEdgeLabel, truncateEdgeLabel } from '../edgeLabel.js';

export { MAX_EDGE_LABEL_CODE_POINTS, truncateEdgeLabel };

type EdgeLayerProps = {
  edges: LayoutedEdge[];
  trunks: LayoutedTrunk[];
  width: number;
  height: number;
};

type EndpointLayerProps = {
  ports: LayoutedPort[];
  width: number;
  height: number;
};

/**
 * Shared face trunks, edge-specific connector lines, and labels, painted BELOW
 * the node cards.
 *
 * Edge kind is distinguished by line STYLE, not color: every stroke is the same
 * grey (`.edge-path`). Only `fault` edges are dashed (via the `--fault` modifier
 * class); `loop-back` stays solid and reads as distinct through its curved
 * bezier routing, and a plain `sequence` edge is a solid straight/elbow line.
 * Each label sits on an opaque background rect so the connector behind the words
 * is fully hidden.
 */
export function EdgeLayer({ edges, trunks, width, height }: EdgeLayerProps): React.ReactElement {
  return (
    <svg
      width={width}
      height={height}
      style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}
      aria-hidden="true"
    >
      {trunks.map((trunk) => (
        <path
          key={`${trunk.nodeId}-${trunk.face}`}
          className="edge-path edge-trunk"
          d={trunk.d}
          fill="none"
        />
      ))}
      {edges.map((e, i) => (
        <path key={`p${i}`} className={`edge-path edge-path--${e.kind}`} d={e.d} fill="none" />
      ))}
      {edges
        .filter((e) => e.label)
        .map((e, i) => {
          const {
            text: label,
            width: boxWidth,
            height: boxHeight,
          } = measureEdgeLabel(e.label as string);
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
 * One endpoint dot per used node face, painted ABOVE the node cards so a dot
 * sitting on a card edge is never clipped. Each dot has a background-colored
 * ring so it reads as a distinct marker on top of both the connector line and
 * the card border. These replace arrowheads.
 */
export function EndpointLayer({ ports, width, height }: EndpointLayerProps): React.ReactElement {
  return (
    <svg
      width={width}
      height={height}
      style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}
      aria-hidden="true"
    >
      {ports.map((port) => (
        <circle
          key={`${port.nodeId}-${port.face}`}
          className="edge-endpoint"
          data-node-id={port.nodeId}
          data-face={port.face}
          cx={port.x}
          cy={port.y}
          r={4}
        />
      ))}
    </svg>
  );
}
