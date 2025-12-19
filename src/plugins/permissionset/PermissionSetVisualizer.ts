/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/
import {
  IVisualizationPlugin,
  MetadataPluginInfo,
  IMetadataParser,
  IPlatformContext,
  ILogger,
} from '@salesforce/metadata-core-sdk';
import { PermissionSetParser } from './PermissionSetParser.js';
import { PermissionSetMetadata } from './types/PermissionSetMetadata.js';

/**
 * PermissionSet Visualizer Plugin
 *
 * Handles .permissionset-meta.xml files with visualization capabilities.
 * Provides interactive visualization of Salesforce permission sets including
 * object permissions, field permissions, user permissions, and access settings.
 *
 * @author PermissionSet Team
 */
export class PermissionSetVisualizer implements IVisualizationPlugin<PermissionSetMetadata> {
  private readonly pluginMetadata: MetadataPluginInfo = {
    id: 'permissionset',
    name: 'Salesforce PermissionSet Visualizer',
    description: 'Visualize permission sets and access levels',
    author: 'PermissionSet Team',
    filePatterns: ['.permissionset-meta.xml'],
  };

  readonly parser: IMetadataParser<PermissionSetMetadata>;

  private logger?: ILogger;

  constructor() {
    this.parser = new PermissionSetParser();
  }

  /**
   * Get plugin metadata information.
   * Framework calls this during plugin registration.
   */
  getMetadataPluginInfo(): MetadataPluginInfo {
    return this.pluginMetadata;
  }

  canHandle(filePath: string): boolean {
    return this.getMetadataPluginInfo().filePatterns.some((pattern: string) => {
      if (pattern.startsWith('*')) {
        return filePath.endsWith(pattern.slice(1));
      }
      return filePath === pattern || filePath.endsWith(pattern);
    });
  }

  async initialize(context: IPlatformContext): Promise<void> {
    // Setup visualizer-specific logger
    this.logger = context.logger.createChild(this.getMetadataPluginInfo().id);
    this.logger.info('PermissionSet visualizer initialized');

    // Pass context to parser
    (this.parser as any).setPlatformContext(context);
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.getMetadataPluginInfo().name}`);
  }
}
