/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * Generic Visualizer Preview Script
 *
 * Generates a browser-viewable HTML file from any metadata visualizer.
 *
 * Usage:
 *   npm run visualizer permissionset
 *   npm run visualizer permissionset path/to/custom.permissionset-meta.xml
 *   npm run visualizer object
 *   npm run visualizer flow
 */

import * as fs from 'fs';
import * as path from 'path';

// Mock the vscode module before any imports that need it
import Module from 'module';
const originalRequire = Module.prototype.require;
const vscodeMockPath = path.join(__dirname, 'vscode-mock.js');
Module.prototype.require = function (this: any, id: string) {
  if (id === 'vscode') {
    // Return a minimal vscode mock using absolute path
    return originalRequire.apply(this, [vscodeMockPath]);
  }
  // eslint-disable-next-line prefer-rest-params
  return originalRequire.apply(this, arguments as any);
};
import { exec } from 'child_process';
import { getAllVisualizers } from '../src/index-visualizer';
import { VisualizationContext, IMetadataVisualizer } from 'salesforce-metadata-visualizer/sdk';

// Build visualizer mapping dynamically from plugin metadata
const plugins = getAllVisualizers();

interface VisualizerConfig {
  instance: IMetadataVisualizer;
  extension: string;
  sampleDir: string;
}

const VISUALIZERS: Record<string, VisualizerConfig> = {};

// Dynamically build the visualizers mapping from plugin metadata
for (const plugin of plugins) {
  // Extract type name from the plugin ID (e.g., 'salesforce.permissionset' -> 'permissionset')
  const typeName = plugin.metadata.id.split('.').pop() || '';

  // Get the file extension from filePatterns (e.g., ['.permissionset-meta.xml'])
  const extension = plugin.metadata.filePatterns[0];

  // Infer sample directory from the visualizer class location
  // Pattern: src/plugins/{type}/visualizer/__tests__/sample
  const sampleDir = `src/plugins/${typeName}/visualizer/__tests__/sample`;

  VISUALIZERS[typeName] = {
    instance: plugin,
    extension,
    sampleDir,
  };
}

type VisualizerType = keyof typeof VISUALIZERS;

/**
 * Extract external dependencies (CDN scripts, stylesheets) from content HTML
 * Many visualizers include external dependencies in their full HTML that aren't
 * returned by getScripts() (which only returns inline scripts)
 */
