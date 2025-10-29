/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * React Component Metadata
 *
 * Represents metadata about a React component being previewed
 */
export interface ReactComponent {
  /** Full path to the React file */
  filePath: string;

  /** File name only */
  fileName: string;

  /** Project root directory (where package.json is located) */
  projectRoot: string;

  /** Whether package.json exists in project root */
  hasPackageJson: boolean;

  /** Whether React is listed as a dependency */
  hasReactDependency: boolean;

  /** Dev server URL (default: http://localhost:3000) */
  devServerUrl: string;

  /** Timestamp when metadata was created */
  timestamp: number;
}
