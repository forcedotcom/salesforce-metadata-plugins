/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the MIT License.
 **/

import { spawn, execSync, exec, ChildProcess } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import * as http from 'http';
import { LwrServerConfig, LwrServerStatus, ILwrServer } from '../types/LwrServer';

/**
 * LWR Server Manager
 *
 * Manages the lifecycle of the LWR (Lightning Web Runtime) server.
 * This is a SEPARATE, self-contained service that can be:
 * - Developed independently
 * - Tested independently
 * - Deployed independently
 */
export class LwrServerManager implements ILwrServer {
  private lwrProcess: ChildProcess | null = null;
  private port: number;
  private isServerRunning: boolean = false;
  private lwrProjectPath: string;
  private lwrModulesPath: string;
  private extensionPath: string;
  private workspaceStoragePath: string;
  private logger: any;

  constructor(config: LwrServerConfig) {
    this.extensionPath = config.extensionPath;
    this.workspaceStoragePath = config.workspaceStoragePath;
    this.logger = config.logger;
    this.port = config.port || 3333;

    // LWR project in workspace storage (writable)
    this.lwrProjectPath = path.join(this.workspaceStoragePath, 'lwr-preview');
    this.lwrModulesPath = path.join(this.lwrProjectPath, 'src', 'modules', 'c');

    this.logger.info(`LWR Project Path: ${this.lwrProjectPath}`);
    this.logger.debug(`Extension Path: ${this.extensionPath}`);
  }

