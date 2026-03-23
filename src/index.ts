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
import { FlexipageVisualizer } from './plugins/flexipage/FlexipageVisualizer.js';
import { FlowVisualizer } from './plugins/flow/FlowVisualizer.js';
import { ObjectVisualizer } from './plugins/object/ObjectVisualizer.js';
import { PermissionSetVisualizer } from './plugins/permissionset/PermissionSetVisualizer.js';
import { SchemaVisualizer } from './plugins/schema/SchemaVisualizer.js';

// Export visualization plugins
export { FlexipageVisualizer } from './plugins/flexipage/FlexipageVisualizer.js';
export { FlowVisualizer } from './plugins/flow/FlowVisualizer.js';
export { ObjectVisualizer } from './plugins/object/ObjectVisualizer.js';
export { PermissionSetVisualizer } from './plugins/permissionset/PermissionSetVisualizer.js';
export { SchemaVisualizer } from './plugins/schema/SchemaVisualizer.js';

// Export parsers
export { FlexipageParser } from './plugins/flexipage/FlexipageParser.js';
export { FlowParser } from './plugins/flow/FlowParser.js';
export { ObjectParser } from './plugins/object/ObjectParser.js';
export { PermissionSetParser } from './plugins/permissionset/PermissionSetParser.js';
export { SchemaParser } from './plugins/schema/SchemaParser.js';

// Export types
export type { FlexipageMetadata } from './plugins/flexipage/types/FlexipageMetadata.js';
export type { FlowMetadata } from './plugins/flow/types/FlowMetadata.js';
export type { SalesforceObject } from './plugins/object/types/SalesforceObject.js';
export type { PermissionSetMetadata } from './plugins/permissionset/types/PermissionSetMetadata.js';
export type { SchemaERDData } from './plugins/schema/types/SchemaERDData.js';

// Import types for function signature
import { IVisualizationPlugin, PluginConfig } from '@salesforce/metadata-core-sdk';

/**
 * Get all visualization plugins
 *
 * Returns instances of all visualization plugins (static visualization only).
 * When a PluginConfig is provided, plugins can be disabled via
 * pluginSettings['<pluginId>'] = false. All plugins are enabled by default.
 *
 * @param config - Optional configuration for filtering plugins
 * @returns Array of visualization plugin instances
 */
export function getAllVisualizers(config?: PluginConfig): IVisualizationPlugin[] {
  const all: IVisualizationPlugin[] = [
    new FlexipageVisualizer(),
    new FlowVisualizer(),
    new ObjectVisualizer(),
    new PermissionSetVisualizer(),
    new SchemaVisualizer(),
  ];

  if (!config?.pluginSettings) {
    return all;
  }

  return all.filter((plugin) => {
    const id = plugin.getMetadataPluginInfo().id;
    return config.pluginSettings![id] !== false;
  });
}
