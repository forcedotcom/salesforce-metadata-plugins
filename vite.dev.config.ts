/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const rootDir = process.cwd();

export default defineConfig({
  root: path.resolve(rootDir, 'src/plugins/flow/ui'),
  resolve: {
    alias: { '@shared': path.resolve(rootDir, 'src/shared') },
    dedupe: ['react', 'react-dom', '@xyflow/react'],
  },
  server: { port: 5199, open: '/preview.html' },
});
