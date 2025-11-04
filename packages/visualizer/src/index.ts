/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * Visualizer Plugins Package
 *
 * This package exports only visualization plugins (static visualization).
 * Preview plugins are exported from the previewer package.
 *
 * Manual Export Pattern:
 * - Each visualization plugin is manually imported and exported
 * - All visualization plugins are instantiated in getAllVisualizers()
 * - Teams maintain their own plugin exports in their folders
 */

// Import visualization plugins (static visualization only)
import { FlexipageVisualizer } from '../../../src/plugins/flexipage/visualizer/FlexipageVisualizer';
import { FlowVisualizer } from '../../../src/plugins/flow/visualizer/FlowVisualizer';
import { ObjectVisualizer } from '../../../src/plugins/object/visualizer/ObjectVisualizer';
import { PermissionSetVisualizer } from '../../../src/plugins/permissionset/visualizer/PermissionSetVisualizer';

// Export visualization plugins
export { FlexipageVisualizer } from '../../../src/plugins/flexipage/visualizer/FlexipageVisualizer';
export { FlowVisualizer } from '../../../src/plugins/flow/visualizer/FlowVisualizer';
export { ObjectVisualizer } from '../../../src/plugins/object/visualizer/ObjectVisualizer';
export { PermissionSetVisualizer } from '../../../src/plugins/permissionset/visualizer/PermissionSetVisualizer';

// Export parsers
export { FlexipageParser } from '../../../src/plugins/flexipage/visualizer/FlexipageParser';
export { FlowParser } from '../../../src/plugins/flow/visualizer/FlowParser';
export { ObjectParser } from '../../../src/plugins/object/visualizer/ObjectParser';
export { PermissionSetParser } from '../../../src/plugins/permissionset/visualizer/PermissionSetParser';

// Export renderers
export { FlexipageRenderer } from '../../../src/plugins/flexipage/visualizer/FlexipageRenderer';
export { FlowRenderer } from '../../../src/plugins/flow/visualizer/FlowRenderer';
export { ObjectRenderer } from '../../../src/plugins/object/visualizer/ObjectRenderer';
export { PermissionSetRenderer } from '../../../src/plugins/permissionset/visualizer/PermissionSetRenderer';

// Export types
export type { FlexipageMetadata } from '../../../src/plugins/flexipage/visualizer/types/FlexipageMetadata';
export type { FlowMetadata } from '../../../src/plugins/flow/visualizer/types/FlowMetadata';
export type { SalesforceObject } from '../../../src/plugins/object/visualizer/types/SalesforceObject';
export type { PermissionSetMetadata } from '../../../src/plugins/permissionset/visualizer/types/PermissionSetMetadata';

// Import types for function signature
import { IVisualizationPlugin } from 'salesforce-metadata-visualizer-core/sdk';

/**
 * Get all visualization plugins
 *
 * Returns instances of all visualization plugins (static visualization only).
 * Preview plugins are exported from the previewer package.
 *
 * @returns Array of visualization plugin instances
 */
export function getAllVisualizers(): IVisualizationPlugin[] {
  return [
    new FlexipageVisualizer(),
    new FlowVisualizer(),
    new ObjectVisualizer(),
    new PermissionSetVisualizer(),
  ];
}
