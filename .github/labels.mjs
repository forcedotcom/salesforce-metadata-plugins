/**
 * labels.mjs — Central definition of all repository PR labels.
 *
 * Single source of truth. Each entry defines a label's name, color, and
 * description. An optional `paths` array of glob patterns makes the label
 * auto-applied to a PR when it touches a matching file (and removed when it
 * no longer does). Labels without `paths` are managed manually — they are
 * only defined here so colors/descriptions stay consistent.
 *
 * `fail: true` makes the (non-required) labeler job go red and request review
 * from `owners` — the PR still merges, but only after CODEOWNER approval. Keep
 * these globs in sync with .github/CODEOWNERS.
 *
 * Consumed by .github/scripts/label-pr.mjs.
 */

// TODO: replace with real owners (keep in sync with .github/CODEOWNERS).
const CONTRACT_OWNERS = ['@forcedotcom/TODO-contract-owners'];

export const labels = [
  {
    name: 'e2e:fixtures-changed',
    color: 'd93f0b',
    description: 'Touches e2e fixtures (committed metadata + static payloads)',
    paths: ['platforms/e2e/playwright/fixtures/**'],
    fail: true,
    owners: CONTRACT_OWNERS,
  },
  {
    name: 'contract:consumer-shapes-changed',
    color: 'b60205',
    description: 'Touches a plugin payload shape (types, selection graph, validateData, bootstrap)',
    paths: [
      'src/plugins/*/types/**',
      'src/plugins/*/*SelectionGraph.ts',
      'src/plugins/*/ui/main.tsx',
      'src/shared/bootstrap/createPluginApp.tsx',
      'platforms/e2e/playwright/fixtures/payloads/**',
    ],
    fail: true,
    owners: CONTRACT_OWNERS,
  },
  {
    name: 'e2e:tests-changed',
    color: 'fbca04',
    description: 'Touches e2e specs or harness',
    paths: [
      'platforms/e2e/playwright/specs/**',
      'platforms/e2e/playwright/host/**',
      'platforms/e2e/playwright/setup/**',
      'platforms/e2e/playwright/playwright.config.ts',
      'platforms/e2e/playwright/serve.mjs',
      'platforms/e2e/playwright/coverage.mjs',
    ],
  },
];
