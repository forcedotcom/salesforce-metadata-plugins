/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Type definitions for Salesforce FlexiPage metadata
 */

export interface FlexipageComponent {
  componentName: string;
  identifier: string;
  componentInstanceProperties: ComponentInstanceProperty[];
  visibility?: FlexipageVisibility;
}

export interface ComponentInstanceProperty {
  name: string;
  type?: string;
  value: string;
}

export interface FlexipageRegion {
  name: string;
  mode?: string;
  type: string;
  itemInstances: ItemInstance[];
  componentInstances: FlexipageComponent[];
}

export interface ItemInstance {
  componentInstance: FlexipageComponent;
  fieldInstance: FieldInstance;
}

export interface FieldInstance {
  fieldInstanceProperties: FieldInstanceProperty[];
  fieldItem: string;
  identifier: string;
}

export interface FieldInstanceProperty {
  name: string;
  value: string;
}

export interface FlexipageMetadata {
  label: string;
  masterLabel: string;
  type: string;
  apiVersion: string;
  template: FlexiPageTemplate;
  sobjectType?: string;
  flexiPageRegions?: FlexipageRegion[];
}

export interface FlexiPageTemplate {
  name: string;
  properties: ComponentInstanceProperty[];
}

export interface SalesforceFlexipage {
  metadata: FlexipageMetadata;
  regions: FlexipageRegion[];
}

export interface FlexipageVisibilityCondition {
  leftValue?: string;
  operator?: string;
  rightValue?: string;
}

export interface FlexipageVisibility {
  conditionLogic?: string;
  conditions: FlexipageVisibilityCondition[];
}
