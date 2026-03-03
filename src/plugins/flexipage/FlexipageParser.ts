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
  IMetadataParser,
  ValidationResult,
  IPlatformContext,
  ILogger,
  VersionInfo,
} from '@salesforce/metadata-core-sdk';
import { UemMetadata } from '../../shared/uem/types/UemMetadata.js';
import { transformerRegistry } from '../../shared/uem/transformer/TransformerRegistry.js';

/**
 * FlexiPage Parser
 *
 * Parses Salesforce .flexipage-meta.xml files and transforms them to UEM format using registered transformers.
 */
export class FlexipageParser implements IMetadataParser<UemMetadata> {
  private platformContext?: IPlatformContext;

  /**
   * Set platform context (called by visualizer during initialize)
   */
  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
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
      throw new Error('FlexipageParser not initialized with platform context');
    }

    // Create child logger for this component
    const logger = this.platformContext.logger.createChild('FlexipageParser');
    logger.info(`Parsing flexipage file: ${filePath}`);
    const apiVersion = versionInfo.sourceApiVersion || versionInfo.packageVersion || 'Unknown';
    const source = versionInfo.sourceApiVersion
      ? 'sfdx-project.json'
      : versionInfo.packageVersion
        ? 'package.xml'
        : 'Unknown';
    logger.debug(`Using API version: ${apiVersion} (source: ${source})`);

    try {
      // Read the XML file content
      const readResult = await this.platformContext.fileSystem.readFile(filePath);
      if (!readResult.success || !readResult.data) {
        throw new Error(`Failed to read file: ${readResult.error?.message || 'Unknown error'}`);
      }

      const xmlContent = readResult.data;

      // Get the transformer for this file
      const transformer = transformerRegistry.getTransformer(filePath);
      if (!transformer) {
        throw new Error(`No transformer registered for file: ${filePath}`);
      }

      // Transform XML to UEM
      logger.info('Transforming Flexipage XML to UEM format...');
      const { fragment, metadata } = await transformer.transform(xmlContent, filePath);

      // Extract name from file path
      const metadataResult = await this.platformContext.fileSystem.getMetadata(filePath);
      const fileName =
        metadataResult.success && metadataResult.data
          ? metadataResult.data.fileName
          : filePath.split('/').pop() || 'unknown';
      const name = fileName.replace('.flexipage-meta.xml', '');

      logger.info(`Successfully transformed Flexipage to UEM: ${name}`);

      return {
        filePath,
        name,
        fragment,
        metadata,
      };
    } catch (error) {
      logger.error(`Error parsing/transforming ${filePath}:`, error);
      throw error;
    }
  }

  /** Check if a file is a Salesforce FlexiPage file */
  public isFlexipageFile(filePath: string): boolean {
    return filePath.endsWith('.flexipage-meta.xml');
  }
}
