/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Type definitions for Salesforce FlexiPage metadata
 */

export interface SalesforceFlexipage {
  FlexiPage: FlexipageMetadata;
}

export interface FlexipageMetadata {
  type: string;
  sobjectType?: string;
  masterLabel?: string;
  description?: string;
  template: Template;
  flexiPageRegions?: FlexiPageRegion | FlexiPageRegion[];
}

export interface Template {
  name: string;
  properties?: TemplateProperty | TemplateProperty[];
}

export interface TemplateProperty {
  name: string;
  value: string;
}

export interface FlexiPageRegion {
  name: string;
  type?: string;
  mode?: string;
  itemInstances?: ItemInstance | ItemInstance[];
}

export interface ItemInstance {
  componentInstance?: ComponentInstance;
  fieldInstance?: FieldInstance;
}

export interface ComponentInstance {
  componentName: string;
  identifier: string;
  componentInstanceProperties?: ComponentInstanceProperty | ComponentInstanceProperty[];
  visibilityRule?: VisibilityRule;
}

export interface ComponentInstanceProperty {
  name: string;
  value: string;
  type?: string;
  valueList?: ValueList;
}

export interface ValueList {
  valueListItems: ValueListItem | ValueListItem[];
}

export interface ValueListItem {
  value: string | string[];
}

export interface FieldInstance {
  fieldItem: string;
  identifier: string;
  visibilityRule?: VisibilityRule;
  fieldInstanceProperties?: FieldInstanceProperty | FieldInstanceProperty[];
}

export interface FieldInstanceProperty {
  name: string;
  value: string;
}

export interface VisibilityRule {
  booleanFilter?: string;
  criteria: VisibilityRuleCriteria[];
}

export interface VisibilityRuleCriteria {
  leftValue: string;
  operator: string;
  rightValue: string;
}
