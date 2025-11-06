/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

import * as path from 'path';
import * as fs from 'fs';
import { LwcComponent } from '../types/LwcComponent';

/**
 * Component Sync Service Configuration
 */
export interface ComponentSyncConfig {
  /**
   * Path to LWR modules directory (where components will be synced)
   */
  lwrModulesPath: string;

  /**
   * Logger instance
   */
  logger: any;

  /**
   * File system interface (for testing)
   */
  fileSystem?: any;
}

/**
 * Component Sync Service
 *
 * Syncs SFDX Lightning Web Components to the LWR modules directory
 * for preview rendering.
 */
export class ComponentSyncService {
  private lwrModulesPath: string;
  private logger: any;
  private fileSystem: any;

  constructor(config: ComponentSyncConfig) {
    this.lwrModulesPath = config.lwrModulesPath;
    this.logger = config.logger;
    this.fileSystem = config.fileSystem || fs;
  }

  /**
   * Sync a component to LWR modules directory
   */
  async syncComponent(component: LwcComponent): Promise<void> {
    try {
      this.logger.info(`Syncing component: ${component.name}`);

      // Create component directory in LWR modules
      const targetDir = path.join(this.lwrModulesPath, component.name);

      // Ensure target directory exists
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      // Sync JavaScript file
      if (component.files.js && fs.existsSync(component.files.js)) {
        const targetJs = path.join(targetDir, `${component.name}.js`);
        fs.copyFileSync(component.files.js, targetJs);
        this.logger.debug(`Synced JS: ${targetJs}`);
      }

      // Sync HTML template
      if (component.files.html && fs.existsSync(component.files.html)) {
        const targetHtml = path.join(targetDir, `${component.name}.html`);
        fs.copyFileSync(component.files.html, targetHtml);
        this.logger.debug(`Synced HTML: ${targetHtml}`);
      }

      // Sync CSS file
      if (component.files.css && fs.existsSync(component.files.css)) {
        const targetCss = path.join(targetDir, `${component.name}.css`);
        fs.copyFileSync(component.files.css, targetCss);
        this.logger.debug(`Synced CSS: ${targetCss}`);
      }

      // Sync SVG icon
      if (component.files.svg && fs.existsSync(component.files.svg)) {
        const targetSvg = path.join(targetDir, `${component.name}.svg`);
        fs.copyFileSync(component.files.svg, targetSvg);
        this.logger.debug(`Synced SVG: ${targetSvg}`);
      }

      this.logger.success(`✅ Component synced: ${component.name}`);
    } catch (error) {
      this.logger.error(`Failed to sync component: ${component.name}`, error as Error);
      throw error;
    }
  }

  /**
   * Watch component directory for changes and auto-sync
   */
  watchComponent(component: LwcComponent, callback?: () => void): fs.FSWatcher | null {
    try {
      const watcher = fs.watch(component.path, { recursive: false }, (eventType, filename) => {
        if (filename) {
          this.logger.debug(`File changed: ${filename} (${eventType})`);

          // Re-sync component (fire and forget - handle errors internally)
          this.syncComponent(component).catch((error) => {
            this.logger.error('Error syncing component:', error);
          });

          // Call callback
          if (callback) {
            callback();
          }
        }
      });

      this.logger.info(`Watching component: ${component.name}`);
      return watcher;
    } catch (error) {
      this.logger.error(`Failed to watch component: ${component.name}`, error as Error);
      return null;
    }
  }

  /**
   * Remove component from LWR modules directory
   */
  async removeComponent(componentName: string): Promise<void> {
    try {
      const targetDir = path.join(this.lwrModulesPath, componentName);

      if (fs.existsSync(targetDir)) {
        fs.rmSync(targetDir, { recursive: true, force: true });
        this.logger.info(`Removed component: ${componentName}`);
      }
    } catch (error) {
      this.logger.error(`Failed to remove component: ${componentName}`, error as Error);
      throw error;
    }
  }

  /**
   * Clear all synced components
   */
  async clearAll(): Promise<void> {
    try {
      if (fs.existsSync(this.lwrModulesPath)) {
        const entries = fs.readdirSync(this.lwrModulesPath);

        for (const entry of entries) {
          const entryPath = path.join(this.lwrModulesPath, entry);
          const stat = fs.statSync(entryPath);

          if (stat.isDirectory()) {
            fs.rmSync(entryPath, { recursive: true, force: true });
          }
        }

        this.logger.info('Cleared all synced components');
      }
    } catch (error) {
      this.logger.error('Failed to clear components', error as Error);
      throw error;
    }
  }

  /**
   * Get list of synced components
   */
  getSyncedComponents(): string[] {
    try {
      if (!fs.existsSync(this.lwrModulesPath)) {
        return [];
      }

      const entries = fs.readdirSync(this.lwrModulesPath);

      return entries.filter((entry) => {
        const entryPath = path.join(this.lwrModulesPath, entry);
        return fs.statSync(entryPath).isDirectory();
      });
    } catch (error) {
      this.logger.error('Failed to get synced components', error as Error);
      return [];
    }
  }
}
