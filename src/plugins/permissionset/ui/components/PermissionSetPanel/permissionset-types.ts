/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Shared data-contract types for the permission-set visualizer.
 *
 * These mirror the shape produced by `parsePermissionSetXML` in the demo app
 * (the same host→panel contract DatamodelPanel/FlowPanel use). They live in
 * their own module so the two panel designs (Option 1 / Option 2) render the
 * exact same data without either copy owning the contract — the parser shape
 * must never diverge between designs.
 */

import type { SelectableNode } from '@salesforce/metadata-core-sdk';

export interface PermissionSetObjectPerm {
  object: string;
  create: boolean;
  read: boolean;
  edit: boolean;
  del: boolean;
  viewAll: boolean;
  viewAllFields: boolean;
  modifyAll: boolean;
}

export interface PermissionSetFieldPerm {
  field: string;
  readable: boolean;
  editable: boolean;
}

export interface PermissionSetNamedToggle {
  name: string;
  enabled: boolean;
}

export interface PermissionSetTabSetting {
  tab: string;
  visibility: string;
}

/** Stable identifiers for each renderable section. */
export type PermissionSetSectionKey =
  | 'objectPermissions'
  | 'fieldPermissions'
  | 'apexClassAccesses'
  | 'pageAccesses'
  | 'tabSettings'
  | 'recordTypeVisibilities'
  | 'userPermissions'
  | 'customPermissions'
  | 'applicationVisibilities'
  | 'customMetadataTypeAccesses'
  | 'customSettingAccesses'
  | 'externalDataSourceAccesses'
  | 'externalCredentialPrincipalAccesses'
  | 'flowAccesses'
  | 'agentAccesses'
  | 'servicePresenceStatusAccesses'
  | 'genComputingSummaryDefAccesses'
  | 'emailRoutingAddressAccesses';

export interface PermissionSetView {
  label?: string;
  apiName?: string;
  description?: string;
  license?: string;
  hasActivationRequired?: boolean;
  objectPermissions: PermissionSetObjectPerm[];
  fieldPermissions: PermissionSetFieldPerm[];
  apexClassAccesses: PermissionSetNamedToggle[];
  pageAccesses: PermissionSetNamedToggle[];
  tabSettings: PermissionSetTabSetting[];
  recordTypeVisibilities: PermissionSetNamedToggle[];
  userPermissions: PermissionSetNamedToggle[];
  customPermissions: PermissionSetNamedToggle[];
  applicationVisibilities: PermissionSetNamedToggle[];
  customMetadataTypeAccesses: PermissionSetNamedToggle[];
  customSettingAccesses: PermissionSetNamedToggle[];
  externalDataSourceAccesses: PermissionSetNamedToggle[];
  externalCredentialPrincipalAccesses: PermissionSetNamedToggle[];
  flowAccesses: PermissionSetNamedToggle[];
  agentAccesses: PermissionSetNamedToggle[];
  servicePresenceStatusAccesses: PermissionSetNamedToggle[];
  genComputingSummaryDefAccesses: PermissionSetNamedToggle[];
  emailRoutingAddressAccesses: PermissionSetNamedToggle[];
}

export interface PermissionSetPanelProps {
  fileName?: string;
  data?: PermissionSetView;
  error?: string;
  /**
   * Host-forwarded SelectionGraph nodes (vibe-edit). Passed straight through to
   * `useVibeEdit`; undefined/empty means the host gated the feature off (or
   * emits none), so the panel renders without selection UI. Not recomputed
   * client-side — their absence is the feature-off signal.
   */
  selectableNodes?: SelectableNode[];
}

/**
 * An object-permission row with its field-level security folded in (PM feedback:
 * FLS is part of an object's access story, so it sits under the object next to
 * CRUD rather than in a separate section). `synthetic` marks a row that exists
 * only because the set grants field access to an object it has no object-level
 * row for — surfaced with dashed CRUD so nothing is dropped from the audit.
 */
export type ObjectRow = PermissionSetObjectPerm & {
  fields: {
    field: string;
    perm: PermissionSetFieldPerm;
    fieldLower: string;
    qualifiedLower: string;
    grantWordsLower: string;
  }[];
  /** Tab visibility for this object's tab, if the set grants one. */
  tabVisibility?: string;
  /**
   * The RAW `<tab>` name the visibility came from (e.g. "standard-Account" or
   * "Space_Station__c"), retained alongside the stripped object key so the
   * SelectionGraph can key its tabSetting node on the source value. Present iff
   * `tabVisibility` is.
   */
  tabName?: string;
  /** Record types scoped to this object (name = the part after "Object."). */
  recordTypes: { name: string; visible: boolean; nameLower: string; visibilityLower: string }[];
  synthetic?: boolean;
  /**
   * Lowercased haystack combining object name, grant words, nested field
   * names, record-type names, and tab visibility — searched by a single
   * `indexOf` so per-keystroke filtering stays O(N) instead of O(N·M).
   */
  searchHaystack: string;
  /** Lowercased object name — precomputed to skip per-render toLowerCase. */
  objectLower: string;
  /** Lowercased grant words — precomputed so per-row search is a substring test. */
  grantWordsLower: string;
};
