/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/
import {
  IVisualizationPlugin,
  PluginMetadata,
  IMetadataParser,
  IMetadataRenderer,
  WebviewMessage,
} from '@salesforce/metadata-core-sdk';
import { PermissionSetParser } from './PermissionSetParser';
import { PermissionSetRenderer } from './PermissionSetRenderer';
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
  readonly renderer: IMetadataRenderer<PermissionSetMetadata>;

  private context: any; // IPlatformContext - set during initialize
  private logger: any; // ILogger - set during initialize

  constructor() {
    this.parser = new PermissionSetParser();
    this.renderer = new PermissionSetRenderer();
  }

  canHandle(filePath: string): boolean {
    return this.metadata.filePatterns.some((pattern) => {
      if (pattern.startsWith('*')) {
        return filePath.endsWith(pattern.slice(1));
      }
      return filePath === pattern || filePath.endsWith(pattern);
    });
  }

  async initialize(context: any): Promise<void> {
    this.context = context;
    if (context.logger && context.logger.createChild) {
      this.logger = context.logger.createChild(this.metadata.id);
    } else {
      // Fallback logger if platform logger not available
      this.logger = {
        debug: console.debug.bind(console),
        info: console.info.bind(console),
        warn: console.warn.bind(console),
        error: console.error.bind(console),
        success: console.log.bind(console),
      };
    }
    this.logger.info('PermissionSet visualizer initialized');
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.metadata.name}`);
  }

  async handleMessage(message: WebviewMessage): Promise<any> {
    switch (message.command) {
      case 'getPermissionSetDetails':
        this.logger?.debug('Getting permission set details:', message.payload);
        return { success: true, details: {} };

      default:
        this.logger?.debug(`Received message: ${message.command}`, message.payload);
        return null;
    }
  }
}
