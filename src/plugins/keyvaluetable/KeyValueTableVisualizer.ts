/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Key/Value Table Visualizer Plugin
 *
 * Flat metadata with optional repeated child lists, for the 26 file patterns below (the parser
 * infers each file's layout from its XML, so a type needs only a pattern here): CustomMetadata, Custom Labels, List Views, Field Sets,
 * Value Sets and their translations, Custom Tabs, Profiles, the Report/Document/Email Folders,
 * Compact Layouts and the rest. Overview card, a Field / Value table for the scalar fields,
 * and one table per repeated list.
 */

import {
  IVisualizationPlugin,
  MetadataPluginInfo,
  IPlatformContext,
  ILogger,
} from '@salesforce/metadata-core-sdk';
import { KeyValueTableData } from './types/KeyValueTableData.js';
import { KeyValueTableParser } from './KeyValueTableParser.js';
import { matchesFilePattern } from '../../shared/utils/patternMatcher.js';

export class KeyValueTableVisualizer implements IVisualizationPlugin<KeyValueTableData> {
  private readonly pluginMetadata: MetadataPluginInfo = {
    id: 'keyvaluetable',
    name: 'Salesforce Key-Value Table Metadata Visualizer',
    displayName: 'Key-Value Table',
    description:
      'Overview, field table and list tables for Custom Metadata records, Custom Permissions, Field Sets, Global/Standard Value Sets, List Views, Custom Tabs, Custom Labels, Value Set Translations, Workflow Alerts, Business Processes, Web Links, Remote Site Settings, Field Source-Target Relationships, Sharing Reasons, Feature Parameters, Compact Layouts, Workflow Field Updates, Roles, Public Groups, Profiles, Report/Document/Email Folders',
    author: 'Metadata Visualizer Team',
    filePatterns: [
      '.md-meta.xml',
      '.customPermission-meta.xml',
      '.tab-meta.xml',
      '.fieldSet-meta.xml',
      '.globalValueSet-meta.xml',
      '.labels-meta.xml',
      '.listView-meta.xml',
      '.standardValueSet-meta.xml',
      '.globalValueSetTranslation-meta.xml',
      '.standardValueSetTranslation-meta.xml',
      '.workflowAlert-meta.xml',
      '.businessProcess-meta.xml',
      '.webLink-meta.xml',
      '.remoteSite-meta.xml',
      '.fieldSrcTrgtRelationship-meta.xml',
      '.sharingReason-meta.xml',
      '.featureParameterInteger-meta.xml',
      '.featureParameterBoolean-meta.xml',
      '.compactLayout-meta.xml',
      '.role-meta.xml',
      '.group-meta.xml',
      '.profile-meta.xml',
      '.reportFolder-meta.xml',
      '.documentFolder-meta.xml',
      '.emailFolder-meta.xml',
      '.workflowFieldUpdate-meta.xml',
    ],
    priority: 10,
  };

  readonly parser: KeyValueTableParser;

  private logger?: ILogger;

  constructor() {
    this.parser = new KeyValueTableParser();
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
    this.logger.info('Key-Value Table visualizer initialized');

    this.parser.setPlatformContext(context);
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.getMetadataPluginInfo().name}`);
  }
}
