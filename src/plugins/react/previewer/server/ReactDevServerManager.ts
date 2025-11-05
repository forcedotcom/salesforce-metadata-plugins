/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

import { ChildProcess, spawn } from 'child_process';
import { Logger } from 'salesforce-metadata-visualizer-core/sdk';

/**
 * Manages React dev server lifecycle (start, stop, health checks)
 * Similar to UIPreviewService in salesforcedx-vscode-ui-preview
 */
export class ReactDevServerManager {
  private static instances: Map<string, ReactDevServerManager> = new Map();
  private devServerProcess?: ChildProcess;
  private serverUrl?: string;
  private logger: Logger = new Logger('ReactDevServerManager');
  private projectRoot: string;
  private isStarting: boolean = false;

  private constructor(projectRoot: string) {
    this.projectRoot = projectRoot;
  }

  /**
   * Get or create a server manager instance for a specific project
   */
  public static getInstance(projectRoot: string): ReactDevServerManager {
    if (!this.instances.has(projectRoot)) {
      this.instances.set(projectRoot, new ReactDevServerManager(projectRoot));
    }
    return this.instances.get(projectRoot)!;
  }

  /**
   * Check if the dev server is running
   */
  public isServerRunning(): boolean {
    const isRunning = !!this.devServerProcess && !this.devServerProcess.killed;
    this.logger.info(
      `[isServerRunning] Result: ${isRunning}, PID: ${this.devServerProcess?.pid}, serverUrl: ${this.serverUrl}`
    );
    return isRunning;
  }

  /**
   * Get the server URL (assumes localhost:3000 for now)
   */
  public getServerUrl(): string {
    const url = this.serverUrl || 'http://localhost:3000';
    this.logger.info(`[getServerUrl] Returning URL: ${url} (cached serverUrl: ${this.serverUrl})`);
    return url;
  }

  /**
   * Start the dev server if not already running
   */
  public async startDevServer(): Promise<string> {
    if (this.isServerRunning()) {
      this.logger.info('Dev server already running');
      return this.getServerUrl();
    }

    if (this.isStarting) {
      this.logger.info('Dev server is already starting, waiting...');
      // Wait for the current start operation to complete
      await this.waitForServerStart();
      return this.getServerUrl();
    }

    this.isStarting = true;

    try {
      this.logger.info(`Starting React dev server in: ${this.projectRoot}`);

      // Determine the command to run
      const command = this.getDevServerCommand();
      const commandParts = command.split(' ');
      const cmd = commandParts[0];
      const args = commandParts.slice(1);

      this.logger.info(`Running command: ${command}`);

      // Start the dev server process
      this.devServerProcess = spawn(cmd, args, {
        cwd: this.projectRoot,
        shell: true,
        env: {
          ...process.env,
          FORCE_COLOR: '1', // Enable colored output
        },
      });

      // Set up output handlers
      this.setupOutputHandlers();

      // Parse output to find the server URL
      this.serverUrl = await this.parseServerUrl();

      this.logger.info(`✅ Dev server started at: ${this.serverUrl}`);
      this.logger.info(`[startDevServer] PID: ${this.devServerProcess?.pid}`);
      this.isStarting = false;

      return this.serverUrl;
    } catch (error) {
      this.isStarting = false;
      this.logger.error(`Failed to start dev server: ${error}`);
      throw error;
    }
  }

  /**
   * Stop the dev server
   */
  public async stopDevServer(): Promise<void> {
    if (!this.devServerProcess) {
      this.logger.info('No dev server to stop');
      return;
    }

    this.logger.info('Stopping dev server...');

    try {
      // Kill the process and all children
      if (this.devServerProcess.pid) {
        process.kill(-this.devServerProcess.pid, 'SIGTERM');
      }
      this.devServerProcess = undefined;
      this.serverUrl = undefined;
      this.logger.info('Dev server stopped');
    } catch (error) {
      this.logger.error(`Error stopping dev server: ${error}`);
      // Force kill if graceful shutdown fails
      if (this.devServerProcess?.pid) {
        try {
          process.kill(-this.devServerProcess.pid, 'SIGKILL');
        } catch (killError) {
          this.logger.error(`Force kill failed: ${killError}`);
        }
      }
      this.devServerProcess = undefined;
      this.serverUrl = undefined;
    }
  }

  /**
   * Get the dev server command from package.json or use default
   */
  private getDevServerCommand(): string {
    // For POC, we'll use 'npm run dev' as default
    // In production, we'd read from package.json or VS Code settings
    return 'npm run dev';
  }

