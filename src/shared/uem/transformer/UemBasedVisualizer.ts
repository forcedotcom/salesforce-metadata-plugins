/**
 * Copyright (c) 2026, Salesforce, Inc.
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
import { UemMetadata } from '../types/UemMetadata.js';
import { ITransformer } from './ITransformer.js';
import { transformerRegistry } from './TransformerRegistry.js';
import { matchesFilePattern } from '../../utils/patternMatcher.js';

/**
 * Base class for visualizers that use transformers to convert metadata to UEM format
 *
 * This class handles common functionality for UEM-based visualizers:
 * - Automatic transformer registration
 * - Standard parser initialization
 * - Common logging and lifecycle management
 */
export abstract class UemBasedVisualizer implements IVisualizationPlugin<UemMetadata> {
  protected abstract readonly transformer: ITransformer;
  public abstract readonly parser: IMetadataParser<UemMetadata>;

  private readonly pluginMetadata: MetadataPluginInfo;
  private logger?: ILogger;
  private transformerRegistered = false;

  constructor(metadata: MetadataPluginInfo) {
    this.pluginMetadata = metadata;
  }

  /**
   * Get plugin metadata information.
   * Framework calls this during plugin registration.
   */
  getMetadataPluginInfo(): MetadataPluginInfo {
    return this.pluginMetadata;
  }

  /**
   * Check if this visualizer can handle the given file path
   */
  canHandle(filePath: string): boolean {
    return this.pluginMetadata.filePatterns.some((pattern: string) =>
      matchesFilePattern(filePath, pattern)
    );
  }

  /**
   * Initialize the visualizer with platform context
   */
  async initialize(context: IPlatformContext): Promise<void> {
    // Auto-register transformer for all file patterns (only once)
    if (!this.transformerRegistered) {
      this.pluginMetadata.filePatterns.forEach((pattern: string) => {
        transformerRegistry.register(pattern, this.transformer);
      });
      this.transformerRegistered = true;
    }

    // Setup visualizer-specific logger
    this.logger = context.logger.createChild(this.getMetadataPluginInfo().id);
    this.logger.info(`${this.getMetadataPluginInfo().name} initialized with UEM transformer`);

    // Pass context to parser
    (
      this.parser as unknown as { setPlatformContext?(ctx: IPlatformContext): void }
    ).setPlatformContext?.(context);
  }

  /**
   * Dispose of the visualizer
   */
  dispose?(): void {
    this.logger?.info(`Disposing ${this.getMetadataPluginInfo().name}`);
  }
}
