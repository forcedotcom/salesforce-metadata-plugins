/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * labels.mjs — Central definition of all repository PR labels.
 *
 * Single source of truth. Each entry defines a label's name, color, and
 * description. An optional `paths` array of glob patterns makes the label
 * auto-applied to a PR when it touches a matching file (and removed when it
 * no longer does). The labeler ignores labels without `paths`: it never
 * applies or removes them.
 *
 * Consumed by .github/scripts/label-pr.mjs.
 */

export const labels = [
  {
    // What the host (visualizer repo) relies on from this repo.
    name: 'contract:changed',
    color: 'b60205',
    description: 'Touches the plugin/host contract (ids, payload shapes, selection, bootstrap)',
    paths: [
      // Plugin identity and routing: id, file patterns, canHandle, getAllVisualizers.
      'src/plugins/*/*Visualizer.ts',
      'src/index.ts',
      // UEM base visualizer and registry: canHandle, lifecycle, file-pattern routing.
      'src/shared/uem/transformer/**',
      // Payload shapes (parser output the UI reads; UEM is flexipage's payload).
      'src/plugins/*/types/**',
      'src/shared/uem/types/**',
      // Parsers build the payload and the selectable nodes the host receives.
      'src/plugins/*/*Parser.ts',
      // Vibe-edit selection.
      'src/plugins/*/*SelectionGraph.ts',
      // Flexipage selectable nodes come from the UEM tree helpers.
      'src/shared/utils/uemTreeUtils.ts',
      // UI side of the host messages.
      'src/plugins/*/ui/main.tsx',
      'src/shared/bootstrap/createPluginApp.tsx',
      // Package version, peerDependency range and published files.
      'package.json',
      // Our copy of the host contract, used by the e2e mock hosts.
      'platforms/e2e/shared/**',
      'platforms/e2e/*/mock-host/host*.ts',
    ],
  },
  {
    // Baselines: editing these can make a broken change pass.
    name: 'e2e:tests-changed',
    color: 'fbca04',
    description: 'Touches e2e specs, fixtures or harness',
    paths: [
      'platforms/e2e/playwright/specs/**',
      'platforms/e2e/playwright/fixtures/**',
      'platforms/e2e/playwright/setup/**',
      // The coverage gate and its source analysis, with their unit tests.
      'platforms/e2e/playwright/coverage.mjs',
      'platforms/e2e/playwright/coverage-lib.mjs',
      'platforms/e2e/playwright/__tests__/**',
      'platforms/e2e/playwright/playwright.config.ts',
      'platforms/e2e/playwright/serve.mjs',
      'platforms/e2e/playwright/tsconfig.json',
      // Mock-host suites and the shared host helpers (host.ts also counts as contract).
      'platforms/e2e/*/mock-host/**',
      'platforms/e2e/shared/**',
      // The VS Code lane: specs, helpers and the workspace they open.
      'platforms/e2e/vscode/specs/**',
      'platforms/e2e/vscode/utils/**',
      'platforms/e2e/test-data/**',
      // Lint rules that ban skipped tests.
      'eslint.config.js',
      // The CI jobs that run the tests and the gate.
      '.github/workflows/pluginE2E.yml',
      '.github/workflows/unitTests.yml',
      '.github/workflows/commit.yml',
      // The labeler itself decides what gets flagged.
      '.github/labels.mjs',
      '.github/scripts/**',
      '.github/workflows/prLabeler.yml',
    ],
  },
];
