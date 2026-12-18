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
 * no longer does). The labeler ignores labels without `paths`, except
 * `e2e:skipped-fork`, which label-pr.mjs applies and removes by its own rule.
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
      // Shared UI components rendered inside plugin webviews (ErrorBoundary and
      // FlowIcons under shared/components; the CanvasViewport pan/zoom canvas
      // under shared/ui/components) — a change here affects every plugin UI the
      // host renders, so flag it for review the same way.
      'src/shared/components/**',
      'src/shared/ui/components/**',
    ],
  },
  {
    // Baselines: editing these can make a broken change pass.
    name: 'e2e:tests-changed',
    color: 'fbca04',
    description: 'Touches e2e test code (specs, setup, mock hosts) or the label rules',
    paths: [
      'platforms/e2e/playwright/specs/**',
      'platforms/e2e/playwright/setup/**',
      // The real-adapter host: parent page and engine wiring.
      'platforms/e2e/playwright/helpers/**',
      // Unit tests for the coverage gate.
      'platforms/e2e/playwright/__tests__/**',
      // The mock seam (web lane): host page and its suite.
      'platforms/e2e/playwright/mock-seam/**',
      // Code both lanes share. Not `shared/test-data/**` or `shared/payloads/**`: those are fixtures.
      // The per-plugin render cases (selectors, fixture names).
      'platforms/e2e/shared/cases/**',
      // The per-plugin component assertions both lanes run.
      'platforms/e2e/shared/assertions/**',
      // The one code file in test-data: the fixture project root and the id -> fixture path map.
      'platforms/e2e/shared/test-data/fixtures.ts',
      // The VS Code (Electron) lane: specs, helpers, the VS Code setup, and the
      // test-only extension that pushes payloads to payload-only plugins.
      'platforms/e2e/electron/specs/**',
      'platforms/e2e/electron/support/**',
      'platforms/e2e/electron/setup/**',
      'platforms/e2e/electron/payload-caller/**',
      // Unit tests for the VS Code lane's setup helpers.
      'platforms/e2e/electron/__tests__/**',
      // The label rules themselves: dropping a label here would go unnoticed.
      '.github/labels.mjs',
    ],
  },
  {
    // Not path-driven: label-pr.mjs sets it from the PR (fork PR) and the visualizer repo's visibility.
    name: 'e2e:skipped-fork',
    color: 'c5def5',
    description: 'Fork PR, visualizer repo private: Integration, Web E2E, VS Code E2E skipped',
  },
];
