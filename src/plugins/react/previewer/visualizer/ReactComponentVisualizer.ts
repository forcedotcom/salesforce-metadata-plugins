/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * React Component Visualizer Plugin
 *
 * Provides live preview of React components by embedding
 * the local dev server in a VS Code webview.
 *
 * Features:
 * - Automatic dev server start/stop (handled by parser)
 * - Health monitoring
 * - Hot reload support
 * - Salesforce authentication via Vite plugin
 *
 * This plugin is maintained independently by the React Preview Team.
 *
 * @author React Preview Team
 */

import {
  BasePreviewPlugin,
  PluginMetadata,
  IMetadataParser,
  IMetadataRenderer,
  WebviewMessage,
} from 'salesforce-metadata-visualizer-core/sdk';
import { IPlatformContext } from 'salesforce-metadata-visualizer-core';
import { ReactComponent } from '../types/ReactComponent';
import { ReactComponentParser } from '../parser/ReactComponentParser';
import { ReactPreviewRenderer } from '../renderer/ReactPreviewRenderer';
import { ReactRuntime } from '../runtime/ReactRuntime';

/**
 * React Component Preview Plugin
 *
 * Provides live preview of React components using local dev server.
 * Automatically starts the dev server when needed (via parser).
 */
export class ReactComponentVisualizer extends BasePreviewPlugin<ReactComponent> {
  readonly metadata: PluginMetadata = {
    id: 'salesforce.react',
    name: 'React Component Preview',
    version: '1.0.0',
    description: 'Live preview of React components with auto-start dev server',
    author: 'React Preview Team',
    filePatterns: ['.tsx', '.jsx'],
    icon: 'react',
    tags: ['react', 'component', 'preview', 'ui', 'web', 'vite', 'auto-start'],
    priority: 50, // Medium-high priority for React files
  };

  readonly parser: IMetadataParser<ReactComponent>;
  readonly renderer: IMetadataRenderer<ReactComponent>;
  readonly runtime: ReactRuntime;

  constructor() {
    super();
    this.parser = new ReactComponentParser();
    this.renderer = new ReactPreviewRenderer();
    // Runtime will be initialized in initialize() - logger not available yet
    // Create a temporary logger that will be replaced in initialize()
    this.runtime = new ReactRuntime({
      debug: console.debug.bind(console),
      info: console.info.bind(console),
      warn: console.warn.bind(console),
      error: console.error.bind(console),
      success: console.log.bind(console),
      log: console.log.bind(console),
    } as any);
  }

  async initialize(context: IPlatformContext): Promise<void> {
    await super.initialize(context);

    // Update runtime logger now that we have the proper logger
    if ('setLogger' in this.runtime && typeof (this.runtime as any).setLogger === 'function') {
      (this.runtime as any).setLogger(this.logger);
    }

    // Initialize runtime
    await this.runtime.initialize(context);

    this.logger.info('React preview initialized with auto-start capability');
    this.logger.info('Dev server will start automatically when previewing React files');
  }

  /**
   * Check if this visualizer can handle the given file
   *
   * Criteria:
   * - File extension must be .tsx or .jsx
   * - File must be in src/ folder
   */
  canHandle(filePath: string): boolean {
    // Check file extension
    if (!filePath.endsWith('.tsx') && !filePath.endsWith('.jsx')) {
      this.logger.debug(`File ${filePath} is not a React file (not .tsx or .jsx)`);
      return false;
    }

    // Check if file is in src/ folder
    if (!filePath.includes('/src/') && !filePath.includes('\\src\\')) {
      this.logger.debug(`File ${filePath} is not in src/ folder`);
      return false;
    }

    this.logger.debug(`File ${filePath} can be handled by React previewer`);
    return true;
  }

  /**
   * Handle messages from webview
   */
  async handleMessage(message: WebviewMessage): Promise<any> {
    this.logger.debug(`ReactVisualizer received message: ${message.command}`, message.payload);

    switch (message.command) {
      case 'refreshPreview':
        this.logger.info('Refreshing React preview');
        return { success: true, message: 'Preview refreshed' };

      case 'checkServerStatus': {
        this.logger.debug('Checking dev server status');
        const filePath = message.payload?.filePath;
        if (filePath) {
          try {
            const reactComponent = await this.parser.parse(filePath);
            const isHealthy = await this.runtime.checkHealth();

            return {
              success: true,
              running: true, // Runtime manages server lifecycle
              healthy: isHealthy,
              serverUrl: await this.runtime.generatePreviewUrl(reactComponent),
            };
          } catch (error) {
            this.logger.error(`Error checking server status: ${error}`);
            return { success: false, error: String(error) };
          }
        }
        return { success: false, error: 'No file path provided' };
      }

      case 'startServer': {
        const targetFilePath = message.payload?.filePath;
        if (targetFilePath) {
          try {
            const reactComponent = await this.parser.parse(targetFilePath);
            await this.runtime.startServer({});

            return {
              success: true,
              message: 'Server started',
              serverUrl: await this.runtime.generatePreviewUrl(reactComponent),
            };
          } catch (error) {
            this.logger.error(`Error starting server: ${error}`);
            return { success: false, error: String(error) };
          }
        }
        return { success: false, error: 'No file path provided' };
      }

      case 'stopServer': {
        const targetFilePath = message.payload?.filePath;
        if (targetFilePath) {
          try {
            await this.runtime.stopServer();
            return { success: true, message: 'Server stopped' };
          } catch (error) {
            this.logger.error(`Error stopping server: ${error}`);
            return { success: false, error: String(error) };
          }
        }
        return { success: false, error: 'No file path provided' };
      }

      case 'logHotReload':
        this.logger.info('Hot reload detected in React app');
        return { success: true };

      default:
        return super.handleMessage(message);
    }
  }

  /**
   * Cleanup resources
   * Note: Server cleanup happens via ReactDevServerManager.cleanupAll()
   */
  dispose(): void {
    this.logger.info('Disposing React preview plugin');
    super.dispose();
  }
}
