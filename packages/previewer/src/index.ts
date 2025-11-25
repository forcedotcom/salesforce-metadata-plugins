/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * Previewer Plugins Package
 *
 * This package exports only preview plugins (live component previews).
 * Visualization plugins are exported from the visualizer package.
 *
 * Manual Export Pattern:
 * - Each preview plugin is manually imported and exported
 * - All preview plugins are instantiated in getAllPreviewers()
 * - Teams maintain their own plugin exports in their folders
 */

// Import preview plugins (live preview only)
import { ReactComponentVisualizer } from '../../../src/plugins/react/previewer/visualizer/ReactComponentVisualizer';

// Export preview plugins
export { ReactComponentVisualizer } from '../../../src/plugins/react/previewer/visualizer/ReactComponentVisualizer';

// Export parsers
export { ReactComponentParser } from '../../../src/plugins/react/previewer/parser/ReactComponentParser';

// Export renderers
export { ReactPreviewRenderer } from '../../../src/plugins/react/previewer/renderer/ReactPreviewRenderer';

// Export runtime adapters
export { ReactRuntime } from '../../../src/plugins/react/previewer/runtime/ReactRuntime';

// Export server components (for advanced use cases)
export { ReactDevServerManager } from '../../../src/plugins/react/previewer/server/ReactDevServerManager';

// Export types
export type { ReactComponent } from '../../../src/plugins/react/previewer/types/ReactComponent';

// Import types for function signature
import { IPreviewPlugin } from 'salesforce-metadata-visualizer-core/sdk';

/**
 * Get all preview plugins
 *
 * Returns instances of all preview plugins (live component previews).
 * Visualization plugins are exported from the visualizer package.
 *
 * @returns Array of preview plugin instances
 */
export function getAllPreviewers(): IPreviewPlugin[] {
  return [new ReactComponentVisualizer()];
}
