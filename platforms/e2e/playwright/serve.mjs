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
 * `platforms/e2e/<seam>/mock-host/`) — so it stays apart from it.
 *
 * Root is the repo's `dist/`; a request for `/plugins/<id>/ui/` resolves to that
 * plugin's built `index.html`. With no E2E_SERVE_PORT, the OS picks a free port; the
 * "listening on port N" line is what playwright.config.ts waits for.
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const DIST_ROOT = path.resolve(fileURLToPath(new URL('../../../dist', import.meta.url)));
// Port: pick your own with `E2E_SERVE_PORT=9000 npm run test:e2e:web`; otherwise 0, so
// the OS picks a free port. A pinned port that is busy fails the run.
// A dedicated name: a generic PORT is often set for other dev servers.
const PORT = Number(process.env.E2E_SERVE_PORT) || 0;
const HOST = '127.0.0.1';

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

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://${HOST}`);
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) {
      rel += 'index.html';
    }
    // Resolve inside DIST_ROOT and reject path traversal. '.' keeps the leading
    // '/' from making rel absolute; the path.sep check stops sibling dirs like
    // dist-other/ that share the "dist" prefix.
    const filePath = path.resolve(DIST_ROOT, '.' + rel);
    if (filePath !== DIST_ROOT && !filePath.startsWith(DIST_ROOT + path.sep)) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    const body = await readFile(filePath);
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath)] ?? 'application/octet-stream',
    });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
});

// Loopback only: dist/ must not be reachable from the LAN.
server.listen(PORT, HOST, () => {
  const { port } = server.address();
  console.log(`[e2e serve] listening on port ${port} (http://${HOST}:${port}, root: ${DIST_ROOT})`);
});
