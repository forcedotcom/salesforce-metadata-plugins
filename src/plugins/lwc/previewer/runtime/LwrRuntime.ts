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
import { LwcComponent } from '../types/LwcComponent';
import { LwrServerManager } from '../server/LwrServerManager';
import { ComponentSyncService } from '../server/ComponentSyncService';

/**
 * LWR Runtime Adapter
 *
 * Adapts LwrServerManager to IComponentRuntime interface
 */
export class LwrRuntime implements IComponentRuntime<LwcComponent> {
  readonly id = 'lwr';
  readonly name = 'Lightning Web Runtime';

  private lwrServer: LwrServerManager | null = null;
  private syncService: ComponentSyncService | null = null;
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

    // Get extension path from platform context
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
      logger: this.logger,
      port: 3333,
    });

    // Create component sync service
    this.syncService = new ComponentSyncService({
      lwrModulesPath: this.lwrServer.getModulesPath(),
      logger: this.logger,
      fileSystem: context.fileSystem as any,
    });

    this.logger.info('LWR Runtime initialized');
  }

  dispose(): void {
    // Stop server
    if (this.lwrServer) {
      this.lwrServer.stop().catch((error) => {
        this.logger.error('Error stopping LWR server during dispose', error);
      });
    }

    // Clean up file watchers
    for (const watcher of this.fileWatchers.values()) {
      if (watcher && typeof watcher.dispose === 'function') {
        watcher.dispose();
      }
    }
    this.fileWatchers.clear();

    this.logger.info('LWR Runtime disposed');
  }

  canPreview(filePath: string): boolean {
    const normalizedPath = filePath.replace(/\\/g, '/');
    const isInLwcDir = /\/lwc\/[^/]+\//.test(normalizedPath);
    const isLwcFile = /\.(js|html|css)$/.test(filePath);
    const isTestFile = /__tests__|\.test\./i.test(filePath);
    const isMetaXml = filePath.endsWith('-meta.xml');
    return isInLwcDir && isLwcFile && !isTestFile && !isMetaXml;
  }

  async startServer(_config: RuntimeConfig): Promise<ServerInfo> {
    if (!this.lwrServer) {
      throw new Error('LWR Runtime not initialized');
    }

    if (this.lwrServer.isRunning()) {
      const status = this.lwrServer.getStatus();
      return {
        id: this.id,
        name: this.name,
        url: `http://localhost:${status.port}`,
        port: status.port,
        status: 'running',
      };
    }

    const port = await this.lwrServer.start();
    const status = this.lwrServer.getStatus();

    return {
      id: this.id,
      name: this.name,
      url: `http://localhost:${port}`,
      port: port,
      status: 'running',
      pid: status.pid,
    };
  }

  async stopServer(): Promise<void> {
    if (!this.lwrServer) {
      return;
    }
    await this.lwrServer.stop();
  }

  async generatePreviewUrl(
    componentData: LwcComponent,
    _options?: PreviewOptions
  ): Promise<string> {
    if (!this.lwrServer) {
      throw new Error('LWR Runtime not initialized');
    }

    // Ensure server is running
    if (!this.lwrServer.isRunning()) {
      await this.startServer({});
    }

    return this.lwrServer.getPreviewUrl(componentData.namespace || 'c', componentData.name);
  }

  async syncComponent(componentData: LwcComponent): Promise<void> {
    if (!this.syncService) {
      throw new Error('Sync service not initialized');
    }

    await this.syncService.syncComponent(componentData);
  }

  async watchFiles(
    componentData: LwcComponent,
    onChange: (filePath: string) => void
  ): Promise<FileWatcher> {
    if (!this.syncService) {
      throw new Error('Sync service not initialized');
    }

    // Use ComponentSyncService's watch functionality
    // Note: watchComponent takes component object and callback
    const watcher = this.syncService.watchComponent(componentData, () => {
      // When component files change, call onChange with the component path
      onChange(componentData.path);
    });

    // Store watcher for cleanup
    const watcherId = `${componentData.namespace || 'c'}_${componentData.name}`;
    this.fileWatchers.set(watcherId, watcher);

    return {
      dispose: () => {
        if (watcher && typeof watcher.close === 'function') {
          watcher.close();
        }
        this.fileWatchers.delete(watcherId);
      },
    };
  }

  async checkHealth(): Promise<boolean> {
    if (!this.lwrServer) {
      return false;
    }

    if (!this.lwrServer.isRunning()) {
      return false;
    }

    // TODO: Add actual health check (HTTP request to server)
    return true;
  }
}
