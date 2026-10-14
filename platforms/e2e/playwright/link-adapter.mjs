/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * E2E BASELINE (PRs touching this get the `e2e:tests-changed` label) — wires the REAL web adapter to THIS checkout.
 *
 * `@salesforce/metadata-visualizer-web` (a devDependency) builds its engine on
 * `@salesforce/metadata-visualizer-core`, which imports
 * `@salesforce/metadata-plugins` — the package this repo publishes — and reads
 * plugin UIs from its own `dist/plugins/`. Out of the box both come from npm,
 * i.e. the last RELEASE. To test the PR's plugins instead, this script:
 *
 *  1. Replaces the registry copy of `@salesforce/metadata-plugins` with a
 *     symlink to this repo root, so the framework loads the PR's parsers
 *     (`dist/index.js`, from `npm run build`).
 *  2. Copies this repo's `dist/plugins/<id>/ui` over the adapter's
 *     `dist/plugins/<id>/ui` (where `BundledPluginAssetReader` reads), so the
 *     bundles it serves are the PR's UI builds. Plugins the release lacks
 *     (e.g. flowintent) are added.
 *
 * WARNING — THIS MUTATES `node_modules`. It is built for CI, where the checkout
 * is thrown away. Avoid running it locally unless you need to: step 1 leaves
 * `node_modules/@salesforce/metadata-plugins` as a symlink back to the repo
 * root (a loop that file watchers, `vsce` / `npm pack` and other tools that
 * walk `node_modules` can trip on), and step 2 overwrites the adapter's release
 * UIs with no backup. If you did run it locally, run `npm ci` afterwards to get
 * the release versions of both packages back.
 *
 * Nothing outside `node_modules` changes. Plugin dirs this script ADDED to the
 * adapter (ones the release lacks) are listed in `dist/plugins/.e2e-overlay.json`,
 * and a later run removes those that are no longer built, so a deleted plugin
 * cannot linger.
 *
 * Idempotent, and cheap enough to run before every test run: it is the
 * Playwright `globalSetup` (run via `npm run test:e2e:web`). `npm ci` /
 * `npm install` undo step 1, and a rebuild makes step 2 stale; the next test
 * run redoes both.
 */
