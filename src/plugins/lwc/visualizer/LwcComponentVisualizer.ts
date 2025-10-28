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
  BaseVisualizer,
  PluginMetadata,
  IMetadataParser,
  IMetadataRenderer,
  WebviewMessage,
} from 'salesforce-metadata-visualizer-core/sdk';
import { IPlatformContext } from 'salesforce-metadata-visualizer-core';
import { LwcComponent } from '../types/LwcComponent';
import { LwcComponentParser } from '../parser/LwcComponentParser';
import { LwcPreviewRenderer } from '../renderer/LwcPreviewRenderer';
import { LwrServerManager } from '../server/LwrServerManager';
import { ComponentSyncService } from '../server/ComponentSyncService';

/**
 * LWC Component Preview Plugin
 *
 * Provides live preview of Lightning Web Components using LWR (Lightning Web Runtime).
 */
export class LwcComponentVisualizer extends BaseVisualizer<LwcComponent> {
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
   * LWR server manager (singleton per plugin instance)
   */
  private lwrServer: LwrServerManager | null = null;

  /**
   * Component sync service
   */
  private syncService: ComponentSyncService | null = null;

  constructor() {
    super();
    this.parser = new LwcComponentParser();
    this.renderer = new LwcPreviewRenderer(this); // Pass visualizer reference to renderer
    // LWR server created during initialize()
  }

  /**
   * Initialize plugin with platform context
   * Called once by framework during plugin registration
   */
  async initialize(context: IPlatformContext): Promise<void> {
    await super.initialize(context);

    // Get extension path from platform context
    // In VS Code, extensionPath is directly on platformData.vscode
    const extensionPath = (context.platformData as any)?.vscode?.extensionPath;
    const workspaceStoragePath = context.storagePath;

    if (!extensionPath) {
      throw new Error('Extension path not available in platform context');
    }

    if (!workspaceStoragePath) {
      throw new Error('Workspace storage path not available in platform context');
    }

    // Create LWR server manager
    this.lwrServer = new LwrServerManager({
      extensionPath,
      workspaceStoragePath,
      logger: this.logger as any,
      port: 3333,
    });

    // Create component sync service
    this.syncService = new ComponentSyncService({
      lwrModulesPath: this.lwrServer.getModulesPath(),
      logger: this.logger as any,
      fileSystem: context.fileSystem as any,
    });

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

      case 'openInBrowser':
        // Open preview in external browser
        if (this.lwrServer && payload.url) {
          this.lwrServer.openInBrowser(payload.url);
          return { status: 'opened', url: payload.url };
        }
        return { status: 'error', message: 'No URL provided or LWR server not running' };

      case 'stopServer':
        // Stop LWR server
        if (this.lwrServer) {
          await this.lwrServer.stop();
          return { status: 'stopped' };
        }
        return { status: 'error', message: 'LWR server not initialized' };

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

    // Stop LWR server
    if (this.lwrServer) {
      this.lwrServer.stop().catch((error) => {
        this.logger.error('Error stopping LWR server during dispose', error);
      });
    }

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

      // 1. Ensure LWR server is running (lazy start)
      if (!this.lwrServer) {
        const error = new Error(
          'LWR server not initialized - plugin may not have been initialized properly'
        );
        this.logger.error(error.message);
        throw error;
      }
      this.logger.info('✓ LWR server instance exists');

      if (!this.lwrServer.isRunning()) {
        this.logger.info('LWR server not running, starting now...');
        try {
          const port = await this.lwrServer.start();
          this.logger.success(`✅ LWR server started on port ${port}`);
        } catch (startError) {
          this.logger.error('Failed to start LWR server:', startError as Error);
          throw new Error(`Failed to start LWR server: ${(startError as Error).message}`);
        }
      } else {
        this.logger.info('✓ LWR server already running');
      }

      // 2. Sync component to LWR modules
      if (!this.syncService) {
        const error = new Error('Sync service not initialized');
        this.logger.error(error.message);
        throw error;
      }
      this.logger.info('✓ Sync service exists');

      this.logger.info(`Syncing component '${component.name}' to LWR...`);
      try {
        await this.syncService.syncComponent(component);
        this.logger.success(`✅ Component synced: ${component.name}`);
      } catch (syncError) {
        this.logger.error('Failed to sync component:', syncError as Error);
        throw new Error(`Failed to sync component: ${(syncError as Error).message}`);
      }

      // 3. Generate and store preview URL
      const previewUrl = this.lwrServer.getPreviewUrl(component.namespace, component.name);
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