  /**
   * Start LWR server
   */
  async start(): Promise<number> {
    if (this.isServerRunning) {
      this.logger.info(`LWR server already running on port ${this.port}`);
      return this.port;
    }

    // Ensure LWR project exists (copy from template)
    await this.ensureLwrProjectExists();

    return new Promise((resolve, reject) => {
      try {
        this.logger.info('Starting LWR server...');
        this.logger.info(`Working directory: ${this.lwrProjectPath}`);

        // Find LWR CLI - try extension first (production), then plugins package (development)
        const lwrCliPath = this.findLwrCli();

        // Check if LWR CLI exists
        if (!fs.existsSync(lwrCliPath)) {
          const error = new Error(
            `LWR CLI not found at: ${lwrCliPath}. Make sure lwr is installed.`
          );
          this.logger.error(error.message);
          reject(error);
          return;
        }

        this.logger.info(`✓ Using LWR CLI at: ${lwrCliPath}`);

        // Get node executable path
        // In VS Code extensions, process.execPath returns VS Code's internal Node, not the system Node
        // We need to find the actual node in PATH
        const nodeExecutable = this.findNodeExecutable();
        this.logger.info(`✓ Using Node executable at: ${nodeExecutable}`);

        // Capture all output for debugging
        let allStdout = '';
        let allStderr = '';

        // Determine node_modules path for NODE_PATH env var
        const nodeModulesPath = fs.existsSync(path.join(this.extensionPath, 'node_modules'))
          ? path.join(this.extensionPath, 'node_modules')
          : path.join(this.lwrProjectPath, 'node_modules');

        // Start LWR dev server
        this.lwrProcess = spawn(nodeExecutable, [lwrCliPath, 'dev', '--port', String(this.port)], {
          cwd: this.lwrProjectPath,
          stdio: ['ignore', 'pipe', 'pipe'],
          env: {
            ...process.env,
            NODE_OPTIONS: '--no-warnings',
            NODE_PATH: nodeModulesPath,
          },
        });

        this.logger.info(`✓ LWR process spawned with PID: ${this.lwrProcess.pid}`);
        this.logger.debug(`Command: ${nodeExecutable} ${lwrCliPath} dev --port ${this.port}`);
        this.logger.debug(`Working directory: ${this.lwrProjectPath}`);
        this.logger.debug(`NODE_PATH: ${nodeModulesPath}`);

        // Handle stdout
        this.lwrProcess.stdout?.on('data', (data: Buffer) => {
          const output = data.toString();
          allStdout += output;
          this.logger.debug(`[LWR stdout] ${output.trim()}`);

          // LWR prints "Application is available at: http://localhost:PORT" when ready
          if (
            output.includes('Application is available') ||
            output.includes('Server started') ||
            output.includes('ready')
          ) {
            this.isServerRunning = true;
            this.logger.success(`✅ LWR Server started on http://localhost:${this.port}`);
            resolve(this.port);
          }
        });

        // Handle stderr
        this.lwrProcess.stderr?.on('data', (data: Buffer) => {
          const message = data.toString().trim();
          allStderr += message + '\n';
          // Log all stderr output for debugging
          this.logger.error(`[LWR stderr] ${message}`);
        });

        // Handle exit
        this.lwrProcess.on('exit', (code, signal) => {
          this.logger.warn(`[LWR] Process exited with code ${code}, signal ${signal}`);
          this.logger.warn(`[LWR] Was server running? ${this.isServerRunning}`);

          // Always log stderr/stdout on exit for debugging
          if (allStderr) {
            this.logger.error(`[LWR] stderr output:\n${allStderr}`);
          }
          if (allStdout) {
            this.logger.info(`[LWR] stdout output:\n${allStdout}`);
          }
          if (!allStderr && !allStdout) {
            this.logger.warn('[LWR] No output captured from process');
          }

          // If server wasn't running yet, this is an error
          if (!this.isServerRunning) {
            const errorMsg = `LWR server exited prematurely (code ${code}). Check Output panel for details.`;
            this.logger.error(errorMsg);
            reject(new Error(errorMsg));
          }

          this.isServerRunning = false;
          this.lwrProcess = null;
        });

        // Handle errors
        this.lwrProcess.on('error', (error) => {
          this.logger.error('[LWR] Process error:', error);
          this.isServerRunning = false;
          reject(error);
        });

        // Check if server is responding after 5 seconds (LWR may not output to stdout)
        this.logger.info('Will check server status in 5 seconds...');
        setTimeout(() => {
          void (async () => {
            this.logger.info(
              `[5s check] isRunning=${this.isServerRunning}, hasProcess=${!!this.lwrProcess}, killed=${this.lwrProcess?.killed}, pid=${this.lwrProcess?.pid}`
            );

            if (!this.isServerRunning && this.lwrProcess && !this.lwrProcess.killed) {
              this.logger.info('Checking if LWR server is responding via HTTP...');
              try {
                const checkServer = () =>
                  new Promise<boolean>((checkResolve) => {
                    this.logger.debug(`Making HTTP request to http://localhost:${this.port}`);
                    const req = http.get(`http://localhost:${this.port}`, (res: any) => {
                      this.logger.info(`✓ LWR server responding with status: ${res.statusCode}`);
                      checkResolve(res.statusCode === 200 || res.statusCode === 304);
                    });
                    req.on('error', (err: Error) => {
                      this.logger.warn(`HTTP check failed: ${err.message}`);
                      checkResolve(false);
                    });
                    req.setTimeout(2000, () => {
                      this.logger.warn('HTTP check timeout (2s)');
                      req.destroy();
                      checkResolve(false);
                    });
                  });

                const isResponding = await checkServer();
                this.logger.info(`HTTP check result: ${isResponding}`);

                if (isResponding) {
                  this.isServerRunning = true;
                  this.logger.success(`✅ LWR Server started on http://localhost:${this.port}`);
                  resolve(this.port);
                } else {
                  this.logger.warn('LWR server not responding yet, waiting longer...');
                }
              } catch (error) {
                this.logger.error('Error during HTTP check:', error as Error);
              }
            } else {
              this.logger.info(`Skipping HTTP check - server already running or process not alive`);
            }
          })();
        }, 5000);

        // Final timeout (30 seconds) - resolve if process still alive
        setTimeout(() => {
          if (!this.isServerRunning && this.lwrProcess && !this.lwrProcess.killed) {
            this.logger.warn("LWR server timeout - assuming it's running");
            this.isServerRunning = true;
            resolve(this.port);
          } else if (!this.isServerRunning) {
            this.logger.error('LWR process died before completing startup');
            reject(new Error('LWR server process terminated unexpectedly'));
          }
        }, 30000);
      } catch (error) {
        this.logger.error('Failed to start LWR server', error as Error);
        reject(error);
      }
    });
  }

  /**
   * Stop LWR server
   */
  async stop(): Promise<void> {
    if (this.lwrProcess) {
      this.logger.info('Stopping LWR server...');
      this.lwrProcess.kill();
      this.lwrProcess = null;
      this.isServerRunning = false;
      this.logger.success('LWR server stopped');
    }
  }

  /**
   * Check if server is running
   */
  isRunning(): boolean {
    return this.isServerRunning;
  }

  /**
   * Get server status
   */
  getStatus(): LwrServerStatus {
    return {
      isRunning: this.isServerRunning,
      port: this.port,
      url: `http://localhost:${this.port}`,
      pid: this.lwrProcess?.pid,
    };
  }

  /**
   * Get preview URL for component
   */
  getPreviewUrl(namespace: string, componentName: string): string {
    return `http://localhost:${this.port}/preview/${namespace}/${componentName}`;
  }

  /**
   * Get modules path (for component syncing)
   */
  getModulesPath(): string {
    return this.lwrModulesPath;
  }

