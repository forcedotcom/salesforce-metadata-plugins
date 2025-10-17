/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * Main Entry Point for Metadata Visualizer Library
 * This library provides visualizer implementations for Salesforce metadata types
 */

import { IMetadataVisualizer } from 'salesforce-metadata-visualizer/sdk';
import { ObjectVisualizer } from './visualizers/object/ObjectVisualizer';
import { FlowVisualizer } from './visualizers/flow/FlowVisualizer';
import { FlexipageVisualizer } from './visualizers/flexipage/FlexipageVisualizer';
import { PermissionSetVisualizer } from './visualizers/permissionset/PermissionSetVisualizer';

/**
 * Returns an array of all available metadata visualizer plugins.
 * This function is the entry point for the `salesforce-metadata-visualizer` extension
 * to discover and load visualizer implementations.
 *
 * @returns Array of visualizer instances
 */
export function getAllPlugins(): IMetadataVisualizer[] {
  return [
    new ObjectVisualizer(), // Priority: 100 - Data Model / ERD
    new FlexipageVisualizer(), // Priority: 125 - Lightning Pages
    new FlowVisualizer(), // Priority: 150 - Process Automation
    new PermissionSetVisualizer(), // Priority: 200 - Security / Permissions
  ];
}

// Re-export individual visualizers for direct access if needed
export { ObjectVisualizer } from './visualizers/object/ObjectVisualizer';
export { FlowVisualizer } from './visualizers/flow/FlowVisualizer';
export { FlexipageVisualizer } from './visualizers/flexipage/FlexipageVisualizer';
export { PermissionSetVisualizer } from './visualizers/permissionset/PermissionSetVisualizer';
