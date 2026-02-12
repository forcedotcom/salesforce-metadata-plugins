/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { PLUGINS_DIST_DIR, PLUGINS_DIR, REACT_UI_DIR_NAME } from '@salesforce/metadata-core-sdk';

// Constants for platform-styles virtual module
const VIRTUAL_MODULE_PREFIX = '\0'; // Vite convention: '\0' prefix marks resolved virtual modules
const PLATFORM_STYLES_ID = '@platform-styles.css';

/**
 * Platform CSS virtual module plugin
 *
 * Creates a virtual module '@platform-styles.css' that can be imported in plugin code.
 * This generates a CSS file placeholder that will be replaced with actual platform-specific
 * CSS by the host environment at runtime.
 *
 * Flow:
 * 1. Plugins import '@platform-styles.css'
 * 2. Vite builds this as a CSS chunk with fixed name 'platform-styles.css'
 * 3. Host environment replaces references to this file with actual platform.css
 *
 * @returns Vite plugin configuration
 */
function platformStyles(): Plugin {
  const resolvedVirtualModuleId = VIRTUAL_MODULE_PREFIX + PLATFORM_STYLES_ID;

  return {
    name: 'platform-styles',
    resolveId(id: string): string | null {
      if (id === PLATFORM_STYLES_ID) {
        return resolvedVirtualModuleId;
      }
      return null;
    },
    load(id: string): string | null {
      if (id === resolvedVirtualModuleId) {
        // Return CSS content - placeholder that will be replaced by host environment
        return `/* Platform styles placeholder - replaced by host environment with actual platform.css */`;
      }
      return null;
    },
  };
}

/**
 * Shared Vite configuration for all plugins for the visualization.
 *
 * This config is used by all plugins. The ui directory is passed via
 * UI_DIR environment variable by the build script.
 *
 * Usage:
 *   UI_DIR=src/plugins/{pluginId}/ui npx vite build --config vite.config.ts
 */
export default defineConfig(({ mode: _mode }) => {
  // Get ui directory and plugin ID from environment variables (set by build script)
  const uiDir = process.env.UI_DIR;
  const pluginId = process.env.PLUGIN_ID;

  if (!uiDir) {
    throw new Error(
      'UI_DIR environment variable is required. ' +
        'This config should be called by the build script, not directly.'
    );
  }

  if (!pluginId) {
    throw new Error(
      'PLUGIN_ID environment variable is required. ' +
        'This config should be called by the build script, not directly.'
    );
  }

  const absoluteUiDir = path.resolve(process.cwd(), uiDir);
  const rootDir = process.cwd(); // Root of plugins repository

  const targetOutDir = path.resolve(
    rootDir,
    PLUGINS_DIST_DIR,
    PLUGINS_DIR,
    pluginId,
    REACT_UI_DIR_NAME
  );

  return {
    root: absoluteUiDir, // UI directory is the root for this build
    plugins: [react(), platformStyles()],
    base: './', // Critical: Relative paths for embedded UI rendering
    resolve: {
      alias: {
        // No aliases needed - HtmlVizGenerator is imported via package exports
      },
    },
    build: {
      outDir: targetOutDir, // Output directly to dist/plugins/{pluginId}/ui/
      assetsDir: 'assets',
      sourcemap: false,
      emptyOutDir: true, // Clean the output directory before building
      commonjsOptions: {
        transformMixedEsModules: true,
      },
      rollupOptions: {
        output: {
          assetFileNames: (assetInfo): string => {
            // Use fixed name for platform-styles CSS (no hash for predictable naming)
            // This allows the host environment to reliably detect and replace platform-styles references
            if (assetInfo.name === 'platform-styles.css') {
              return 'assets/platform-styles.css';
            }
            // Keep default naming with hash for other assets (cache busting)
            return 'assets/[name]-[hash][extname]';
          },
          manualChunks(id: string): string | null {
            // Create separate chunk for platform styles virtual module
            // This ensures platform-styles gets its own CSS file that can be replaced by the host
            if (id === VIRTUAL_MODULE_PREFIX + PLATFORM_STYLES_ID) {
              return 'platform-styles';
            }
            return null;
          },
        },
      },
    },
  };
});
