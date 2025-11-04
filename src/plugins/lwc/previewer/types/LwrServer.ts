/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

import { ChildProcess as _ChildProcess } from 'child_process';

/**
 * LWR Server configuration
 */
export interface LwrServerConfig {
  /**
   * Extension path (where LWR template is bundled)
   */
  extensionPath: string;

  /**
   * Workspace storage path (where LWR project will be copied)
   */
  workspaceStoragePath: string;

  /**
   * Logger instance
   */
  logger: any;

  /**
   * Port number (default: 3333)
   */
  port?: number;
}

/**
 * LWR Server status
 */
export interface LwrServerStatus {
  /**
   * Whether server is running
   */
  isRunning: boolean;

  /**
   * Server port
   */
  port: number;

  /**
   * Server URL
   */
  url: string;

  /**
   * PID of server process
   */
  pid?: number;
}

/**
 * LWR Server instance
 */
export interface ILwrServer {
  /**
   * Start the LWR server
   */
  start(): Promise<number>;

  /**
   * Stop the LWR server
   */
  stop(): Promise<void>;

  /**
   * Check if server is running
   */
  isRunning(): boolean;

  /**
   * Get server status
   */
  getStatus(): LwrServerStatus;

  /**
   * Get preview URL for a component
   */
  getPreviewUrl(namespace: string, componentName: string): string;

  /**
   * Get modules path (for syncing components)
   */
  getModulesPath(): string;

  /**
   * Open preview in external browser
   */
  openInBrowser(url: string): void;
}
