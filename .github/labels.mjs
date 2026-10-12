/**
 * labels.mjs — Central definition of all repository PR labels.
 *
 * Single source of truth. Each entry defines a label's name, color, and
 * description. An optional `paths` array of glob patterns makes the label
 * auto-applied to a PR when it touches a matching file (and removed when it
 * no longer does). Labels without `paths` are managed manually — they are
 * only defined here so colors/descriptions stay consistent.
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
      // Payload shapes (parser output the UI reads; UEM is flexipage's payload).
      'src/plugins/*/types/**',
      'src/shared/uem/types/**',
      // Vibe-edit selection.
      'src/plugins/*/*SelectionGraph.ts',
      // UI side of the host messages.
      'src/plugins/*/ui/main.tsx',
      'src/shared/bootstrap/createPluginApp.tsx',
      // Our copy of the host contract, used by the e2e mock hosts.
      'platforms/e2e/shared/host-contract.ts',
      'platforms/e2e/vscode/mock-host/host.ts',
      'platforms/e2e/web/mock-host/host.ts',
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
      'platforms/e2e/vscode/mock-host/suite.ts',
      'platforms/e2e/web/mock-host/suite.ts',
      'platforms/e2e/playwright/coverage.mjs',
      'platforms/e2e/playwright/playwright.config.ts',
      'platforms/e2e/playwright/serve.mjs',
    ],
  },
];
