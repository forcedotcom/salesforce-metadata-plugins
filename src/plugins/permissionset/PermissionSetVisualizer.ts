/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Permission Set Visualizer Plugin
 *
 * Handles `.permissionset-meta.xml` (and `.permissionsetgroup-meta.xml`) files and
 * renders the grants they declare as categorized, filterable tables — object CRUD,
 * field-level security, Apex class/page access, tab/app/record-type visibility,
 * system permissions, custom permissions, and flow access.
 *
 * Permission Sets are configuration ("System" pillar) metadata, so the plugin uses a
 * direct `IVisualizationPlugin` implementation with its own React UI rather than the
 * UEM (layout-oriented) pattern.
 *
 * @author Permission Set Team
 */

import {
  IVisualizationPlugin,
  MetadataPluginInfo,
  IMetadataParser,
  IPlatformContext,
  ILogger,
} from '@salesforce/metadata-core-sdk';
import { PermissionSetData } from './types/PermissionSetData.js';
import { PermissionSetParser } from './PermissionSetParser.js';
import { matchesFilePattern } from '../../shared/utils/patternMatcher.js';

/**
 * PermissionSetVisualizer implementation for Salesforce permission set metadata.
 */
export class PermissionSetVisualizer implements IVisualizationPlugin<PermissionSetData> {
  private readonly pluginMetadata: MetadataPluginInfo = {
    id: 'permissionset',
    name: 'Salesforce Permission Set Visualizer',
    displayName: 'Permission Sets',
    description:
      'Interactive visualization of permission set grants — objects, fields, Apex, tabs, apps, and system permissions',
    author: 'Permission Set Team',
    filePatterns: [
      '.permissionset-meta.xml',
      '.permissionsetgroup-meta.xml',
      '.permissionset',
      '.permissionsetgroup',
    ],
    priority: 10,
  };

  readonly parser: IMetadataParser<PermissionSetData>;

  private logger?: ILogger;

  constructor() {
    this.parser = new PermissionSetParser();
  }

  getMetadataPluginInfo(): MetadataPluginInfo {
    return this.pluginMetadata;
  }

  canHandle(filePath: string): boolean {
    return this.getMetadataPluginInfo().filePatterns.some((pattern: string) =>
      matchesFilePattern(filePath, pattern)
    );
  }

  async initialize(context: IPlatformContext): Promise<void> {
    this.logger = context.logger.createChild(this.getMetadataPluginInfo().id);
    this.logger.info('Permission Set visualizer initialized');

    (
      this.parser as unknown as { setPlatformContext?(ctx: IPlatformContext): void }
    ).setPlatformContext?.(context);
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.getMetadataPluginInfo().name}`);
  }
}