  /**
   * Set up handlers for stdout/stderr
   */
  private setupOutputHandlers(): void {
    if (!this.devServerProcess) {
      return;
    }

    this.devServerProcess.stdout?.on('data', (data: Buffer) => {
      const output = data.toString();
      this.logger.debug(`[stdout] ${output}`);
    });

    this.devServerProcess.stderr?.on('data', (data: Buffer) => {
      const output = data.toString();
      this.logger.debug(`[stderr] ${output}`);
    });

    this.devServerProcess.on('exit', (code) => {
      this.logger.info(`Dev server exited with code: ${code}`);
      this.devServerProcess = undefined;
      this.serverUrl = undefined;
    });

    this.devServerProcess.on('error', (error) => {
      this.logger.error(`Dev server error: ${error}`);
    });
  }

  /**
   * Parse the server URL from dev server output
   */
  private async parseServerUrl(): Promise<string> {
    return new Promise((resolve) => {
      let urlFound = false;
      let accumulatedOutput = '';
      let chunkCount = 0;

      const timeout = setTimeout(() => {
        if (!urlFound) {
          urlFound = true;
          const defaultUrl = 'http://localhost:3000';
          this.logger.info(`❌ No URL found in output after 15s (received ${chunkCount} chunks)`);
          this.logger.info(
            `Accumulated output (last 500 chars): ${accumulatedOutput.substring(Math.max(0, accumulatedOutput.length - 500))}`
          );
          resolve(defaultUrl);
        }
      }, 15000); // 15 second timeout

      const checkOutput = (data: Buffer) => {
        const rawOutput = data.toString();
        // Strip ANSI color codes
        // eslint-disable-next-line no-control-regex
        const cleanOutput = rawOutput.replace(/\x1B\[[0-9;]*[JKmsu]/g, '');
        accumulatedOutput += cleanOutput;
        chunkCount++;

        this.logger.info(`[parseServerUrl] Chunk ${chunkCount}: ${cleanOutput.substring(0, 200)}`);

        if (!urlFound) {
          // Check accumulated output for URL patterns
          // Pattern specifically for Vite: "➜  Local:   http://localhost:5173/"
          const viteLocalPattern = /Local:\s+(http:\/\/localhost:\d+)/;
          const match = accumulatedOutput.match(viteLocalPattern);

          if (match && match[1]) {
            urlFound = true;
            clearTimeout(timeout);
            const url = match[1].trim();
            this.logger.info(`✅ Found Vite server URL: ${url}`);
            resolve(url);
            return;
          }

          // Fallback: any localhost URL
          const anyUrlPattern = /(http:\/\/localhost:\d+)/;
          const anyMatch = accumulatedOutput.match(anyUrlPattern);
          if (anyMatch && anyMatch[1]) {
            urlFound = true;
            clearTimeout(timeout);
            const url = anyMatch[1].trim();
            this.logger.info(`✅ Found server URL: ${url}`);
            resolve(url);
            return;
          }
        }
      };

      this.devServerProcess?.stdout?.on('data', checkOutput);
      this.devServerProcess?.stderr?.on('data', checkOutput);
    });
  }

  /**
   * Wait for the server to start (used when another start is in progress)
   */
  private async waitForServerStart(): Promise<void> {
    const maxWait = 30000; // 30 seconds
    const interval = 500; // Check every 500ms
    let waited = 0;

    while (this.isStarting && waited < maxWait) {
      await new Promise((resolve) => setTimeout(resolve, interval));
      waited += interval;
    }

    if (this.isStarting) {
      throw new Error('Timeout waiting for dev server to start');
    }
  }

  /**
   * Check if the server is healthy (responds to requests)
   */
  public async isServerHealthy(): Promise<boolean> {
    if (!this.isServerRunning()) {
      return false;
    }

    try {
      // Use fetch with a timeout to check if server responds
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(this.getServerUrl(), {
        signal: controller.signal,
        method: 'HEAD',
      });

      clearTimeout(timeoutId);
      return response.ok || response.status === 304; // 304 is also OK (not modified)
    } catch (error) {
      this.logger.debug(`Health check failed: ${error}`);
      return false;
    }
  }

  /**
   * Clean up all server instances (call on extension deactivation)
   */
  public static async cleanupAll(): Promise<void> {
    const promises = Array.from(this.instances.values()).map((instance) =>
      instance.stopDevServer()
    );
    await Promise.all(promises);
    this.instances.clear();
  }
}
