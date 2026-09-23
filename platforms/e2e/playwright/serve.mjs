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
 * `host/mock-host.ts`) — so it stays outside the `host/` dir.
 *
 * Root is the repo's `dist/`; a request for `/plugins/<id>/ui/` resolves to that
 * plugin's built `index.html`. PORT defaults to 8974.
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const DIST_ROOT = path.resolve(fileURLToPath(new URL('../../../dist', import.meta.url)));
const PORT = Number(process.env.PORT) || 8974;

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
    const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
    // Readiness probe for Playwright's webServer (dist/ has no root index.html).
    if (url.pathname === '/' || url.pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok');
      return;
    }
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) {
      rel += 'index.html';
    }
    // Resolve inside DIST_ROOT and reject path traversal.
    const filePath = path.join(DIST_ROOT, rel);
    if (!filePath.startsWith(DIST_ROOT)) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    const body = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
});

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`[e2e serve] dist served at http://localhost:${PORT} (root: ${DIST_ROOT})`);
});
