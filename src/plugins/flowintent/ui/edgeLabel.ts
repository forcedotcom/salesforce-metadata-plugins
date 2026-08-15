/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Shared edge-label metrics. Layout and rendering must use the same values so
 * collision checks and canvas bounds describe the rectangle that is actually
 * painted by {@link EdgeLayer}.
 */
export const MAX_EDGE_LABEL_CODE_POINTS = 40;
export const EDGE_LABEL_CHARACTER_WIDTH = 6.5;
export const EDGE_LABEL_HORIZONTAL_PADDING = 10;
export const EDGE_LABEL_HEIGHT = 16;

export function truncateEdgeLabel(label: string): string {
  const codePoints = Array.from(label);
  return codePoints.length <= MAX_EDGE_LABEL_CODE_POINTS
    ? label
    : `${codePoints.slice(0, MAX_EDGE_LABEL_CODE_POINTS - 1).join('')}…`;
}

export interface EdgeLabelMetrics {
  text: string;
  width: number;
  height: number;
}

export function measureEdgeLabel(label: string): EdgeLabelMetrics {
  const text = truncateEdgeLabel(label);
  return {
    text,
    width: Array.from(text).length * EDGE_LABEL_CHARACTER_WIDTH + EDGE_LABEL_HORIZONTAL_PADDING,
    height: EDGE_LABEL_HEIGHT,
  };
}
