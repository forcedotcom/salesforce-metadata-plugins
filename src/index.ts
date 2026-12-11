/**
 * Copyright (c) 2026, Salesforce, Inc.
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
import { SchemaVisualizer } from './plugins/schema/SchemaVisualizer.js';
import { AgentVisualizer } from './plugins/agent/AgentVisualizer.js';
import { FlowVisualizer } from './plugins/flow/FlowVisualizer.js';
import { PermissionSetVisualizer } from './plugins/permissionset/PermissionSetVisualizer.js';
import { FlowIntentVisualizer } from './plugins/flowintent/FlowIntentVisualizer.js';
import { KeyValueTableVisualizer } from './plugins/keyvaluetable/KeyValueTableVisualizer.js';
import { ValidationRuleVisualizer } from './plugins/validationrule/ValidationRuleVisualizer.js';

// Export visualization plugins
export { FlexipageVisualizer } from './plugins/flexipage/FlexipageVisualizer.js';
export { SchemaVisualizer } from './plugins/schema/SchemaVisualizer.js';
export { AgentVisualizer } from './plugins/agent/AgentVisualizer.js';
export { FlowVisualizer } from './plugins/flow/FlowVisualizer.js';
export { PermissionSetVisualizer } from './plugins/permissionset/PermissionSetVisualizer.js';
export { FlowIntentVisualizer } from './plugins/flowintent/FlowIntentVisualizer.js';
export { KeyValueTableVisualizer } from './plugins/keyvaluetable/KeyValueTableVisualizer.js';
export { ValidationRuleVisualizer } from './plugins/validationrule/ValidationRuleVisualizer.js';

// Export parsers
export { FlexipageParser } from './plugins/flexipage/FlexipageParser.js';
export { SchemaParser } from './plugins/schema/SchemaParser.js';
export { AgentParser } from './plugins/agent/AgentParser.js';
export { FlowParser } from './plugins/flow/FlowParser.js';
export { PermissionSetParser } from './plugins/permissionset/PermissionSetParser.js';
export { FlowIntentParser } from './plugins/flowintent/FlowIntentParser.js';
export { KeyValueTableParser } from './plugins/keyvaluetable/KeyValueTableParser.js';
export { ValidationRuleParser } from './plugins/validationrule/ValidationRuleParser.js';

// Export types
export type { FlexipageMetadata } from './plugins/flexipage/types/FlexipageMetadata.js';
export type { SchemaERDData } from './plugins/schema/types/SchemaERDData.js';
export type { AgentScriptData } from './plugins/agent/types/AgentScriptData.js';
export type { FlowModel } from './plugins/flow/types/FlowData.js';
export type { PermissionSetData } from './plugins/permissionset/types/PermissionSetData.js';
export type { IntentFlow } from './plugins/flowintent/types/index.js';
export type { KeyValueTableData } from './plugins/keyvaluetable/types/KeyValueTableData.js';
export type { ValidationRuleData } from './plugins/validationrule/types/ValidationRuleData.js';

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
    new SchemaVisualizer(),
    new AgentVisualizer(),
    new FlowVisualizer(),
    new PermissionSetVisualizer(),
    new FlowIntentVisualizer(),
    new KeyValueTableVisualizer(),
    new ValidationRuleVisualizer(),
  ];

  if (!config?.pluginSettings) {
    return all;
  }

  const settings = config.pluginSettings;
  return all.filter((plugin) => {
    const id = plugin.getMetadataPluginInfo().id;
    return settings[id] !== false;
  });
}
