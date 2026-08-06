/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * FlexiPage Parser
 *
 * Parses Salesforce .flexipage-meta.xml files into structured metadata.
 */

import {
  IMetadataParser,
  MetadataPluginInfo,
  MetadataFileInfo,
  ValidationResult,
  IPlatformContext,
  ILogger,
  VersionInfo,
  ErrorBuilder,
  ErrorCategory,
  type SelectableNode,
} from '@salesforce/metadata-core-sdk';
import { UemMetadata } from '../../shared/uem/types/UemMetadata.js';
import { transformerRegistry } from '../../shared/uem/transformer/TransformerRegistry.js';
import { isPluginError } from '../../shared/utils/isPluginError.js';
import { flattenToSelectableNodes } from '../../shared/utils/uemTreeUtils.js';

/**
 * FlexiPage Parser
 *
 * Parses Salesforce .flexipage-meta.xml files and transforms them to UEM format using registered transformers.
 */
export class FlexipageParser implements IMetadataParser<UemMetadata> {
  private platformContext?: IPlatformContext;
  private readonly pluginMetadata: MetadataPluginInfo;
  private logger?: ILogger;

  constructor(metadata: MetadataPluginInfo) {
    this.pluginMetadata = metadata;
  }

  /**
   * Set platform context (called by visualizer during initialize)
   */
  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
  }

  /**
   * Get plugin metadata information.
   * Framework calls this during plugin registration.
   */
  getMetadataPluginInfo(): MetadataPluginInfo {
    return this.pluginMetadata;
  }

  /**
   * Derive the FlexiPage's display label from already-parsed UEM data.
   * The transformer puts the source `<masterLabel>` into `fragment.attributes.masterLabel`,
   * so we can return it without re-reading the file.
   */
  extractMetadataInfo(data: UemMetadata): MetadataFileInfo | null {
    const raw = data.fragment?.attributes?.masterLabel;
    const label = typeof raw === 'string' && raw.trim() ? raw.trim() : undefined;
    return label ? { label } : null;
  }

  validate?(data: UemMetadata): ValidationResult {
    return {
      valid: true,
      errors: [],
      warnings: (data.metadata.warnings || []).map((w) => w.message),
    };
  }

  /**
   * SelectionGraph (C1): emit the flat, normalized selectable nodes for vibe-edit.
   *
   * This is FlexiPage's ENTIRE per-plugin vibe-edit contribution — a one-time,
   * feature-agnostic projection over the UEM tree the plugin already builds. No
   * per-element `buildContext`, no descriptor, no `data-*-id` mapper: the shared
   * `flattenToSelectableNodes` walks the fragment with the SAME deterministic ids
   * the UI renders (so DOM id === graph id), and the generic core-sdk engine does
   * the tagging + context-building. Every node is attributed to this flexipage file.
   */
  getSelectableNodes(data: UemMetadata): SelectableNode[] {
    return flattenToSelectableNodes(data.fragment, data.filePath);
  }

  /** Parse a Salesforce FlexiPage XML file and transform to UEM format */
  async parse(filePath: string, versionInfo: VersionInfo): Promise<UemMetadata> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('FlexipageParser not initialized with platform context')
        .build();
    }

    // Create child logger for this component
    this.logger = this.platformContext.logger.createChild(this.getMetadataPluginInfo().id);
    this.logger.info(`Parsing flexipage file: ${filePath}`);
    const apiVersion = versionInfo.sourceApiVersion || versionInfo.packageVersion || 'Unknown';
    const source = versionInfo.sourceApiVersion
      ? 'sfdx-project.json'
      : versionInfo.packageVersion
        ? 'package.xml'
        : 'Unknown';
    this.logger.debug(`Using API version: ${apiVersion} (source: ${source})`);

    try {
      // Read the XML file content
      const readResult = await this.platformContext.fileSystem.readFile(filePath);
      if (!readResult.success || !readResult.data) {
        const msg = readResult.error?.message ?? 'Unknown error';
        throw ErrorBuilder.create()
          .category(ErrorCategory.Dependency)
          .message(`Failed to read file: ${msg}`)
          .context({ filePath })
          .build();
      }

      const xmlContent = readResult.data;

      // Get the transformer for this file
      const transformer = transformerRegistry.getTransformer(filePath);
      if (!transformer) {
        this.logger.error(`No transformer registered for file: ${filePath}`);
        throw ErrorBuilder.create()
          .category(ErrorCategory.Configuration)
          .message(`No transformer registered for file: ${filePath}`)
          .context({ filePath })
          .build();
      }

      // Transform XML to UEM
      this.logger.info('Transforming Flexipage XML to UEM format.');
      const { fragment, metadata } = await transformer.transform(xmlContent, filePath);

      // Extract name from file path
      const metadataResult = await this.platformContext.fileSystem.getMetadata(filePath);
      const fileName =
        metadataResult.success && metadataResult.data
          ? metadataResult.data.fileName
          : filePath.split('/').pop() || 'unknown';
      const name = fileName.replace('.flexipage-meta.xml', '');

      this.logger.info(`Successfully transformed Flexipage to UEM: ${name}`);

      return {
        filePath,
        name,
        fragment,
        metadata,
      };
    } catch (error) {
      this.logger.error(`Error parsing/transforming ${filePath}:`, error);
      const msg =
        error instanceof Error
          ? error.message
          : typeof error === 'object' && error !== null && 'message' in error
            ? String((error as { message: unknown }).message)
            : String(error);
      const errorCategory = isPluginError(error)
        ? (error as { category: ErrorCategory }).category
        : ErrorCategory.Parsing;
      throw ErrorBuilder.create()
        .category(errorCategory)
        .message(msg)
        .context({ filePath })
        .build();
    }
  }

  /** Check if a file is a Salesforce FlexiPage file */
  public isFlexipageFile(filePath: string): boolean {
    return filePath.endsWith('.flexipage-meta.xml');
  }
}
