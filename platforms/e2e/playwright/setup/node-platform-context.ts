/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — a real Node `IPlatformContext` used to drive the plugin
 * parsers over committed metadata fixtures (the "real-parse" render source).
 *
 * Unlike the jest parser tests (which stub `readFile` with a fixed string),
 * this reads the fixtures off disk through `node:fs` + `glob`, so the render
 * payload is produced by the same parse path the framework would run. The
 * metadata fixtures are committed baselines; the parsers are live production code.
 */
import { readFile as fsReadFile, stat, readdir, access } from 'node:fs/promises';
import path from 'node:path';
import { glob } from 'glob';
import type { IPlatformContext } from '@salesforce/metadata-core-sdk';

const ok = <T>(data: T) => ({ success: true as const, data });
const fail = (message: string) => ({ success: false as const, error: { message } });

const noopLogger = (() => {
  const logger: Record<string, unknown> = {
    debug: () => {},
    info: () => {},
    warn: () => {},
    error: () => {},
    success: () => {},
    log: () => {},
    setLevel: () => {},
    getLevel: () => 'info',
    createChild: () => logger,
  };
  return logger;
})();

const noopSpan = {
  setAttribute: () => {},
  setAttributes: () => {},
  addEvent: () => {},
  recordException: () => {},
  setStatus: () => {},
  end: () => {},
};

const noopTelemetry = (() => {
  const telemetry: Record<string, unknown> = {
    sendEvent: () => {},
    sendException: () => {},
    startSpan: () => noopSpan,
    withSpan: async (_name: string, fn: (span: typeof noopSpan) => unknown) => fn(noopSpan),
    createChild: () => telemetry,
  };
  return telemetry;
})();

/**
 * Build an `IPlatformContext` rooted at `workspaceRoot`. `findFiles` globs
 * relative to that root and returns absolute paths (what the SchemaParser's
 * `startsWith(objectsRoot)` filter expects).
 */
export function createNodePlatformContext(workspaceRoot: string): IPlatformContext {
  const fileSystem = {
    readFile: async (p: string) => {
      try {
        return ok(await fsReadFile(p, 'utf8'));
      } catch (e) {
        return fail(e instanceof Error ? e.message : String(e));
      }
    },
    writeFile: async () => ok(undefined),
    exists: async (p: string) => {
      try {
        await access(p);
        return true;
      } catch {
        return false;
      }
    },
    getMetadata: async (p: string) => {
      try {
        await stat(p);
        return ok({ path: p, fileName: path.basename(p), extension: path.extname(p) });
      } catch (e) {
        return fail(e instanceof Error ? e.message : String(e));
      }
    },
    readDirectory: async (dirPath: string) => {
      try {
        const entries = await readdir(dirPath, { withFileTypes: true });
        return ok(entries.map((d) => ({ name: d.name, isFile: d.isFile() })));
      } catch (e) {
        return fail(e instanceof Error ? e.message : String(e));
      }
    },
    findFiles: async (pattern: string, maxResults?: number) => {
      try {
        const matches = await glob(pattern, { cwd: workspaceRoot, absolute: true, nodir: true });
        return ok(typeof maxResults === 'number' ? matches.slice(0, maxResults) : matches);
      } catch (e) {
        return fail(e instanceof Error ? e.message : String(e));
      }
    },
    getWorkspaceRoot: () => workspaceRoot,
    normalizePath: (p: string) => path.normalize(p),
    separator: path.sep,
    basename: (p: string, ext?: string) => path.basename(p, ext),
    dirname: (p: string) => path.dirname(p),
    join: (...s: string[]) => path.join(...s),
    extname: (p: string) => path.extname(p),
    parse: (p: string) => path.parse(p),
    relative: (from: string, to: string) => path.relative(from, to),
    resolve: (...s: string[]) => path.resolve(...s),
    isAbsolute: (p: string) => path.isAbsolute(p),
  };

  return {
    logger: noopLogger,
    telemetry: noopTelemetry,
    fileSystem,
  } as unknown as IPlatformContext;
}
