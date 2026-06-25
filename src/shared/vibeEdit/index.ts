/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Compatibility re-export. The VibeEditPanel was promoted into core-sdk (see
 * ARCHITECTURE.md §9 / PR 1); this module now re-exports it so existing
 * `@shared/vibeEdit` importers keep working unchanged. New code should import
 * from `@salesforce/metadata-core-sdk` directly, or mount the `useVibeEdit()`
 * hook instead of wiring the panel by hand.
 */
export { VibeEditPanel, type VibeEditChip } from '@salesforce/metadata-core-sdk';
