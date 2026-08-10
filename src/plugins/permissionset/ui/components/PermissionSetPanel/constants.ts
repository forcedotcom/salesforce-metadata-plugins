/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Static constants for the permission-set panel: fonts, labels, section order,
 * column geometry, and animation timings. Kept together (rather than sprinkled
 * through the panel modules) so a tweak to one dimension can be made and audited
 * in one place.
 */

import type { PermissionSetSectionKey } from './permissionset-types';

export const FONT =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

/**
 * Curated API-name → official Salesforce label map for the common user
 * permissions (PM feedback: lead with the friendly name, not the raw API name).
 * Keys are the permission-set metadata `<name>` values, which are unprefixed
 * (e.g. `ApiEnabled`, not the SObject-field form `PermissionsApiEnabled`). Only
 * the frequent/ambiguous ones need an entry — anything unmapped falls back to
 * de-camelCasing the name (see {@link friendlyPermissionName}), which reads
 * well for the long tail. Entries mainly fix acronym casing (API) and the
 * plural/prose wording Setup uses.
 */
export const USER_PERMISSION_LABELS: Record<string, string> = {
  ApiEnabled: 'API Enabled',
  ApiUserOnly: 'API User Only',
  ExportReport: 'Export Reports',
  ViewEventLogFiles: 'View Event Log Files',
  ViewAllData: 'View All Data',
  ModifyAllData: 'Modify All Data',
  ManageUsers: 'Manage Users',
  ViewSetup: 'View Setup and Configuration',
  CustomizeApplication: 'Customize Application',
  AuthorApex: 'Author Apex',
  BulkApiHardDelete: 'Bulk API Hard Delete',
  ViewAllUsers: 'View All Users',
  ManageProfilesPermissionsets: 'Manage Profiles and Permission Sets',
  ResetPasswords: 'Reset User Passwords and Unlock Users',
  ViewEncryptedData: 'View Encrypted Data',
  TransferAnyEntity: 'Transfer Record',
  TransferAnyLead: 'Transfer Leads',
};

export const SECTION_TITLES: Record<PermissionSetSectionKey, string> = {
  // "Object Settings" is the Setup mental model: a per-object bundle of object
  // permissions + field-level security + tab visibility + record types, all
  // folded onto their object rather than split into separate top-level lists.
  objectPermissions: 'Object Settings',
  fieldPermissions: 'Field Permissions',
  apexClassAccesses: 'Apex Class Access',
  pageAccesses: 'Visualforce Page Access',
  tabSettings: 'Tab Settings',
  recordTypeVisibilities: 'Record Type Visibility',
  // Setup labels metadata's `userPermissions` as "System Permissions"; match
  // what admins actually see.
  userPermissions: 'System Permissions',
  customPermissions: 'Custom Permissions',
  // Setup lists apps the set turns on under "Assigned Apps" (driven by
  // applicationVisibilities/<visible>) — not "App Permissions", which is a
  // different Setup section entirely.
  applicationVisibilities: 'Assigned Apps',
  customMetadataTypeAccesses: 'Custom Metadata Types',
  customSettingAccesses: 'Custom Setting Definitions',
  externalDataSourceAccesses: 'External Data Sources',
  externalCredentialPrincipalAccesses: 'External Credential Principal Access',
  flowAccesses: 'Flow Access',
  agentAccesses: 'Agent Access',
  servicePresenceStatusAccesses: 'Service Presence Status Access',
  genComputingSummaryDefAccesses: 'Generative Computing Summary Access',
  emailRoutingAddressAccesses: 'Email Routing Address Access',
};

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

// The object table uses a fixed layout so the nested detail — which is NOT a
// table (it's flex rows so it can be height-animated) — can mirror the exact
// same column geometry and keep every tick aligned under its heading. Each tick
// column is sized to its header text (tight around short labels like Read/Edit,
// a little wider for "View All Fields") so the checks sit close to their heading
// and the Object column keeps a generous fixed width for long API names.
//   Object col: fixed at OBJECT_COL_MIN — long names never wrap into the next
//   column; if the panel is narrower than the full table, the section body
//   scrolls horizontally (see OBJECT_TABLE_MIN_WIDTH below).
//   tick cols: per-column widths (see OBJ_COL_WIDTHS)
export const OBJECT_COL_MIN = 320;
// Per-column tick widths, keyed by the OBJ_COLS `col` id — just wide enough for
// each header on one line plus a little breathing room around the tick.
export const OBJ_COL_WIDTHS: Record<string, number> = {
  create: 74,
  read: 62,
  edit: 58,
  del: 70,
  viewAll: 82,
  viewAllFields: 112,
  modifyAll: 92,
};
// The 7 tick-column widths in table order (Create…View All Fields), so the
// flex-based nested field rows line their Read/Edit cells up with the header
// columns.
export const TICK_COL_WIDTHS = [
  OBJ_COL_WIDTHS.create,
  OBJ_COL_WIDTHS.read,
  OBJ_COL_WIDTHS.edit,
  OBJ_COL_WIDTHS.del,
  OBJ_COL_WIDTHS.viewAll,
  OBJ_COL_WIDTHS.modifyAll,
  OBJ_COL_WIDTHS.viewAllFields,
];

// The table's floor width: below this the header labels would have to wrap, so
// the surrounding container scrolls horizontally instead of letting it break.
export const OBJECT_TABLE_MIN_WIDTH =
  OBJECT_COL_MIN + Object.values(OBJ_COL_WIDTHS).reduce((a, b) => a + b, 0);

// Left padding for nested content inside an expanded object, so the hierarchy
// reads at a glance: subgroup eyebrows sit under the object name, field /
// record-type / tab names indent one step deeper again.
export const NESTED_HEADER_PAD = 40;
export const NESTED_ROW_PAD = 56;

/** Standard easing/duration for the height + fade reveal, shared by both levels. */
export const REVEAL_TRANSITION =
  'grid-template-rows 260ms cubic-bezier(0.4, 0, 0.2, 1), opacity 200ms ease';
