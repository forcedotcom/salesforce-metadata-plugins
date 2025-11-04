/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * LWC Preview Plugin
 *
 * This module exports all LWC preview plugin components.
 * Maintained by the LWC Preview Team.
 */

// Main visualizer
export { LwcComponentVisualizer } from './visualizer/LwcComponentVisualizer';

// Parser and renderer
export { LwcComponentParser } from './parser/LwcComponentParser';
export { LwcPreviewRenderer } from './renderer/LwcPreviewRenderer';

// Server components
export { LwrServerManager } from './server/LwrServerManager';
export { ComponentSyncService } from './server/ComponentSyncService';
export type { ComponentSyncConfig } from './server/ComponentSyncService';

// Types
export type {
  LwcComponent,
  LwcComponentFiles,
  LwcComponentMetadata,
  LwcComponentTarget,
  LwcTargetConfig,
  LwcProperty,
} from './types/LwcComponent';

export type { LwrServerConfig, LwrServerStatus, ILwrServer } from './types/LwrServer';
