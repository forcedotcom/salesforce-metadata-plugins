/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { ITransformer, ITransformerRegistry } from './ITransformer.js';

/**
 * Implementation of the transformer registry
 */
export class TransformerRegistry implements ITransformerRegistry {
  private transformers: Map<string, ITransformer> = new Map();

  /**
   * Register a transformer for a file pattern
   *
   * @param filePattern - File pattern (e.g., '*.flexipage-meta.xml', '.flow-meta.xml')
   * @param transformer - The transformer instance
   */
  register(filePattern: string, transformer: ITransformer): void {
    this.transformers.set(filePattern, transformer);
  }

  /**
   * Get a transformer for a given file path
   * Matches file patterns in order of registration (first match wins)
   *
   * @param filePath - The file path to match against registered patterns
   * @returns The transformer if found, undefined otherwise
   */
  getTransformer(filePath: string): ITransformer | undefined {
    for (const [pattern, transformer] of this.transformers.entries()) {
      if (this.matchesPattern(filePath, pattern)) {
        return transformer;
      }
    }
    return undefined;
  }

  /**
   * Check if a transformer is registered for a file path
   *
   * @param filePath - The file path to check
   * @returns True if a transformer is registered for this file
   */
  hasTransformer(filePath: string): boolean {
    return this.getTransformer(filePath) !== undefined;
  }

  /**
   * Get all registered file patterns
   *
   * @returns Array of registered file patterns
   */
  getRegisteredPatterns(): string[] {
    return Array.from(this.transformers.keys());
  }

  /**
   * Check if a file path matches a pattern
   *
   * @param filePath - The file path to check
   * @param pattern - The pattern to match (e.g., '*.flexipage-meta.xml', '.flow-meta.xml')
   * @returns True if the file path matches the pattern
   */
  private matchesPattern(filePath: string, pattern: string): boolean {
    // Handle wildcard patterns (e.g., *.flexipage-meta.xml)
    if (pattern.startsWith('*')) {
      return filePath.endsWith(pattern.slice(1));
    }
    // Handle exact match or suffix match (e.g., .flexipage-meta.xml)
    return filePath === pattern || filePath.endsWith(pattern);
  }
}

/**
 * Global transformer registry instance
 */
export const transformerRegistry = new TransformerRegistry();
