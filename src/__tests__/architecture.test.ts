/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import * as path from 'path';
import type { ArchitectureConfig } from '@salesforce/metadata-core-sdk/test-helpers';
import { validateArchitecture, reportViolations } from '@salesforce/metadata-core-sdk/test-helpers';
import { getAllVisualizers } from '../index';

const packageRoot = path.resolve(__dirname, '..');

const config: ArchitectureConfig = {
  suites: {
    noFrameworkImports: {
      description: 'Plugins should not import from framework or extension',
      bannedPackages: [
        '@salesforce/metadata-visualizer-core',
        'salesforce-metadata-visualizer-vscode',
      ],
      excludePatterns: ['**/__tests__/**', '__tests__/**'],
      excludeFiles: [],
      errorMessage: 'Plugins depend only on core-sdk; do not import framework or extension.',
    },
    noNodeModules: {
      description: 'Plugins should not import Node.js fs directly',
      bannedPackages: ['fs', 'node:fs'],
      excludePatterns: ['**/__tests__/**', '__tests__/**', '**/scripts/**'],
      excludeFiles: [],
      errorMessage: 'Avoid direct fs; use abstractions or keep I/O in framework.',
    },
  },
};

describe('Architecture Tests - Plugins', () => {
  describe('Import Restrictions', () => {
    for (const [suiteName, suite] of Object.entries(config.suites)) {
      describe(suiteName, () => {
        it(`should have no violations: ${suite.description}`, async () => {
          const results = await validateArchitecture(packageRoot, config);
          const violations = results[suiteName];
          if (violations.length > 0) {
            throw new Error(reportViolations(suiteName, suite, violations));
          }
        });
      });
    }
  });

  it('should have valid configuration', () => {
    expect(Object.keys(config.suites).length).toBeGreaterThan(0);
    for (const [, suite] of Object.entries(config.suites)) {
      expect(suite.excludePatterns.length).toBeGreaterThanOrEqual(0);
      expect(
        (suite.bannedPackages?.length ?? 0) + (suite.bannedPatterns?.length ?? 0)
      ).toBeGreaterThan(0);
    }
  });

  it('enforces payload-only metadata and parser invariants for every plugin', () => {
    for (const plugin of getAllVisualizers()) {
      const metadata = plugin.getMetadataPluginInfo();
      expect(metadata.filePatterns.length === 0).toBe(metadata.payloadOnly === true);
      if (metadata.payloadOnly) {
        expect(typeof plugin.parser.parseContent).toBe('function');
      }
    }
  });

  it('requires BSD headers on FlowIntent UI sources', async () => {
    const fs = await import('fs/promises');
    const glob = await import('glob');
    const files = await glob.glob('src/plugins/flowintent/ui/**/*.{ts,tsx}', { cwd: packageRoot });
    for (const file of files) {
      const source = await fs.readFile(path.join(packageRoot, file), 'utf8');
      expect(source).toContain('Licensed under the BSD 3-Clause license');
    }
  });

  it('requires plugin UIs to import shared code through the @shared alias', async () => {
    const fs = await import('fs/promises');
    const glob = await import('glob');
    const files = await glob.glob('src/plugins/**/ui/**/*.{ts,tsx}', { cwd: packageRoot });
    const violations: string[] = [];
    for (const file of files) {
      const source = await fs.readFile(path.join(packageRoot, file), 'utf8');
      if (/from\s+['"][^'"]*\/shared\//.test(source)) {
        violations.push(file);
      }
    }
    expect(violations).toEqual([]);
  });
});
