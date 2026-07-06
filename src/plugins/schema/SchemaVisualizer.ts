/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Schema Visualizer Plugin
 *
 * Handles .object-meta.xml and .field-meta.xml files and displays an interactive
 * ERD (Entity Relationship Diagram) using React Flow.
 *
 * This plugin discovers ALL objects in the project, parses their fields and
 * relationships, and renders a full ERD graph with:
 * - Color-coded object cards (blue=standard, purple=custom)
 * - Crow's foot notation for relationships
 * - Solid lines for Master-Detail, dashed for Lookup
 * - "NEW" badges for custom objects/fields
 * - Auto-layout with dagre, zoom/pan, minimap
 *
 * @author Schema Team
 */

import {
  IVisualizationPlugin,
  MetadataPluginInfo,
  IMetadataParser,
  IPlatformContext,
  ILogger,
} from '@salesforce/metadata-core-sdk';
import { SchemaERDData } from './types/SchemaERDData.js';
import { SchemaParser } from './SchemaParser.js';
import { matchesFilePattern } from '../../shared/utils/patternMatcher.js';

/**
 * SchemaVisualizer implementation for Salesforce object metadata ERD
 */
export class SchemaVisualizer implements IVisualizationPlugin<SchemaERDData> {
  private readonly pluginMetadata: MetadataPluginInfo = {
    id: 'schema',
    name: 'Salesforce Schema (Data Model) Visualizer',
    displayName: 'Data Model',
    description: 'Interactive ERD visualization of Salesforce objects, fields, and relationships',
    author: 'Schema Team',
    filePatterns: ['.object-meta.xml', '.field-meta.xml'],
    priority: 10,
  };

  readonly parser: IMetadataParser<SchemaERDData>;

  private logger?: ILogger;

  constructor() {
    this.parser = new SchemaParser();
  }

  /**
   * Get plugin metadata information.
   * Framework calls this during plugin registration.
   */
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
    this.logger.info('Schema visualizer initialized');

    (
      this.parser as unknown as { setPlatformContext?(ctx: IPlatformContext): void }
    ).setPlatformContext?.(context);
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.getMetadataPluginInfo().name}`);
  }
}
