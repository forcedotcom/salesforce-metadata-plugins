/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * LWC Component Visualizer Plugin
 *
 * This plugin provides live preview of Lightning Web Components using LWR.
 * It is maintained independently by the LWC Preview Team.
 *
 * @author LWC Preview Team
 */

import {
  BasePreviewPlugin,
  PluginMetadata,
  IMetadataParser,
  IMetadataRenderer,
  WebviewMessage,
} from 'salesforce-metadata-visualizer-core/sdk';
import { IPlatformContext } from 'salesforce-metadata-visualizer-core';
import { LwcComponent } from '../types/LwcComponent';
import { LwcComponentParser } from '../parser/LwcComponentParser';
import { LwcPreviewRenderer } from '../renderer/LwcPreviewRenderer';
import { LwrRuntime } from '../runtime/LwrRuntime';

/**
 * LWC Component Preview Plugin
 *
 * Provides live preview of Lightning Web Components using LWR (Lightning Web Runtime).
 */
export class LwcComponentVisualizer extends BasePreviewPlugin<LwcComponent> {
  /**
   * Plugin metadata
   */
  readonly metadata: PluginMetadata = {
    id: 'salesforce.lwc',
    name: 'Lightning Web Component Preview',
    version: '1.0.0',
    description: 'Live preview of Lightning Web Components using LWR',
    author: 'LWC Preview Team',
    filePatterns: ['**/lwc/**/*.js', '**/lwc/**/*.html', '**/lwc/**/*.css'],
    icon: 'lightning',
    priority: 100, // High priority for LWC files
    tags: ['lwc', 'component', 'preview', 'lightning'],
  };

  /**
   * Parser: Extracts component metadata from LWC files
   */
  readonly parser: IMetadataParser<LwcComponent>;

  /**
   * Renderer: Generates iframe preview container
   */
  readonly renderer: IMetadataRenderer<LwcComponent>;

  /**
   * Runtime: Manages LWR server and component syncing
   */
  readonly runtime: LwrRuntime;

  constructor() {
    super();
    this.parser = new LwcComponentParser();
    this.renderer = new LwcPreviewRenderer(this); // Pass visualizer reference to renderer
    // Runtime will be initialized in initialize() - logger not available yet
    // Create a temporary logger that will be replaced in initialize()
    this.runtime = new LwrRuntime({
      debug: console.debug.bind(console),
      info: console.info.bind(console),
      warn: console.warn.bind(console),
      error: console.error.bind(console),
      success: console.log.bind(console),
      log: console.log.bind(console),
    } as any);
  }

  /**
   * Initialize plugin with platform context
   * Called once by framework during plugin registration
   */
  async initialize(context: IPlatformContext): Promise<void> {
    await super.initialize(context);

    // Update runtime logger now that we have the proper logger
    if ('setLogger' in this.runtime && typeof (this.runtime as any).setLogger === 'function') {
      (this.runtime as any).setLogger(this.logger);
    }

    // Initialize runtime
    await this.runtime.initialize(context);

    // Initialize parser with context
    if ('initialize' in this.parser && typeof (this.parser as any).initialize === 'function') {
      await (this.parser as any).initialize(context);
    }

    this.logger.info('LWC Component Preview plugin initialized');
  }

  /**
   * Check if plugin can handle file
   * Called by framework to find the right plugin for a file
   */
  canHandle(filePath: string): boolean {
    // Must be a .js, .html, or .css file inside lwc/ directory
    const normalizedPath = filePath.replace(/\\/g, '/');
    const isInLwcDir = /\/lwc\/[^/]+\//.test(normalizedPath);
    const isLwcFile = /\.(js|html|css)$/.test(filePath);

    // Exclude test files and meta.xml
    const isTestFile = /__tests__|\.test\./i.test(filePath);
    const isMetaXml = filePath.endsWith('-meta.xml');

    return isInLwcDir && isLwcFile && !isTestFile && !isMetaXml;
  }

  /**
   * Handle messages from webview (for interactive features)
   */
  async handleMessage(message: WebviewMessage): Promise<any> {
    const payload = message.payload || {};

    switch (message.command) {
      case 'refresh':
        // Refresh component (re-sync)
        this.logger.info('Refresh command received');
        return { status: 'refreshed' };

      case 'openInBrowser': {
        // Open preview in external browser
        const previewUrl = payload.url;
        if (previewUrl) {
          // Use runtime to get preview URL
          const component = await this.parser.parse(payload.filePath);
          const url = await this.runtime.generatePreviewUrl(component);
          // Open in browser (would need platform context)
          return { status: 'opened', url };
        }
        return { status: 'error', message: 'No URL provided' };
      }

      case 'stopServer':
        // Stop LWR server
        await this.runtime.stopServer();
        return { status: 'stopped' };

      default:
        this.logger.warn(`Unknown command: ${message.command}`);
        return { status: 'unknown', command: message.command };
    }
  }

  /**
   * Cleanup resources
   */
  dispose(): void {
    this.logger.info('Disposing LWC Component Preview plugin');
    this.runtime.dispose();
    super.dispose();
  }

  /**
   * Custom method to ensure LWR server is started and component is synced
   * This should be called before rendering
   */
  async preparePreview(component: LwcComponent): Promise<void> {
    try {
      this.logger.info('=== preparePreview START ===');
      this.logger.info(`Component: ${component.name}`);

      // 1. Ensure server is running
      await this.runtime.startServer({});
      this.logger.info('✓ LWR server running');

      // 2. Sync component to LWR modules
      await this.runtime.syncComponent(component);
      this.logger.info(`✓ Component synced: ${component.name}`);

      // 3. Generate and store preview URL
      const previewUrl = await this.runtime.generatePreviewUrl(component);
      component.previewUrl = previewUrl;

      this.logger.success(`✅ LWC preview ready at: ${previewUrl}`);
      this.logger.info('=== preparePreview END ===');
    } catch (error) {
      this.logger.error('=== preparePreview FAILED ===');
      this.logger.error('Error details:', error as Error);
      throw error;
    }
  }
}
