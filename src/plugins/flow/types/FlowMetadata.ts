/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Type definitions for Salesforce Flow metadata
 */

export interface FlowElement {
  name: string;
  label: string;
  type: string;
  locationX?: number;
  locationY?: number;
  connector?: string;
  defaultConnector?: string;
  rules?: FlowRule[];
  fields?: any[];
  inputAssignments?: any[];
  filters?: any[];
  object?: string;
  description?: string;
}

export interface FlowRule {
  name: string;
  label: string;
  connector?: string;
  conditions?: any[];
}

export interface FlowVariable {
  name: string;
  label: string;
  dataType: string;
  isInput: boolean;
  isOutput: boolean;
  isCollection: boolean;
  objectType?: string;
}

export interface FlowChoice {
  name: string;
  choiceText: string;
  dataType: string;
  value: string;
}

export interface FlowMetadata {
  label: string;
  description?: string;
  apiVersion: string;
  processType: string;
  status: string;
}

export interface SalesforceFlow {
  metadata: FlowMetadata;
  elements: FlowElement[];
  variables: FlowVariable[];
  choices: FlowChoice[];
  startElement?: string;
}
