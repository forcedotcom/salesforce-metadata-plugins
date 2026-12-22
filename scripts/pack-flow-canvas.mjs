/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(scriptDirectory, '..');
const vendorDirectory = join(repositoryRoot, 'vendor', 'flow-canvas');

function argumentValue(name) {
  const index = process.argv.indexOf(name);
  if (index === -1) return undefined;
  const value = process.argv[index + 1];
  if (!value || value.startsWith('--')) {
    throw new Error(`${name} requires a path`);
  }
  return value;
}

const sourceDirectory = resolve(
  repositoryRoot,
  argumentValue('--from') ?? '../../flow-canvas'
);
const sourceDist = join(sourceDirectory, 'dist');
const requiredFiles = [
  join(sourceDist, 'flow-canvas.mjs'),
  join(sourceDist, 'flow-canvas.css'),
  join(sourceDist, 'chunks'),
  join(vendorDirectory, 'index.d.ts'),
];

for (const requiredFile of requiredFiles) {
  if (!existsSync(requiredFile)) {
    throw new Error(`Missing ${requiredFile}. Build flow-canvas before packing it.`);
  }
}

const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
  cwd: sourceDirectory,
  encoding: 'utf8',
}).trim();
const sourcePackage = JSON.parse(readFileSync(join(sourceDirectory, 'package.json'), 'utf8'));
const version = `${sourcePackage.version}-${sha}`;
const stagingRoot = mkdtempSync(join(tmpdir(), 'salesforce-flow-canvas-'));
const stagingDirectory = join(stagingRoot, 'package');

try {
  mkdirSync(join(stagingDirectory, 'dist'), { recursive: true });
  mkdirSync(join(stagingDirectory, 'types'), { recursive: true });
  mkdirSync(vendorDirectory, { recursive: true });

  copyFileSync(join(sourceDist, 'flow-canvas.mjs'), join(stagingDirectory, 'dist', 'flow-canvas.mjs'));
  copyFileSync(join(sourceDist, 'flow-canvas.css'), join(stagingDirectory, 'dist', 'flow-canvas.css'));
  cpSync(join(sourceDist, 'chunks'), join(stagingDirectory, 'dist', 'chunks'), { recursive: true });
  copyFileSync(join(vendorDirectory, 'index.d.ts'), join(stagingDirectory, 'types', 'index.d.ts'));

  const packageJson = {
    name: '@salesforce/flow-canvas',
    version,
    type: 'module',
    exports: {
      '.': {
        types: './types/index.d.ts',
        import: './dist/flow-canvas.mjs',
      },
      './styles.css': './dist/flow-canvas.css',
    },
    files: ['dist', 'types'],
    sideEffects: true,
  };
  writeFileSync(join(stagingDirectory, 'package.json'), `${JSON.stringify(packageJson, null, 2)}\n`);

  const packedName = execFileSync(
    'npm',
    ['pack', stagingDirectory, '--pack-destination', vendorDirectory, '--json'],
    {
      cwd: repositoryRoot,
      encoding: 'utf8',
      env: { ...process.env, npm_config_cache: join(stagingRoot, 'npm-cache') },
    }
  );
  const [{ filename }] = JSON.parse(packedName);
  process.stdout.write(`Packed ${basename(filename)} from flow-canvas ${sha}\n`);
} finally {
  rmSync(stagingRoot, { recursive: true, force: true });
}
