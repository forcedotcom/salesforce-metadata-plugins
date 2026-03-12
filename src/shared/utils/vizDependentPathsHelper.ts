/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { type IFileSystem, ErrorBuilder, ErrorCategory } from '@salesforce/metadata-core-sdk';

type DirEntry = { name: string; isFile: boolean };

const MAX_PARENT_LEVELS = 5;

/**
 * Helper for resolving visualization-dependent file paths.
 *
 * Requires IFileSystem at construction time only; all file and path operations
 * use the injected fileSystem (no direct Node fs/path).
 */
export class VizDependentPathsHelper {
  /**
   * @param fileSystem Platform file system (e.g. from IPlatformContext.fileSystem). Required only at construction.
   */
  constructor(private readonly fileSystem: IFileSystem) {
    if (!fileSystem) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('fileSystem is required')
        .build();
    }
  }

  /**
   * Check if a filename matches a pattern.
   *
   * Supports simple wildcard patterns:
   * - `*.ext` matches files ending with `.ext`
   * - `prefix.*` matches files starting with `prefix.`
   * - `exact` matches exact filename
   */
  private matchesPattern(filename: string, pattern: string): boolean {
    if (pattern.startsWith('*')) {
      return filename.endsWith(pattern.slice(1));
    }
    if (pattern.endsWith('*')) {
      return filename.startsWith(pattern.slice(0, -1));
    }
    return filename === pattern || filename.endsWith(pattern);
  }

  /**
   * Find files matching a pattern in a sibling directory.
   *
   * When visualizing a parent file, finds all related files in a sibling directory
   * (e.g., object file -> fields/*.field-meta.xml). Always includes the main file in the result.
   *
   * @param filePath - Path to the main file
   * @param siblingDirName - Name of the sibling directory (e.g. 'fields', 'classes')
   * @param siblingFilePattern - File pattern (e.g. '*.field-meta.xml')
   * @returns Array of absolute file paths (always includes the main file)
   */
  async findFilesInSiblingDirectory(
    filePath: string,
    siblingDirName: string,
    siblingFilePattern: string
  ): Promise<string[]> {
    const mainDir = this.fileSystem.dirname(filePath);
    const siblingDir = this.fileSystem.join(mainDir, siblingDirName);

    const dirExists = await this.fileSystem.exists(siblingDir);
    if (!dirExists) {
      return [filePath];
    }

    const result = await this.fileSystem.readDirectory(siblingDir);
    if (!result.success || !result.data) {
      return [filePath];
    }

    const files = result.data
      .filter(
        (entry: DirEntry) => entry.isFile && this.matchesPattern(entry.name, siblingFilePattern)
      )
      .map((entry: DirEntry) => this.fileSystem.join(siblingDir, entry.name));

    return [...files, filePath];
  }

  /**
   * Find parent file matching a pattern by searching up the directory hierarchy.
   *
   * When a child file changes, finds the parent file that should be re-visualized
   * (e.g. field file -> object file). Searches up until a match, root, or max levels.
   *
   * @param filePath - Path to the child file
   * @param parentPattern - Pattern to match parent file (e.g. '*.object-meta.xml')
   * @returns Absolute path to parent file, or null if not found
   */
  async findParentFile(filePath: string, parentPattern: string): Promise<string | null> {
    const parsed = this.fileSystem.parse(filePath);
    let currentDir = this.fileSystem.dirname(filePath);
    const rootPath = parsed.root;
    let levelsSearched = 0;

    while (levelsSearched < MAX_PARENT_LEVELS) {
      const parentDir = this.fileSystem.dirname(currentDir);
      if (currentDir === rootPath || currentDir === parentDir) {
        break;
      }

      const dirExists = await this.fileSystem.exists(currentDir);
      if (!dirExists) {
        break;
      }

      const result = await this.fileSystem.readDirectory(currentDir);
      if (result.success && result.data) {
        const match = result.data.find(
          (entry: DirEntry) => entry.isFile && this.matchesPattern(entry.name, parentPattern)
        );
        if (match) {
          return this.fileSystem.join(currentDir, match.name);
        }
      }

      currentDir = parentDir;
      levelsSearched++;
    }

    return null;
  }
}
