/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { PLUGINS_DIST_DIR, PLUGINS_DIR, REACT_UI_DIR_NAME } from '@salesforce/metadata-core-sdk';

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
    plugins: [react()],
    base: './', // Critical: Relative paths for webview/ui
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
    },
  };
});
