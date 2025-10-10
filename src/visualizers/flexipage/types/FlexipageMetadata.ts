/**
 * Type definitions for Salesforce FlexiPage metadata
 * Migrated from salesforce-metadata-visualizer/src/parser/FlexipageParser.ts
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
