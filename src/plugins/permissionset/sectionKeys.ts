/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * The SINGLE source of truth for the permission-set section keys — shared by
 * BOTH the host-side SelectionGraph projection (`permissionsetSelectionGraph.ts`)
 * and the panel UI (`ui/.../permissionset-types.ts`, `constants.ts`,
 * `PermissionSetPanel.tsx`). Before this module the two sides each declared
 * their own key union (the SG's `NamedAccessSectionKey`, the view's
 * `PermissionSetSectionKey`) with no compile-time link, so adding a section
 * meant editing several places by hand and the first omission would silently
 * break selection (a stamped `data-mv-id` with no matching emitted node).
 *
 * Both unions now DERIVE from the `as const` tuples here, so a new section is a
 * one-line tuple edit and TypeScript flows the key everywhere. This module is
 * PURE (no `ui/`, no `react`), so the SelectionGraph may import it without
 * dragging the Vite-wiped `ui/` tree or `react` into the parser graph — the
 * packaging-guard test (`__tests__/selectionGraphModuleGraph.test.ts`) enforces
 * that boundary.
 */

/**
 * The flat "named-access" section families — everything that hangs directly off
 * the permission-set root (NOT the Object Settings family, which folds fields /
 * tabs / record types under object rows). Order is irrelevant to the derived
 * type; the panel's canonical display order lives in `constants.ts` and the
 * projection's raw-array mapping in `permissionsetSelectionGraph.ts` (both of
 * which are exhaustiveness-checked against this tuple).
 */
export const NAMED_ACCESS_SECTION_KEYS = [
  'apexClassAccesses',
  'pageAccesses',
  'flowAccesses',
  'agentAccesses',
  'customPermissions',
  'customMetadataTypeAccesses',
  'customSettingAccesses',
  'externalDataSourceAccesses',
  'externalCredentialPrincipalAccesses',
  'servicePresenceStatusAccesses',
  'emailRoutingAddressAccesses',
  'genComputingSummaryDefAccesses',
  'userPermissions',
  'applicationVisibilities',
] as const;

/** A flat named-access section key (apexClassAccesses, userPermissions, …). */
export type NamedAccessSectionKey = (typeof NAMED_ACCESS_SECTION_KEYS)[number];

/**
 * The "Object Settings" family — the sections that fold into object rows rather
 * than hanging flat off the root. These are view-only section identifiers (the
 * SelectionGraph emits object/field/tab/record-type nodes, not a section node).
 */
export const OBJECT_SETTINGS_SECTION_KEYS = [
  'objectPermissions',
  'fieldPermissions',
  'tabSettings',
  'recordTypeVisibilities',
] as const;

/** An Object Settings family section key. */
export type ObjectSettingsSectionKey = (typeof OBJECT_SETTINGS_SECTION_KEYS)[number];

/** Every renderable section key the panel knows about (flat + Object Settings). */
export type PermissionSetSectionKey = NamedAccessSectionKey | ObjectSettingsSectionKey;
