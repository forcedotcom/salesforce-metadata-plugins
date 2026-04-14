/**
 * Copyright (c) 2025, Salesforce, Inc.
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
  IContextAwareParser,
  MetadataPluginInfo,
  ValidationResult,
  IPlatformContext,
  ILogger,
  VersionInfo,
  ErrorBuilder,
  ErrorCategory,
} from '@salesforce/metadata-core-sdk';
import { UemMetadata } from '../../shared/uem/types/UemMetadata.js';
import { transformerRegistry } from '../../shared/uem/transformer/TransformerRegistry.js';

/**
 * FlexiPage Parser
 *
 * Parses Salesforce .flexipage-meta.xml files and transforms them to UEM format using registered transformers.
 */
export class FlexipageParser implements IContextAwareParser<UemMetadata> {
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

  validate?(data: UemMetadata): ValidationResult {
    return {
      valid: true,
      errors: [],
      warnings: (data.metadata.warnings || []).map((w) => w.message),
    };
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
      const errorCategory =
        typeof error === 'object' &&
        error !== null &&
        'category' in error &&
        Object.values(ErrorCategory).includes(
          (error as { category: string }).category as ErrorCategory
        )
          ? ((error as { category: string }).category as ErrorCategory)
          : ErrorCategory.Parsing;
      throw ErrorBuilder.create()
        .category(errorCategory)
        .message(`${msg}`)
        .context({ filePath })
        .build();
    }
  }

  /** Check if a file is a Salesforce FlexiPage file */
  public isFlexipageFile(filePath: string): boolean {
    return filePath.endsWith('.flexipage-meta.xml');
  }
}