  /**
   * Open preview in external browser
   */
  openInBrowser(url: string): void {
    const command =
      process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start' : 'xdg-open';
    exec(`${command} ${url}`);
  }

  /**
   * Ensure LWR project exists in workspace storage
   */
  private async ensureLwrProjectExists(): Promise<void> {
    if (fs.existsSync(this.lwrProjectPath)) {
      this.logger.debug('LWR project already exists');
      return;
    }

    this.logger.info('Initializing LWR project...');

    // Find the LWR template in the plugins package
    // The template is at: salesforce-metadata-plugins-visualizer/src/plugins/lwc/lwr-template
    const templatePath = this.findLwrTemplate();

    if (!fs.existsSync(templatePath)) {
      throw new Error(`LWR template not found at: ${templatePath}`);
    }

    this.logger.debug(`Found LWR template at: ${templatePath}`);

    // Ensure workspace storage exists
    if (!fs.existsSync(this.workspaceStoragePath)) {
      fs.mkdirSync(this.workspaceStoragePath, { recursive: true });
    }

    // Copy template (excluding node_modules and cache)
    this.copyDirectory(templatePath, this.lwrProjectPath, [
      'node_modules',
      '__lwr_cache__',
      '.lwr-cache',
    ]);

    // Create symlink to node_modules
    // Try extension's node_modules first (production), then plugins package (development)
    const nodeModulesLink = path.join(this.lwrProjectPath, 'node_modules');

    if (!fs.existsSync(nodeModulesLink)) {
      // Method 1: Try extension's node_modules (production VSIX)
      const extensionNodeModules = path.join(this.extensionPath, 'node_modules');

      if (fs.existsSync(extensionNodeModules)) {
        try {
          const linkType = process.platform === 'win32' ? 'junction' : 'dir';
          fs.symlinkSync(extensionNodeModules, nodeModulesLink, linkType);
          this.logger.debug(`Created symlink to extension node_modules: ${extensionNodeModules}`);
        } catch (error) {
          this.logger.warn('Could not create symlink to extension node_modules', error);
        }
      } else {
        // Method 2: Fallback to plugins package (development)
        const pluginsPackageRoot = path.resolve(templatePath, '..', '..', '..', '..');
        const pluginsNodeModules = path.join(pluginsPackageRoot, 'node_modules');

        if (fs.existsSync(pluginsNodeModules)) {
          try {
            const linkType = process.platform === 'win32' ? 'junction' : 'dir';
            fs.symlinkSync(pluginsNodeModules, nodeModulesLink, linkType);
            this.logger.debug(`Created symlink to plugins node_modules: ${pluginsNodeModules}`);
          } catch (error) {
            this.logger.warn('Could not create symlink, copying node_modules...', error);
            this.copyDirectory(pluginsNodeModules, nodeModulesLink);
          }
        } else {
          this.logger.warn('node_modules not found in extension or plugins package');
          this.logger.warn('LWR dependencies may not be available');
        }
      }
    }

    this.logger.success('LWR project initialized');
  }

  /**
   * Find the LWR template directory in the plugins package
   * @returns Path to the LWR template
   */
  private findLwrTemplate(): string {
    // Since the plugins package is externalized in webpack (not bundled),
    // we can safely use require.resolve to find it at runtime
    try {
      // Method 1: Try to resolve the main entry point
      // This works because webpack config marks it as external
      const pluginsPackagePath = require.resolve('salesforce-metadata-plugins-visualizer');
      this.logger.debug(`Plugins package resolved to: ${pluginsPackagePath}`);

      // pluginsPackagePath will be: .../packages/visualizer/dist/packages/visualizer/src/index.js
      // We need: .../src/plugins/lwc/lwr-template
      let packageRoot = path.dirname(pluginsPackagePath); // .../packages/visualizer/dist

      // Go up to packages/visualizer root
      if (packageRoot.endsWith('dist')) {
        packageRoot = path.dirname(packageRoot); // .../packages/visualizer
      }

      // Go up to plugins package root, then to src
      const pluginsRoot = path.dirname(packageRoot); // .../salesforce-metadata-plugins
      const templatePath = path.join(pluginsRoot, 'src', 'plugins', 'lwc', 'lwr-template');

      const normalizedPath = path.resolve(templatePath);
      this.logger.debug(`Resolved LWR template path: ${normalizedPath}`);

      // Verify the path exists
      if (fs.existsSync(normalizedPath)) {
        return normalizedPath;
      } else {
        this.logger.warn(`Template path resolved but not found: ${normalizedPath}`);
        throw new Error('Template not found at resolved path');
      }
    } catch (error) {
      // Fallback Method 2: Use extension path (works in both dev and packaged extension)
      this.logger.warn(
        `Could not resolve plugins package: ${error instanceof Error ? error.message : 'unknown error'}`
      );
      this.logger.info('Using fallback: resolving from extension path');

      // Extension is at: .../salesforce-metadata-visualizer/packages/vscode-extension
      // Plugins are at: .../salesforce-metadata-plugins
      const fallbackPath = path.resolve(
        this.extensionPath,
        '..', // up to packages/
        '..', // up to salesforce-metadata-visualizer/
        '..', // up to workspace root
        'salesforce-metadata-plugins',
        'src',
        'plugins',
        'lwc',
        'lwr-template'
      );

      this.logger.debug(`Fallback template path: ${fallbackPath}`);

      if (fs.existsSync(fallbackPath)) {
        return fallbackPath;
      } else {
        throw new Error(
          `LWR template not found at: ${fallbackPath}\n` +
            `Extension path: ${this.extensionPath}\n` +
            'Please ensure salesforce-metadata-plugins is installed correctly.'
        );
      }
    }
  }

