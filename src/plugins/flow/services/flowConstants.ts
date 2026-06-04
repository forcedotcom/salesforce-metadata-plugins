/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow Constants
 *
 * Marker names and layout offsets shared across the Flow visualization
 * pipeline. `START`/`END` are visualization markers (not real Flow metadata)
 * and are part of the node-type contract with the UI, so they live in one place.
 */

/** Synthetic name for the Flow Start marker node. */
export const START = 'FLOW_START';

/** Label/subtype used for synthesized terminal (End) marker nodes. */
export const END = 'End';

/** Edge label applied to fault-path transitions. */
export const FAULT = 'Fault';

/** Vertical distance an END marker node is placed below its parent. */
export const END_NODE_Y_OFFSET = 120;
