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

export const EDGE_ARROW_MARKER_ID = 'flowintent-edge-arrow';
export const FAULT_EDGE_ARROW_MARKER_ID = 'flowintent-fault-edge-arrow';

type EdgeLayerProps = {
  edges: LayoutedEdge[];
  trunks: LayoutedTrunk[];
  width: number;
  height: number;
};

type EndpointLayerProps = {
  edges: LayoutedEdge[];
  ports: LayoutedPort[];
  trunks: LayoutedTrunk[];
  width: number;
  height: number;
};

/** Only source faces receive endpoint dots; top/left are destination arrow faces. */
function isSourcePortFace(face: LayoutedPort['face']): boolean {
  switch (face) {
    case 'bottom':
    case 'right':
      return true;
    case 'top':
    case 'left':
      return false;
    default: {
      const exhaustiveFace: never = face;
      return exhaustiveFace;
    }
  }
}

/**
 * Shared face trunks, edge-specific connector lines, and labels, painted BELOW
 * the node cards.
 *
 * The fault modifier is inherited by every connector and exclusive trunk inside
 * a fault execution context, making the path dashed and theme-adaptive red.
 * Normal connectors remain grey; `loop-back` stays solid in the normal context
 * and uses an orthogonal exterior return. Every destination arrowhead is painted
 * separately in the above-card endpoint layer.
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
          className={`edge-path edge-trunk${trunk.isFaultPath ? ' edge-path--fault' : ''}`}
          d={trunk.d}
          fill="none"
        />
      ))}
      {edges.map((e, i) => (
        <path
          key={`p${i}`}
          className={`edge-path edge-path--${e.kind}${e.isFaultPath ? ' edge-path--fault' : ''}`}
          d={e.d}
          fill="none"
        />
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
 * Source dots and destination arrowheads, painted ABOVE the node cards so each
 * marker overlaps the card boundary instead of being clipped. Both marker
 * shapes use the same 2px background-colored halo. The visually larger 12px
 * arrow places 6px over its destination card; the 10px source dot places 5px
 * over its source card.
 */
export function EndpointLayer({
  edges,
  ports,
  trunks,
  width,
  height,
}: EndpointLayerProps): React.ReactElement {
  return (
    <svg
      width={width}
      height={height}
      style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}
      aria-hidden="true"
    >
      <defs>
        <marker
          id={EDGE_ARROW_MARKER_ID}
          markerUnits="userSpaceOnUse"
          viewBox="-1 -1 12 12"
          refX="5"
          refY="5"
          markerWidth="12"
          markerHeight="12"
          orient="auto"
        >
          <path className="edge-arrow edge-arrow-halo" d="M0,0 L10,5 L0,10 Z" />
        </marker>
        <marker
          id={FAULT_EDGE_ARROW_MARKER_ID}
          markerUnits="userSpaceOnUse"
          viewBox="-1 -1 12 12"
          refX="5"
          refY="5"
          markerWidth="12"
          markerHeight="12"
          orient="auto"
        >
          <path className="edge-arrow edge-arrow--fault edge-arrow-halo" d="M0,0 L10,5 L0,10 Z" />
        </marker>
      </defs>
      {trunks
        .filter((trunk) => trunk.face === 'top' || trunk.face === 'left')
        .map((trunk) => (
          <path
            key={`target-arrow-${trunk.nodeId}-${trunk.face}`}
            className="edge-arrow-anchor"
            data-arrow-node-id={trunk.nodeId}
            data-arrow-face={trunk.face}
            d={trunk.d}
            markerEnd={`url(#${
              trunk.isFaultPath ? FAULT_EDGE_ARROW_MARKER_ID : EDGE_ARROW_MARKER_ID
            })`}
          />
        ))}
      {edges
        .filter((edge) => edge.usesOwnTargetArrow)
        .map((edge, index) => (
          <path
            key={`loop-arrow-${index}`}
            className="edge-arrow-anchor"
            d={edge.d}
            markerEnd={`url(#${
              edge.isFaultPath ? FAULT_EDGE_ARROW_MARKER_ID : EDGE_ARROW_MARKER_ID
            })`}
          />
        ))}
      {ports
        .filter((port) => isSourcePortFace(port.face))
        .map((port) => (
          <circle
            key={`${port.nodeId}-${port.face}`}
            className={`edge-endpoint${port.isFaultPath ? ' edge-endpoint--fault' : ''}`}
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