  /**
   * Find LWR CLI - tries extension's node_modules first (production), then plugins package (dev)
   */
  private findLwrCli(): string {
    const lwrRelativePath = path.join('lwr', 'build', 'es', 'cli', 'cli.js');

    // Method 1: Try extension's node_modules (production VSIX)
    const extensionLwrCli = path.join(this.extensionPath, 'node_modules', lwrRelativePath);

    if (fs.existsSync(extensionLwrCli)) {
      this.logger.debug(`Found LWR CLI in extension: ${extensionLwrCli}`);
      return extensionLwrCli;
    }

    // Method 2: Try workspace root node_modules (npm workspaces in development)
    // In development, extension is at workspace/packages/vscode-extension
    // and npm hoists dependencies to workspace/node_modules
    const workspaceRootLwrCli = path.join(
      this.extensionPath,
      '..',
      '..',
      'node_modules',
      lwrRelativePath
    );

    if (fs.existsSync(workspaceRootLwrCli)) {
      this.logger.debug(`Found LWR CLI in workspace root: ${workspaceRootLwrCli}`);
      return workspaceRootLwrCli;
    }

    // Method 3: Try plugins package node_modules (should not be used)
    try {
      const templatePath = this.findLwrTemplate();
      const pluginsPackageRoot = path.resolve(templatePath, '..', '..', '..', '..');
      const pluginsLwrCli = path.join(pluginsPackageRoot, 'node_modules', lwrRelativePath);

      if (fs.existsSync(pluginsLwrCli)) {
        this.logger.warn(`Using LWR CLI from plugins package: ${pluginsLwrCli}`);
        this.logger.warn('This may cause module resolution issues in development');
        return pluginsLwrCli;
      }
    } catch {
      this.logger.debug('Could not find LWR in plugins package');
    }

    // Method 4: Return extension path anyway (will fail with clear error message)
    return extensionLwrCli;
  }

  /**
   * Find the actual Node.js executable (not VS Code's internal Node)
   */
  private findNodeExecutable(): string {
    try {
      // Try to find node in PATH using 'which' command
      // This will find Volta's node, nvm's node, or system node
      const nodePath = execSync('which node', { encoding: 'utf-8' }).trim();

      if (nodePath && fs.existsSync(nodePath)) {
        this.logger.debug(`Found node via 'which': ${nodePath}`);
        return nodePath;
      }
    } catch {
      this.logger.debug('Could not find node via which command');
    }

    // Fallback: Try common locations
    const commonPaths = [
      '/usr/local/bin/node',
      '/opt/homebrew/bin/node',
      path.join(process.env.HOME || '', '.volta/bin/node'),
      path.join(process.env.HOME || '', '.nvm/current/bin/node'),
    ];

    for (const nodePath of commonPaths) {
      if (fs.existsSync(nodePath)) {
        this.logger.debug(`Found node at: ${nodePath}`);
        return nodePath;
      }
    }

    // Last resort: use process.execPath (VS Code's Node)
    this.logger.warn('Could not find system node, using process.execPath (may not work correctly)');
    return process.execPath;
  }

  /**
   * Copy directory recursively
   */
  private copyDirectory(src: string, dest: string, exclude: string[] = []): void {
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }

    const entries = fs.readdirSync(src, { withFileTypes: true });

    for (const entry of entries) {
      if (exclude.includes(entry.name)) {
        continue;
      }

      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);

      if (entry.isDirectory()) {
        this.copyDirectory(srcPath, destPath, exclude);
      } else {
        fs.copyFileSync(srcPath, destPath);
      }
    }
  }
}
