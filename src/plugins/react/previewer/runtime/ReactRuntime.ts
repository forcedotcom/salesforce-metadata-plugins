/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

import { IPlatformContext } from 'salesforce-metadata-visualizer-core';
import {
  IComponentRuntime,
  RuntimeConfig,
  ServerInfo,
  PreviewOptions,
  FileWatcher,
} from 'salesforce-metadata-visualizer-core/sdk';
import { ReactComponent } from '../types/ReactComponent';
import { ReactDevServerManager } from '../server/ReactDevServerManager';

/**
 * React Runtime Adapter
 *
 * Adapts ReactDevServerManager to IComponentRuntime interface
 */
export class ReactRuntime implements IComponentRuntime<ReactComponent> {
  readonly id = 'react';
  readonly name = 'React Dev Server';

  private platformContext: IPlatformContext | null = null;
  private fileWatchers: Map<string, any> = new Map();

  constructor(private logger: any) {
    // Logger can be updated later via setLogger if needed
  }

  setLogger(logger: any): void {
    this.logger = logger;
  }

  async initialize(context: IPlatformContext): Promise<void> {
    this.platformContext = context;
    this.logger.info('React Runtime initialized');
  }

  dispose(): void {
    // Clean up file watchers
    for (const watcher of this.fileWatchers.values()) {
      if (watcher && typeof watcher.dispose === 'function') {
        watcher.dispose();
      }
    }
    this.fileWatchers.clear();

    // Note: ReactDevServerManager manages its own cleanup via cleanupAll()
    this.logger.info('React Runtime disposed');
  }

  canPreview(filePath: string): boolean {
    // Check file extension
    if (!filePath.endsWith('.tsx') && !filePath.endsWith('.jsx')) {
      return false;
    }

    return true;
  }

  async startServer(_config: RuntimeConfig): Promise<ServerInfo> {
    // ReactDevServerManager uses project root, not a global server
    // We need componentData to get project root
    // For now, return a placeholder - actual server start happens in generatePreviewUrl
    return {
      id: this.id,
      name: this.name,
      url: 'http://localhost:3000',
      port: 3000,
      status: 'unknown',
    };
  }

  async stopServer(): Promise<void> {
    // ReactDevServerManager handles cleanup via cleanupAll()
    // Individual server cleanup is handled per-project
  }

  async generatePreviewUrl(
    componentData: ReactComponent,
    _options?: PreviewOptions
  ): Promise<string> {
    this.logger.info(`[generatePreviewUrl] Generating preview URL for: ${componentData.fileName}`);
    this.logger.info(`[generatePreviewUrl] Project root: ${componentData.projectRoot}`);

    // Get or create server manager for this project
    const serverManager = ReactDevServerManager.getInstance(componentData.projectRoot);

    // Ensure server is running
    if (!serverManager.isServerRunning()) {
      this.logger.info('[generatePreviewUrl] Server not running, starting...');
      await serverManager.startDevServer();
    } else {
      this.logger.info('[generatePreviewUrl] Server already running');
    }

    // Return the dev server URL (component URL is handled by the dev server)
    const url = serverManager.getServerUrl();
    this.logger.info(`[generatePreviewUrl] Preview URL: ${url}`);
    return url;
  }

  async syncComponent(componentData: ReactComponent): Promise<void> {
    // React dev server watches files automatically, no manual sync needed
    // The dev server is already configured to serve files from the project root
    this.logger.debug(`Component ${componentData.fileName} ready for preview`);
  }

  async watchFiles(
    componentData: ReactComponent,
    _onChange: (filePath: string) => void
  ): Promise<FileWatcher> {
    // React dev server already watches files and handles hot reload
    // We can create a simple watcher that just notifies on changes
    // For now, return a no-op watcher since React dev server handles this
    const watcherId = componentData.filePath;

    // Note: In a real implementation, you might want to use the file system watcher
    // from the platform context to watch component files
    const watcher: FileWatcher = {
      dispose: () => {
        this.fileWatchers.delete(watcherId);
      },
    };

    this.fileWatchers.set(watcherId, watcher);
    return watcher;
  }

  async checkHealth(): Promise<boolean> {
    // Check health of the default server (if we have a component)
    // For now, return true - actual health check would need componentData
    return true;
  }
}
