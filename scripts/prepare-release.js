#!/usr/bin/env node

/**
 * prepare-release.js — release preparation script (plugins repo)
 *
 * Usage:
 *   node scripts/prepare-release.js --bump <patch|minor|major> [--version <explicit>] [--core-sdk-version <version>]
 *
 * Bumps the version in package.json. If --core-sdk-version is provided,
 * updates the peerDependency on @salesforce/metadata-core-sdk.
 * Outputs a JSON manifest to stdout.
 */

import { readFileSync, writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--bump' && argv[i + 1]) {
      args.bump = argv[++i];
    } else if (argv[i] === '--version' && argv[i + 1]) {
      args.version = argv[++i];
    } else if (argv[i] === '--core-sdk-version' && argv[i + 1]) {
      args.coreSdkVersion = argv[++i];
    }
  }
  return args;
}

function bumpVersion(version, bump) {
  const parts = version.split('.').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) {
    throw new Error(`Invalid version: ${version}`);
  }
  const [major, minor, patch] = parts;
  switch (bump) {
    case 'major':
      return `${major + 1}.0.0`;
    case 'minor':
      return `${major}.${minor + 1}.0`;
    case 'patch':
      return `${major}.${minor}.${patch + 1}`;
    default:
      throw new Error(`Invalid bump type: ${bump}. Must be patch, minor, or major.`);
  }
}

function main() {
  const args = parseArgs(process.argv);

  if (!args.bump && !args.version) {
    console.error('Usage: node scripts/prepare-release.js --bump <patch|minor|major> [--version <explicit>] [--core-sdk-version <version>]');
    process.exit(1);
  }

  const pkgPath = resolve(__dirname, '..', 'package.json');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  const oldVersion = pkg.version;

  const newVersion = args.version || bumpVersion(oldVersion, args.bump);

  pkg.version = newVersion;

  if (args.coreSdkVersion && pkg.peerDependencies && pkg.peerDependencies['@salesforce/metadata-core-sdk'] !== undefined) {
    pkg.peerDependencies['@salesforce/metadata-core-sdk'] = `^${args.coreSdkVersion}`;
  }

  // Swap file: devDep to match peerDep range for npm publishing
  if (pkg.devDependencies?.['@salesforce/metadata-core-sdk']?.startsWith('file:')) {
    const peerVersion = pkg.peerDependencies?.['@salesforce/metadata-core-sdk'];
    if (peerVersion) {
      pkg.devDependencies['@salesforce/metadata-core-sdk'] = peerVersion;
    }
  }

  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');

  const manifest = {
    package: pkg.name,
    oldVersion,
    newVersion,
    updatedFiles: ['package.json']
  };

  console.log(JSON.stringify(manifest));
}

main();
