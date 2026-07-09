/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { UEMFragment, TransformMetadata } from '../types/UemMetadata.js';

/**
 * Transformer interface for converting source metadata to UEM format
 *
 * @template TSource - The source metadata type (e.g., XML string, parsed object)
 */
export interface ITransformer<TSource = string> {
  /**
   * Transform source metadata to UEM fragment
   *
   * @param source - The source metadata (e.g., XML content, parsed object)
   * @param filePath - The file path of the source file (for context)
   * @returns Promise resolving to the UEM fragment and transformation metadata
   */
  transform(
    source: TSource,
    filePath: string
  ): Promise<{
    fragment: UEMFragment;
    metadata: TransformMetadata;
  }>;
}

/**
 * Transformer registry for managing transformers by file pattern
 */
export interface ITransformerRegistry {
  /**
   * Register a transformer for a file pattern
   *
   * @param filePattern - File pattern (e.g., '*.flexipage-meta.xml', '.flow-meta.xml')
   * @param transformer - The transformer instance
   */
  register(filePattern: string, transformer: ITransformer): void;

  /**
   * Get a transformer for a given file path
   *
   * @param filePath - The file path to match against registered patterns
   * @returns The transformer if found, undefined otherwise
   */
  getTransformer(filePath: string): ITransformer | undefined;

  /**
   * Check if a transformer is registered for a file path
   *
   * @param filePath - The file path to check
   * @returns True if a transformer is registered for this file
   */
  hasTransformer(filePath: string): boolean;

  /**
   * Get all registered file patterns
   *
   * @returns Array of registered file patterns
   */
  getRegisteredPatterns(): string[];
}
