/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Minimal static file server for the built plugin UIs.
 *
 * Chromium refuses to load `<script type="module">` over `file://` (CORS), so
 * the Playwright e2e suite serves `dist/` over HTTP instead. This is plain test
 * infrastructure — not part of the host contract (that lives in
 * `platforms/e2e/playwright/mock-seam/`) — so it stays apart from it.
 *
 * Root is the repo's `dist/`; a request for `/plugins/<id>/ui/` resolves to that
 * plugin's built `index.html`. With no E2E_SERVE_PORT, the OS picks a free port; the
 * "listening on port N" line is what playwright.config.ts waits for.
 */
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile, realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { discoverPlugins, isReactApp } from '../../../scripts/script-utils.js';

const DIST_ROOT = path.resolve(fileURLToPath(new URL('../../../dist', import.meta.url)));
// Port: pick your own with `E2E_SERVE_PORT=9000 npm run test:e2e:web`; otherwise 0, so
// the OS picks a free port. A pinned port that is busy fails the run.
// A dedicated name: a generic PORT is often set for other dev servers.
const PORT = Number(process.env.E2E_SERVE_PORT ?? 0);
const HOST = '127.0.0.1';

if (!Number.isInteger(PORT) || PORT < 0 || PORT > 65535) {
  console.error(
    `[e2e serve] E2E_SERVE_PORT must be a port number, got "${process.env.E2E_SERVE_PORT}"`
  );
  process.exit(1);
}
// Without a built UI every page is a 404 and each test fails on a timeout; stop
// here instead. dist/ alone is not enough: `tsc` creates it without any UI, and
// an old build lacks a newly added plugin. Same plugin list and UI rule as the build.
if (!existsSync(DIST_ROOT)) {
  console.error(`[e2e serve] ${DIST_ROOT} is missing: run \`npm run build\` first`);
  process.exit(1);
}
const PLUGINS_SRC = path.resolve(fileURLToPath(new URL('../../../src/plugins', import.meta.url)));
const unbuilt = discoverPlugins(PLUGINS_SRC).filter(
  (id) =>
    isReactApp(path.join(PLUGINS_SRC, id)) &&
    !existsSync(path.join(DIST_ROOT, 'plugins', id, 'ui', 'index.html'))
);
if (unbuilt.length) {
  console.error(
    `[e2e serve] no built UI for: ${unbuilt.join(', ')} (dist/plugins/<id>/ui/index.html). Run \`npm run build\`.`
  );
  process.exit(1);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

const HEADERS = { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' };

/** Is `p` `root` or inside it? The path.sep check stops sibling dirs like dist-other/. */
const isWithin = (p, root) => p === root || p.startsWith(root + path.sep);

const server = createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { ...HEADERS, Allow: 'GET, HEAD' }).end('Method not allowed');
    return;
  }
  try {
    const url = new URL(req.url ?? '/', `http://${HOST}`);
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) {
      rel += 'index.html';
    }
    // Resolve inside DIST_ROOT and reject path traversal. '.' keeps the leading
    // '/' from making rel absolute. Checked again after resolving symlinks, so a
    // link inside dist/ can't point out of it.
    const filePath = path.resolve(DIST_ROOT, '.' + rel);
    if (!isWithin(filePath, DIST_ROOT)) {
      res.writeHead(403, HEADERS).end('Forbidden');
      return;
    }
    const realFile = await realpath(filePath);
    if (!isWithin(realFile, await realpath(DIST_ROOT))) {
      res.writeHead(403, HEADERS).end('Forbidden');
      return;
    }
    const body = await readFile(realFile);
    res.writeHead(200, {
      ...HEADERS,
      'Content-Type': MIME[path.extname(filePath)] ?? 'application/octet-stream',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (err) {
    // Missing file, a directory, a bad %-escape or a NUL byte: plain 404. Anything else
    // (permissions, I/O) is a real problem: 500, and say so in the log.
    if (
      err instanceof URIError ||
      ['ENOENT', 'ENOTDIR', 'EISDIR', 'ERR_INVALID_ARG_VALUE'].includes(err?.code)
    ) {
      res.writeHead(404, HEADERS).end('Not found');
    } else {
      console.error(`[e2e serve] ${JSON.stringify(req.url)}: ${err?.message ?? err}`);
      res.writeHead(500, HEADERS).end('Server error');
    }
  }
});

// E.g. a pinned E2E_SERVE_PORT already in use: one clear line, not a raw stack.
server.on('error', (err) => {
  console.error(`[e2e serve] cannot listen on ${HOST}:${PORT}: ${err.message}`);
  process.exit(1);
});

// Loopback only: dist/ must not be reachable from the LAN.
server.listen(PORT, HOST, () => {
  const { port } = server.address();
  console.log(`[e2e serve] listening on port ${port} (http://${HOST}:${port}, root: ${DIST_ROOT})`);
});
