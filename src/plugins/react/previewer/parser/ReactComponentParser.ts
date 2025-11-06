/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

/**
 * React Component Parser
 *
 * Parses React files and extracts metadata, including project structure
 * and dev server configuration. Automatically starts the dev server if needed.
 *
 * @author React Preview Team
 */

import { IMetadataParser, Logger } from 'salesforce-metadata-visualizer-core/sdk';
import { ReactComponent } from '../types/ReactComponent';
import { ReactDevServerManager } from '../server/ReactDevServerManager';
import * as path from 'path';
import * as fs from 'fs';

export class ReactComponentParser implements IMetadataParser<ReactComponent> {
  logger: Logger = new Logger('ReactComponentParser');

  /**
   * Parse a React file and extract metadata
   * Also ensures the dev server is running for this project
   */
  async parse(filePath: string): Promise<ReactComponent> {
    const fileName = path.basename(filePath);
    const projectRoot = this.findProjectRoot(filePath);

    this.logger.debug(`Parsing React file: ${fileName}`);
    this.logger.debug(`Project root: ${projectRoot}`);

    // Create base metadata
    const reactComponent: ReactComponent = {
      filePath,
      fileName,
      projectRoot,
      hasPackageJson: this.checkPackageJson(projectRoot),
      hasReactDependency: this.checkReactDependency(projectRoot),
      devServerUrl: 'http://localhost:3000', // Default
      timestamp: Date.now(),
    };

    // Get or create server manager for this project
    const serverManager = ReactDevServerManager.getInstance(projectRoot);

    // Start dev server if not running
    if (!serverManager.isServerRunning()) {
      this.logger.info('Dev server not running, starting automatically...');
      try {
        const serverUrl = await serverManager.startDevServer();
        this.logger.info(`Dev server started at: ${serverUrl}`);
        reactComponent.devServerUrl = serverUrl;
      } catch (error) {
        this.logger.error(`Failed to start dev server: ${error}`);
        // Continue with default URL, will show error in webview
        reactComponent.devServerUrl = 'http://localhost:3000';
      }
    } else {
      this.logger.info('Dev server already running');
      reactComponent.devServerUrl = serverManager.getServerUrl();
    }

    // Check server health
    try {
      const isHealthy = await serverManager.isServerHealthy();
      this.logger.info(`Server health check: ${isHealthy ? 'healthy' : 'unhealthy'}`);
    } catch (error) {
      this.logger.warn(`Health check failed: ${error}`);
    }

    return reactComponent;
  }

  /**
   * Find the project root by searching for package.json
   */
  private findProjectRoot(filePath: string): string {
    let currentDir = path.dirname(filePath);
    const root = path.parse(currentDir).root;

    // Search up to 10 levels for package.json
    let levels = 0;
    while (currentDir !== root && levels < 10) {
      if (fs.existsSync(path.join(currentDir, 'package.json'))) {
        this.logger.debug(`Found project root: ${currentDir}`);
        return currentDir;
      }
      currentDir = path.dirname(currentDir);
      levels++;
    }

    // Fallback to file's directory
    this.logger.warn(`No package.json found, using file directory: ${path.dirname(filePath)}`);
    return path.dirname(filePath);
  }

  /**
   * Check if package.json exists
   */
  private checkPackageJson(projectRoot: string): boolean {
    const packageJsonPath = path.join(projectRoot, 'package.json');
    return fs.existsSync(packageJsonPath);
  }

  /**
   * Check if React is listed as a dependency
   */
  private checkReactDependency(projectRoot: string): boolean {
    const packageJsonPath = path.join(projectRoot, 'package.json');

    if (!fs.existsSync(packageJsonPath)) {
      return false;
    }

    try {
      const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
      const dependencies = {
        ...packageJson.dependencies,
        ...packageJson.devDependencies,
      };

      return 'react' in dependencies;
    } catch (error) {
      this.logger.warn(`Failed to parse package.json: ${error}`);
      return false;
    }
  }
}
