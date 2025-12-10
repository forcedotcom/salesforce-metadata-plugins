/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/
import {
  IVisualizationPlugin,
  PluginMetadata,
  IMetadataParser,
  IPlatformContext,
  ILogger,
} from '@salesforce/metadata-core-sdk';
import { PermissionSetParser } from './PermissionSetParser';
import { PermissionSetMetadata } from './types/PermissionSetMetadata';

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
  readonly metadata: PluginMetadata = {
    id: 'salesforce.permissionset',
    name: 'Salesforce PermissionSet Visualizer',
    version: '1.0.0',
    description: 'Visualize permission sets and access levels',
    author: 'PermissionSet Team',
    filePatterns: ['.permissionset-meta.xml'],
    icon: 'shield',
    tags: ['permissionset', 'security', 'access'],
  };

  readonly parser: IMetadataParser<PermissionSetMetadata>;

  private logger?: ILogger;

  constructor() {
    this.parser = new PermissionSetParser();
  }

  canHandle(filePath: string): boolean {
    return this.metadata.filePatterns.some((pattern) => {
      if (pattern.startsWith('*')) {
        return filePath.endsWith(pattern.slice(1));
      }
      return filePath === pattern || filePath.endsWith(pattern);
    });
  }

  async initialize(context: IPlatformContext): Promise<void> {
    // Setup visualizer-specific logger
    this.logger = context.logger.createChild(this.metadata.id);
    this.logger.info('PermissionSet visualizer initialized');

    // Pass context to parser
    (this.parser as any).setPlatformContext(context);
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.metadata.name}`);
  }
}
