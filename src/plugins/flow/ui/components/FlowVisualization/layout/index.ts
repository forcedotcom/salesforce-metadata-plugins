/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

export { computeLayout } from './computeLayout.js';
export { placeGroups } from './groups.js';
export {
  BRANCH_STUB,
  COL_GAP,
  END_SIZE,
  FAULT_BADGE_W,
  FAULT_LANE_GAP,
  FAULT_STUB_LEN,
  GROUP_COLLAPSED_H,
  GROUP_COLLAPSED_W,
  GROUP_HEADER_H,
  GROUP_INNER_PAD,
  GROUP_PAD,
  GROUP_SUMMARY_CARD_H,
  LABEL_DROP,
  LAYER_GAP,
  NODE_H,
  NODE_W,
  PAD_BOTTOM,
  PAD_LEFT,
  PAD_RIGHT,
  PAD_TOP,
  STAGE_BOTTOM_PAD,
  STAGE_HEADER_H,
  STAGE_STEPS_LABEL_H,
  STAGE_W,
  STEP_ROW_H,
  edgeRank,
  sizeFor,
} from './types.js';
export type { Layout, Placed, PlacedGroup, PlacedLoop } from './types.js';
