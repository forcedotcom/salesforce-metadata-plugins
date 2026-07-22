/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * User-facing string constants for the flow parser output. Kept centralized so
 * localization or copy tweaks touch one file.
 */

/** Detail-group titles shown on the element inspector. */
export const DETAIL_TITLES = {
  faultHandling: 'Fault Handling',
  startConfiguration: 'Start Configuration',
  entryConditions: 'Entry Conditions',
  loopThrough: 'Loop Through This Collection',
  transform: 'Transform',
  pauseConditions: 'Pause Conditions',
  screenComponents: 'Screen Components',
  setInputValues: 'Set Input Values',
  storeOutputValues: 'Store Output Values',
  setVariableValues: 'Set Variable Values',
  setFieldValues: 'Set Field Values',
  fieldsToStore: 'Fields to Store',
  howManyToStore: 'How Many Records to Store',
  action: 'Action',
  subflow: 'Subflow',
  steps: 'Steps',
} as const;

/** Synthetic node ids used by the parser. */
export const FLOW_START = 'FLOW_START';
export const FLOW_END = 'FLOW_END';

/** Fallback labels for connector routing. */
export const CONNECTOR_LABELS = {
  fault: 'Fault',
  defaultOutcome: 'Default Outcome',
  defaultPath: 'Default Path',
  runImmediately: 'Run Immediately',
  scheduledPath: 'Scheduled Path',
  loopForEach: 'For Each',
  loopAfterLast: 'After Last',
} as const;