import fs, {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const PLUGINS_PKG = '@salesforce/metadata-plugins';
const ADAPTER_PKG = '@salesforce/metadata-visualizer-web';
const CORE_PKG = '@salesforce/metadata-visualizer-core';

function fail(message) {
  throw new Error(`[e2e link-adapter] ${message}`);
}

/**
 * Where `name` sits in `node_modules`, found the way Node's resolver walks:
 * `<dir>/node_modules/<name>`, then each parent's. The path is NOT realpath'd,
 * so a symlink made by an earlier run is seen as one. (`require.resolve` is no
 * help: the adapter's `exports` hides its package.json.)
 */
function installedPath(name, fromDir) {
  let dir = fromDir;
  for (;;) {
    const candidate = path.join(dir, 'node_modules', ...name.split('/'));
    if (existsSync(candidate) || isLink(candidate)) {
      return candidate;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      return null;
    }
    dir = parent;
  }
}

function isLink(p) {
  try {
    return lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
}

/** Point the framework's `@salesforce/metadata-plugins` at this repo. */
function linkPlugins(coreDir) {
  // Resolve from the framework package, not the repo root: npm may nest it.
  const target = installedPath(PLUGINS_PKG, fs.realpathSync(coreDir));
  if (!target) {
    fail(`${PLUGINS_PKG} is not installed for ${CORE_PKG}; run npm ci`);
  }
  if (!existsSync(path.join(REPO_ROOT, 'dist', 'index.js'))) {
    fail(
      'dist/index.js is missing: run `npm run build` first (the framework loads the compiled plugins)'
    );
  }
  if (isLink(target) && path.resolve(path.dirname(target), readlinkSync(target)) === REPO_ROOT) {
    return target;
  }
  // Only ever replace what is verifiably the registry copy of our own package.
  const manifestPath = path.join(target, 'package.json');
  const name = existsSync(manifestPath)
    ? JSON.parse(readFileSync(manifestPath, 'utf8')).name
    : null;
  if (name !== PLUGINS_PKG || !target.includes(`${path.sep}node_modules${path.sep}`)) {
    fail(`refusing to replace ${target}: not an installed copy of ${PLUGINS_PKG}`);
  }
  rmSync(target, { recursive: true, force: true });
  symlinkSync(REPO_ROOT, target, 'dir');
  return target;
}

const OVERLAY_MANIFEST = '.e2e-overlay.json';

// A plugin id is a folder name: no separators, no `..`. The manifest sits in
// `node_modules` and ids from it end up in `rmSync`, so anything else is dropped.
const PLUGIN_ID = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

function readAdded(manifestPath) {
  try {
    const parsed = JSON.parse(readFileSync(manifestPath, 'utf8'));
    return Array.isArray(parsed.added)
      ? parsed.added.filter((id) => typeof id === 'string' && PLUGIN_ID.test(id))
      : [];
  } catch {
    return [];
  }
}

function overlayUi(adapterDir) {
  const from = path.join(REPO_ROOT, 'dist', 'plugins');
  if (!existsSync(from)) {
    fail('dist/plugins is missing: run `npm run build` first');
  }
  const pluginsDir = path.join(adapterDir, 'dist', 'plugins');
  const manifestPath = path.join(pluginsDir, OVERLAY_MANIFEST);
  const previouslyAdded = readAdded(manifestPath);
  const added = new Set(previouslyAdded);
  const copied = [];
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const ui = path.join(from, entry.name, 'ui');
    if (!entry.isDirectory() || !existsSync(path.join(ui, 'index.html'))) {
      continue;
    }
    const dest = path.join(pluginsDir, entry.name, 'ui');
    if (!existsSync(path.join(pluginsDir, entry.name))) {
      added.add(entry.name);
    }
    rmSync(dest, { recursive: true, force: true });
    mkdirSync(path.dirname(dest), { recursive: true });
    cpSync(ui, dest, { recursive: true });
    copied.push(entry.name);
  }
  if (copied.length === 0) {
    fail('no built plugin UI found under dist/plugins/*/ui');
  }
  // Drop plugin dirs this script added earlier that are no longer built.
  for (const id of previouslyAdded) {
    if (!copied.includes(id)) {
      // Belt and braces: even a valid-looking id must resolve inside pluginsDir.
      const stale = path.resolve(pluginsDir, id);
      if (path.dirname(stale) === path.resolve(pluginsDir)) {
        rmSync(stale, { recursive: true, force: true });
      }
      added.delete(id);
    }
  }
  writeFileSync(manifestPath, `${JSON.stringify({ added: [...added].sort() }, null, 2)}\n`);
  return copied;
}

/** Link the parsers and overlay the UIs. Returns what it did. */
export function linkAdapter() {
  const adapterDir = installedPath(ADAPTER_PKG, REPO_ROOT);
  if (!adapterDir) {
    fail(`${ADAPTER_PKG} is not installed; run npm ci`);
  }
  const coreDir = installedPath(CORE_PKG, fs.realpathSync(adapterDir));
  if (!coreDir) {
    fail(`${CORE_PKG} (the adapter's framework) is not installed; run npm ci`);
  }
  const linked = linkPlugins(coreDir);
  const plugins = overlayUi(adapterDir);
  return { adapterDir, linked, plugins };
}

/**
 * Playwright `globalSetup`. CI only by default (GitHub Actions sets `CI`): it
 * mutates `node_modules` (see the header). Set `E2E_LINK_ADAPTER=1` to opt in
 * locally, and run `npm ci` afterwards.
 */
export default function globalSetup() {
  if (!process.env.CI && process.env.E2E_LINK_ADAPTER !== '1') {
    fail(
      'refusing to mutate node_modules outside CI. Set E2E_LINK_ADAPTER=1 to run locally ' +
        '(then `npm ci` to restore the release packages).'
    );
  }
  linkAdapter();
}