function extractExternalDependencies(content: string): string {
  const externalDeps: string[] = [];

  // Extract external script tags (those with src attribute)
  const scriptMatches = content.match(/<script[^>]+src=["'][^"']+["'][^>]*><\/script>/gi) || [];
  externalDeps.push(...scriptMatches);

  // Extract stylesheet links
  const linkMatches = content.match(/<link[^>]+rel=["']stylesheet["'][^>]*>/gi) || [];
  externalDeps.push(...linkMatches);

  // Extract preconnect links (for fonts, etc.)
  const preconnectMatches = content.match(/<link[^>]+rel=["']preconnect["'][^>]*>/gi) || [];
  externalDeps.push(...preconnectMatches);

  return externalDeps.join('\n  ');
}

/**
 * Find the first sample file in the visualizer's sample directory
 */
function findSampleFile(sampleDir: string, extension: string): string | undefined {
  const fullPath = path.join(__dirname, '..', sampleDir);

  if (!fs.existsSync(fullPath)) {
    return undefined;
  }

  const files = fs.readdirSync(fullPath);
  const sampleFile = files.find((f) => f.endsWith(extension));

  return sampleFile ? path.join(fullPath, sampleFile) : undefined;
}

/**
 * Generate HTML preview for a visualizer
 */
async function generateVisualizer(type: VisualizerType, filePath?: string): Promise<void> {
  const config = VISUALIZERS[type];

  if (!config) {
    console.error(`❌ Unknown visualizer type: ${type}`);
    console.error(`   Available types: ${Object.keys(VISUALIZERS).join(', ')}`);
    process.exit(1);
  }

  // Determine the file to preview
  let targetFile = filePath;
  if (!targetFile) {
    targetFile = findSampleFile(config.sampleDir, config.extension);
    if (!targetFile) {
      console.error(`❌ No sample file found in ${config.sampleDir}`);
      console.error(`   Please provide a file path or add a sample file.`);
      process.exit(1);
    }
    console.log(`📄 Using default sample: ${path.relative(process.cwd(), targetFile)}`);
  }

  // Verify file exists
  if (!fs.existsSync(targetFile)) {
    console.error(`❌ File not found: ${targetFile}`);
    process.exit(1);
  }

  console.log(`\n🔧 Generating preview for ${type}...`);
  console.log(`   File: ${path.basename(targetFile)}`);

  try {
    // Get the visualizer instance
    const visualizer = config.instance;

    // Parse the metadata file
    console.log('   Parsing metadata...');
    const metadata = await visualizer.parser.parse(targetFile);

    // Create a minimal visualization context with mocked VS Code objects
    const context = {
      theme: 'dark' as const,
      filePath: targetFile,
      fileName: path.basename(targetFile),
      extensionUri: { fsPath: __dirname, scheme: 'file', path: __dirname } as any,
      panel: {} as any,
      extensionContext: {} as any,
      config: {} as any,
    } as VisualizationContext;

    // Render the visualization
    console.log('   Rendering visualization...');
    const content = await visualizer.renderer.render(metadata as any, context);
    const styles = visualizer.renderer.getStyles ? visualizer.renderer.getStyles() : '';
    const scripts = visualizer.renderer.getScripts ? visualizer.renderer.getScripts() : '';

    // Extract external dependencies by checking if the renderer has a helper with generateHTML()
    // This gets us the full HTML which includes external script/stylesheet dependencies
    let externalDeps = '';
    const renderer = visualizer.renderer as any;
    if (renderer.diagramGenerator?.generateHTML) {
      // Flow/Object visualizers with diagram generators
      const fullHTML = renderer.diagramGenerator.generateHTML(metadata, context.fileName || '');
      externalDeps = extractExternalDependencies(fullHTML);
    } else if (renderer.erdPanel?.generateHTML) {
      // Object visualizer with ERD panel
      const fullHTML = renderer.erdPanel.generateHTML('', [], undefined);
      externalDeps = extractExternalDependencies(fullHTML);
    }
    // Otherwise, no external dependencies needed

    // Generate complete HTML with browser-compatible vscode API mock
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${visualizer.metadata.name} - Preview</title>
  ${externalDeps}
  <style>${styles}</style>
</head>
<body>
  ${content}
  <script>
    // Mock VS Code API for browser preview
    const vscode = {
      postMessage: (message) => {
        console.log('[Preview] VS Code message (mocked):', message);
      },
      getState: () => {
        console.log('[Preview] VS Code getState (mocked)');
        return {};
      },
      setState: (state) => {
        console.log('[Preview] VS Code setState (mocked):', state);
      }
    };
    
    // Make it globally available
    window.acquireVsCodeApi = () => vscode;
    
    // Inject the visualizer scripts
    ${scripts}
  </script>
</body>
</html>`;

    // Save to preview-output.html
    const outputPath = path.join(__dirname, '..', 'preview-output.html');
    fs.writeFileSync(outputPath, html, 'utf-8');

    console.log(`\n✅ Preview generated successfully!`);
    console.log(`   Output: ${outputPath}`);

    // Open in browser
    openInBrowser(outputPath);
  } catch (error) {
    console.error(`\n❌ Error generating preview:`, error);
    process.exit(1);
  }
}

/**
 * Open HTML file in default browser (cross-platform)
 */
function openInBrowser(filePath: string): void {
  const command =
    process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start' : 'xdg-open';

  exec(`${command} "${filePath}"`, (error) => {
    if (error) {
      console.log(`\n⚠️  Could not automatically open browser.`);
      console.log(`   Please open this file manually: ${filePath}`);
    } else {
      console.log(`\n🌐 Opening in browser...`);
    }
  });
}

/**
 * Display usage information
 */
function showUsage(): void {
  // Build dynamic type list from available visualizers
  const typesList = Object.entries(VISUALIZERS)
    .map(([type, config]) => `  ${type.padEnd(15)} - ${config.instance.metadata.description}`)
    .join('\n');

  const exampleType = Object.keys(VISUALIZERS)[0];
  const exampleExt = VISUALIZERS[exampleType]?.extension || '';

  console.log(`
Usage: npm run visualizer <type> [file]

Available Types:
${typesList}

Examples:
  npm run visualizer ${exampleType}
  npm run visualizer ${exampleType} src/plugins/${exampleType}/visualizer/__tests__/sample/MySample${exampleExt}
  `);
}

// Main execution
const args = process.argv.slice(2);

if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
  showUsage();
  process.exit(0);
}

const type = args[0] as VisualizerType;
const filePath = args[1];

generateVisualizer(type, filePath);
