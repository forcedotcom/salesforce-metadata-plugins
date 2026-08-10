/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * The canonical section display order — a VALUE the SelectionGraph projection
 * iterates (host/parser graph) AND the panel renders. Lives OUTSIDE `ui/`
 * because Vite wipes `dist/plugins/permissionset/ui/` at build; the parser's
 * static import chain (parser → SelectionGraph → here) must resolve from a
 * surviving location. The UI re-exports this from `ui/.../constants.ts`.
 *
 * (The type is imported type-only from the panel's types module; type imports
 * are erased at compile, so this file has no runtime dependency on `ui/`.)
 */

import type { PermissionSetSectionKey } from '../ui/components/PermissionSetPanel/permissionset-types.js';

/**
 * Canonical presentation order for the sections, by security/access weight —
 * what a reader auditing a permission set cares about, most-impactful first.
 * "Object Settings" leads: it bundles object perms, field-level security, tab
 * visibility, and record types per object (so `tabSettings` and
 * `recordTypeVisibilities` no longer appear as their own top-level sections —
 * they render nested inside each object). Then the UI/executable surface
 * (apex → VF), feature gates (custom perms), powerful org-wide flags (system
 * perms), and finally app permissions.
 *
 * We deliberately do NOT follow the source XML's element order: element order
 * carries no meaning in a permission set (the Metadata API emits blocks
 * alphabetically; hand-authored files are arbitrary), so honoring it would make
 * the same logical permission set look different depending on which tool wrote
 * the file. A fixed order keeps every file predictable and comparable.
 */
export const SECTION_DISPLAY_ORDER: PermissionSetSectionKey[] = [
  'objectPermissions',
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
];
