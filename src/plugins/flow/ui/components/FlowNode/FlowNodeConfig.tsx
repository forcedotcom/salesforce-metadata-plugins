/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';

/**
 * Import SLDS utility icons as React components
 * Using Vite's ?react suffix to import SVGs as components
 */
import PlayIcon from '@salesforce-ux/design-system/assets/icons/utility/play.svg?react';
import AssignmentIcon from '@salesforce-ux/design-system/assets/icons/utility/assignment.svg?react';
import DiamondIcon from '@salesforce-ux/design-system/assets/icons/utility/diamond.svg?react';
import LoopIcon from '@salesforce-ux/design-system/assets/icons/utility/loop.svg?react';
import RecordLookupIcon from '@salesforce-ux/design-system/assets/icons/utility/record_lookup.svg?react';
import RecordCreateIcon from '@salesforce-ux/design-system/assets/icons/utility/record_create.svg?react';
import RecordUpdateIcon from '@salesforce-ux/design-system/assets/icons/utility/record_update.svg?react';
import RecordDeleteIcon from '@salesforce-ux/design-system/assets/icons/utility/record_delete.svg?react';
import UndoIcon from '@salesforce-ux/design-system/assets/icons/utility/undo.svg?react';
import ApexIcon from '@salesforce-ux/design-system/assets/icons/utility/apex.svg?react';
import ScreenIcon from '@salesforce-ux/design-system/assets/icons/utility/screen.svg?react';
import FlowAltIcon from '@salesforce-ux/design-system/assets/icons/utility/flow_alt.svg?react';
import WaitsIcon from '@salesforce-ux/design-system/assets/icons/utility/waits.svg?react';
import DataTransformsIcon from '@salesforce-ux/design-system/assets/icons/utility/data_transforms.svg?react';
import RecordCollectionIcon from '@salesforce-ux/design-system/assets/icons/utility/record_collection.svg?react';
import ErrorIcon from '@salesforce-ux/design-system/assets/icons/utility/error.svg?react';
import StageIcon from '@salesforce-ux/design-system/assets/icons/utility/stage.svg?react';
import StepsIcon from '@salesforce-ux/design-system/assets/icons/utility/steps.svg?react';
import TouchActionIcon from '@salesforce-ux/design-system/assets/icons/utility/touch_action.svg?react';

/**
 * Node type configuration with colors and icons
 */
export interface NodeTypeConfig {
  color: string;
  icon: React.ComponentType;
  shape: 'square' | 'circle' | 'diamond';
}

/**
 * Static map of node type to visual configuration
 * Colors match Salesforce Flow Builder:
 * - Teal/Green (#10b981): Start
 * - Pink (#F9548A): Data operations (Record CRUD)
 * - Orange (#DD7A00): Logic and control (Assignment, Decision, Loop)
 * - Navy (#344568): Code execution (Actions, Subflows, Orchestration)
 * - Blue (#1B96FF): User interaction (Screens)
 * - Gray (#6b7280): Other/utility nodes
 *
 * Icons are from @salesforce-ux/design-system utility icon set
 */
export const NODE_TYPE_CONFIG: Record<string, NodeTypeConfig> = {
  FlowStart: {
    color: '#10b981',
    icon: PlayIcon,
    shape: 'circle',
  },
  Assignment: {
    color: '#DD7A00',
    icon: AssignmentIcon,
    shape: 'square',
  },
  Decision: {
    color: '#DD7A00',
    icon: DiamondIcon,
    shape: 'diamond',
  },
  Loop: {
    color: '#DD7A00',
    icon: LoopIcon,
    shape: 'square',
  },
  RecordLookup: {
    color: '#F9548A',
    icon: RecordLookupIcon,
    shape: 'square',
  },
  RecordCreate: {
    color: '#F9548A',
    icon: RecordCreateIcon,
    shape: 'square',
  },
  RecordUpdate: {
    color: '#F9548A',
    icon: RecordUpdateIcon,
    shape: 'square',
  },
  RecordDelete: {
    color: '#F9548A',
    icon: RecordDeleteIcon,
    shape: 'square',
  },
  RecordRollback: {
    color: '#F9548A',
    icon: UndoIcon,
    shape: 'square',
  },
  ActionCall: {
    color: '#344568',
    icon: TouchActionIcon,
    shape: 'square',
  },
  ApexPluginCall: {
    color: '#344568',
    icon: ApexIcon,
    shape: 'square',
  },
  Subflow: {
    color: '#344568',
    icon: FlowAltIcon,
    shape: 'square',
  },
  OrchestratedStage: {
    color: '#344568',
    icon: StageIcon,
    shape: 'square',
  },
  CustomError: {
    color: '#344568',
    icon: ErrorIcon,
    shape: 'square',
  },
  Screen: {
    color: '#1B96FF',
    icon: ScreenIcon,
    shape: 'square',
  },
  CollectionProcessor: {
    color: '#6b7280',
    icon: RecordCollectionIcon,
    shape: 'square',
  },
  Transform: {
    color: '#6b7280',
    icon: DataTransformsIcon,
    shape: 'square',
  },
  Wait: {
    color: '#6b7280',
    icon: WaitsIcon,
    shape: 'square',
  },
  Step: {
    color: '#6b7280',
    icon: StepsIcon,
    shape: 'square',
  },
};
