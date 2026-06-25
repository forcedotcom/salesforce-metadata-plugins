/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Compatibility re-export. The marquee selection engine was promoted into
 * core-sdk (see ARCHITECTURE.md §9 / PR 1); this module now re-exports it so
 * existing `@shared/selection` importers keep working unchanged. New code
 * should import from `@salesforce/metadata-core-sdk` directly, or mount the
 * `useVibeEdit()` hook instead of wiring these pieces by hand.
 */
export {
  MarqueeSelection,
  useMarqueeSelection,
  type MarqueeSelectionApi,
  itemKey,
  SELECTABLE_ATTR,
  TYPE_ATTR,
  ID_ATTR,
  COVERAGE_THRESHOLD,
  CLICK_THRESHOLD_PX,
  type SelectedItem,
} from '@salesforce/metadata-core-sdk';
