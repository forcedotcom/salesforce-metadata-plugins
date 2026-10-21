/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — where the host comes from, and the checks that it is the right one.
 *
 * The web lane tests THIS checkout's plugins against the visualizer repo's web
 * host. The host is not an npm dependency of this repo. It is a visualizer
 * checkout, named by `E2E_HOST_DIR`, prepared like this (CI does the same in
 * `.github/workflows/webE2E.yml`):
 *
 *   1. clone `forcedotcom/salesforce-metadata-visualizer` and `npm ci`;
 *   2. `npm run build` + `npm pack` here, and unpack the tarball over
 *      `<host>/node_modules/@salesforce/metadata-plugins`;
 *   3. `npm run build:core-sdk && npm run build:framework && npm run build:web`
 *      in the host (the web build copies the plugin UIs it finds in step 2).
 *
 * `checkHost()` runs once before the suite (Playwright `globalSetup`) and turns
 * each way that setup can go wrong into one clear message, instead of a render
 * test that times out.
 */
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Directory of the visualizer checkout (with the plugins overlay and `build:web` done). */
export const HOST_DIR_ENV = 'E2E_HOST_DIR';

const REPO_ROOT = path.resolve(fileURLToPath(new URL('../../../..', import.meta.url)));
const PLUGINS_PKG = '@salesforce/metadata-plugins';
const CORE_SDK_PKG = '@salesforce/metadata-core-sdk';

/** How to produce the host, appended to every setup error. */
const HOW_TO =
  'To produce it: clone forcedotcom/salesforce-metadata-visualizer, `npm ci` there, run ' +
  '`npm run build` and `npm pack` in this repo, unpack the tarball over ' +
  '<host>/node_modules/@salesforce/metadata-plugins, then run ' +
  '`npm run build:core-sdk && npm run build:framework && npm run build:web` in the host. ' +
  `Then set ${HOST_DIR_ENV}=<host>. See platforms/e2e/playwright/README.md.`;

function fail(message: string): never {
  throw new Error(`[web-e2e] ${message}\n${HOW_TO}`);
}

/** The host directory, as an absolute path. Throws with instructions when it is not set. */
export function hostDir(): string {
  const value = process.env[HOST_DIR_ENV];
  if (!value) {
    fail(`${HOST_DIR_ENV} is not set. The web lane needs a visualizer checkout as its host.`);
  }
  return path.resolve(value);
}

/** The web adapter's built entry point inside the host. */
export function adapterEntry(): string {
  return path.join(hostDir(), 'packages', 'visualizer-web-adapter', 'dist', 'index.js');
}

function readJson(file: string): Record<string, unknown> {
  return JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
}

/** Same lookup as Node's resolver: `<dir>/node_modules/<name>`, then each parent's. */
function installedPath(name: string, fromDir: string): string | null {
  let dir = fromDir;
  for (;;) {
    const candidate = path.join(dir, 'node_modules', ...name.split('/'));
    if (existsSync(candidate)) {
      return candidate;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      return null;
    }
    dir = parent;
  }
}

function sameFile(a: string, b: string): boolean {
  return existsSync(a) && existsSync(b) && readFileSync(a).equals(readFileSync(b));
}

/**
 * Playwright `globalSetup`. Fails when the host is missing, was not built, does
 * not carry this checkout's plugins, or would run two copies of core-sdk.
 */
export default function checkHost(): void {
  const host = hostDir();
  if (!existsSync(host)) {
    fail(`${HOST_DIR_ENV} points at ${host}, which does not exist.`);
  }
  if (!existsSync(adapterEntry())) {
    fail(
      `${adapterEntry()} is missing: the host's web adapter is not built (\`npm run build:web\` in ${host}).`
    );
  }

  // 1. The host must resolve THIS checkout's plugins, not the registry copy.
  const ownDist = path.join(REPO_ROOT, 'dist');
  if (!existsSync(path.join(ownDist, 'index.js'))) {
    fail(`${ownDist}/index.js is missing: run \`npm run build\` in this repo first.`);
  }
  const installedPlugins = path.join(host, 'node_modules', ...PLUGINS_PKG.split('/'));
  if (!sameFile(path.join(installedPlugins, 'dist', 'index.js'), path.join(ownDist, 'index.js'))) {
    fail(
      `${installedPlugins} is not this checkout's build (dist/index.js differs or is missing). ` +
        'The host would run the released plugins. Repeat the pack-and-unpack step after the latest build.'
    );
  }

  // 2. The adapter serves the UIs it copied at build time. They must be this checkout's.
  const ownPlugins = path.join(ownDist, 'plugins');
  const adapterPlugins = path.join(host, 'packages', 'visualizer-web-adapter', 'dist', 'plugins');
  const stale: string[] = [];
  for (const entry of readdirSync(ownPlugins, { withFileTypes: true })) {
    const ui = path.join(ownPlugins, entry.name, 'ui', 'index.html');
    if (entry.isDirectory() && existsSync(ui)) {
      if (!sameFile(ui, path.join(adapterPlugins, entry.name, 'ui', 'index.html'))) {
        stale.push(entry.name);
      }
    }
  }
  if (stale.length > 0) {
    fail(
      `the adapter's UI for ${stale.join(', ')} is missing or differs from this checkout's build. ` +
        'Run `npm run build:web` in the host after unpacking the plugins.'
    );
  }

  // 3. One core-sdk. Two copies break `instanceof` and singletons such as TransformerRegistry.
  const fromPlugins = installedPath(CORE_SDK_PKG, installedPlugins);
  const fromHost = installedPath(CORE_SDK_PKG, host);
  if (!fromPlugins || !fromHost || realpathSync(fromPlugins) !== realpathSync(fromHost)) {
    fail(
      `two copies of ${CORE_SDK_PKG}: the plugins resolve ${fromPlugins ?? '(none)'}, ` +
        `the host resolves ${fromHost ?? '(none)'}. Remove the nested copy under the plugins package.`
    );
  }

  // 4. Report what ran. Warn (do not fail) when the host's core-sdk leaves our peer range.
  const sdkVersion = String(readJson(path.join(realpathSync(fromHost), 'package.json')).version);
  const peers = readJson(path.join(REPO_ROOT, 'package.json')).peerDependencies as Record<
    string,
    string
  >;
  const peerRange = peers[CORE_SDK_PKG];
  const hostMajor = sdkVersion.split('.')[0];
  const peerMajor = peerRange.match(/\d+/)?.[0];
  console.log(`[web-e2e] host: ${host}\n[web-e2e] host ${CORE_SDK_PKG}@${sdkVersion}`);
  if (peerMajor !== hostMajor) {
    console.warn(
      `[web-e2e] WARNING: host ${CORE_SDK_PKG}@${sdkVersion} is outside this repo's peer range ${peerRange}.`
    );
  }
}
