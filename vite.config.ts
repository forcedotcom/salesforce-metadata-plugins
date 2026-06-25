/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
// Import the build-path constants from the Node-safe `/constants` subpath rather
// than the package barrel: the barrel now re-exports React components that
// `import './x.css'` (the promoted vibe-edit engine), which Node's ESM loader
// cannot evaluate when it loads this config file. The constants subpath has no
// React/CSS in its load path.
import {
  PLUGINS_DIST_DIR,
  PLUGINS_DIR,
  REACT_UI_DIR_NAME,
} from '@salesforce/metadata-core-sdk/constants';

/**
 * Platform CSS injection plugin
 *
 * Injects a link tag to platform.css directly into the HTML during build time.
 *
 * Flow:
 * 1. Plugin processes index.html during build
 * 2. Injects <link rel="stylesheet" href="@dist/design-system/platform.css"> into head
 * 3. Host environment serves the actual platform.css from design-system/ directory
 *
 * @returns Vite plugin configuration
 */
function injectPlatformStyles(): Plugin {
  return {
    name: 'inject-platform-styles',
    transformIndexHtml(html): {
      tags: Array<{ tag: string; attrs: Record<string, string>; injectTo: string }>;
    } {
      return {
        tags: [
          {
            tag: 'link',
            attrs: {
              rel: 'stylesheet',
              /**
               * "@dist" is a placeholder namespace which will be replaced by respective platform's packaged structure to dist folder
               * This helps in keeping path to the styles as per the packaging requirements
               */
              href: '@dist/design-system/platform.css',
              'data-platform-styles': 'true',
            },
            injectTo: 'head',
          },
        ],
      };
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
  const sharedDir = path.resolve(rootDir, 'src/shared');

  const targetOutDir = path.resolve(
    rootDir,
    PLUGINS_DIST_DIR,
    PLUGINS_DIR,
    pluginId,
    REACT_UI_DIR_NAME
  );

  return {
    root: absoluteUiDir, // UI directory is the root for this build
    base: './', // Critical: Relative paths for webview/ui
    plugins: [react(), injectPlatformStyles()],
    resolve: {
      alias: {
        '@shared': sharedDir,
      },
      // Force a single copy of these packages in the bundle. `@xyflow/react` and
      // React both rely on module-level singletons (React's internal dispatcher,
      // React Flow's store/context); when a plugin's `ui/` tree resolves a
      // different copy than a transitive dep, hooks throw "invalid hook call"
      // or React Flow nodes silently fail to register.
      dedupe: ['react', 'react-dom', '@xyflow/react'],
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
          // Keep default naming with hash for all assets (cache busting)
          assetFileNames: 'assets/[name]-[hash][extname]',
        },
      },
    },
  };
});
