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
  | 'applicationVisibilities';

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
  /**
   * Section keys in the order their elements first appear in the source XML.
   * Retained as an honest record of the file's own authoring order, but NOT
   * used to drive rendering — the panel presents sections in a fixed,
   * security-weighted order (see SECTION_DISPLAY_ORDER) so every permission set
   * reads consistently regardless of how its file was written.
   */
  sectionOrder: PermissionSetSectionKey[];
}

export interface PermissionSetPanelProps {
  fileName?: string;
  pluginName?: string;
  data?: PermissionSetView;
  error?: string;
}
