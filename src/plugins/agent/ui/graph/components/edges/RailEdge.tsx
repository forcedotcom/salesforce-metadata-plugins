/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { BaseEdge, type EdgeProps } from '@xyflow/react';

const FILLET = 22;
const CORNER = 10;

/**
 * Branch edge from a centerline trunk junction out to a subagent. The source
 * is the junction (left/right/bottom handle on the trunk at rail height); the
 * target is the subagent's top handle. Renders a horizontal rail with a soft
 * concave fillet right where it meets the trunk (approximating a rounded T)
 * and a small rounded corner where it drops into the subagent.
 */
export function RailEdge({
  sourceX,
  sourceY,
  targetX,
  targetY,
  style,
  markerEnd,
}: EdgeProps) {
  // Subagent directly under the trunk: source uses the bottom handle, so
  // sourceX ≈ targetX. Render a single straight vertical line.
  if (Math.abs(targetX - sourceX) < 1) {
    return (
      <BaseEdge
        path={`M ${sourceX} ${sourceY} L ${targetX} ${targetY}`}
        style={style}
        markerEnd={markerEnd}
      />
    );
  }

  const sign = targetX > sourceX ? 1 : -1;
  const railY = sourceY;
  const trunkX = sourceX; // junction sits exactly on the trunk

  // The fillet starts on the TRUNK (above the rail) and curves into the rail.
  // We back up a bit along the trunk and ease horizontally — that creates the
  // soft concave T-junction shape from the reference.
  const filletStartY = railY - FILLET;
  const filletEndX = trunkX + sign * FILLET;

  const cornerStartX = targetX - sign * CORNER;
  const cornerEndY = railY + CORNER;

  const d = [
    // Begin a touch above the rail on the trunk so the curve has room to ease.
    `M ${trunkX} ${filletStartY}`,
    // Quadratic bezier: control at the T-corner pulls the path into a smooth
    // concave fillet that matches the reference screenshot.
    `Q ${trunkX} ${railY} ${filletEndX} ${railY}`,
    // Horizontal rail run.
    `L ${cornerStartX} ${railY}`,
    // Rounded corner where the rail drops into the subagent column.
    `Q ${targetX} ${railY} ${targetX} ${cornerEndY}`,
    // Vertical drop into the subagent's top handle.
    `L ${targetX} ${targetY}`,
  ].join(' ');

  return <BaseEdge path={d} style={style} markerEnd={markerEnd} />;
}
