/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Visualizer Plugins Package
 *
 * This package exports visualization plugins (static visualization).
 *
 * Manual Export Pattern:
 * - Each visualization plugin is manually imported and exported
 * - All visualization plugins are instantiated in getAllVisualizers()
 * - Teams maintain their own plugin exports in their folders
 */

// Import visualization plugins (static visualization only)
import { FlexipageVisualizer } from './plugins/flexipage/FlexipageVisualizer';
import { FlowVisualizer } from './plugins/flow/FlowVisualizer';
import { ObjectVisualizer } from './plugins/object/ObjectVisualizer';
import { PermissionSetVisualizer } from './plugins/permissionset/PermissionSetVisualizer';

// Export visualization plugins
export { FlexipageVisualizer } from './plugins/flexipage/FlexipageVisualizer';
export { FlowVisualizer } from './plugins/flow/FlowVisualizer';
export { ObjectVisualizer } from './plugins/object/ObjectVisualizer';
export { PermissionSetVisualizer } from './plugins/permissionset/PermissionSetVisualizer';

// Export parsers
export { FlexipageParser } from './plugins/flexipage/FlexipageParser';
export { FlowParser } from './plugins/flow/FlowParser';
export { ObjectParser } from './plugins/object/ObjectParser';
export { PermissionSetParser } from './plugins/permissionset/PermissionSetParser';

// Export renderers
export { FlexipageRenderer } from './plugins/flexipage/FlexipageRenderer';
export { FlowRenderer } from './plugins/flow/FlowRenderer';
export { ObjectRenderer } from './plugins/object/ObjectRenderer';
export { PermissionSetRenderer } from './plugins/permissionset/PermissionSetRenderer';

// Export types
export type { FlexipageMetadata } from './plugins/flexipage/types/FlexipageMetadata';
export type { FlowMetadata } from './plugins/flow/types/FlowMetadata';
export type { SalesforceObject } from './plugins/object/types/SalesforceObject';
export type { PermissionSetMetadata } from './plugins/permissionset/types/PermissionSetMetadata';

// Import types for function signature
import { IVisualizationPlugin } from '@salesforce/metadata-core-sdk';

/**
 * Get all visualization plugins
 *
 * Returns instances of all visualization plugins (static visualization only).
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
