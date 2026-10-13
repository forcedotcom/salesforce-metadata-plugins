# E2E tests

End-to-end tests for the plugin UIs. There are two lanes. They test different
things and run separately.

| Lane                        | What it runs                                                                       | Needs                                   | Docs                                                       |
| --------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------- |
| [`playwright/`](playwright) | Each plugin's **built** UI in Chromium, fed by a mock host (vscode and web seams). | `npm run build`. No VS Code, no engine. | [playwright/README.md](playwright/README.md)               |
| [`vscode/`](vscode)         | The real extension (release VSIX) in VS Code, via ExTester.                        | VS Code + VSIX download, opens a GUI.   | [vscode/E2E_TESTING_GUIDE.md](vscode/E2E_TESTING_GUIDE.md) |

Use the Playwright lane for plugin UI behaviour: rendering, the bootstrap,
live updates, error handling, vibe-edit. Use the VS Code lane for what only the
real host does: opening files, commands, settings, webview wiring.

## Layout

```
platforms/e2e/
  README.md          # this file (shared parts)
  test-data/
    sfdc-proj/       # a small SFDX project (the VS Code lane opens it as the workspace)
  playwright/        # Playwright lane (runner, specs, fixtures) — see playwright/README.md
  shared/
    host-contract.ts # postMessage wire types shared by both mock hosts
  vscode/            # VS Code lane — specs/, utils/, settings.json, guides
    mock-host/       # VS Code seam for the Playwright lane (plugin as the top page)
  web/
    mock-host/       # web-adapter seam for the Playwright lane (plugin in an iframe)
```

## Shared test data

`test-data/sfdc-proj/` is a minimal SFDX project
(`force-app/main/default/...`). It holds:

- `flexipages/Account_Record_Page.flexipage-meta.xml`
- `objects/SchemaTestA__c`, `objects/SchemaTestB__c` (with fields), `objects/Test__c`

The Playwright lane does **not** read this folder. It has its own committed
fixtures (`playwright/fixtures/metadata/`). The flexipage and schema fixtures
there are byte-for-byte copies of the files above. If you change one, change
the other, or say in the PR why they differ.

The project has no flow, agent or permission set files yet. The Playwright lane
has fixtures for those; the VS Code lane has no specs for them yet.

## Running

```bash
# Playwright (web) lane
npm run build
npm run test:e2e:web
npm run test:e2e:web:coverage   # required-tag check, no build needed

# VS Code lane
npm run vs:e2e          # against the latest release VSIX
npm run vs:e2e:local    # with locally built plugins overlaid on the VSIX
```

## CI

- `commit.yml` runs the **Plugin E2E** job (`pluginE2E.yml`) on every PR. It
  runs the Playwright lane only: coverage gate, lint and typecheck of
  `playwright/`, build, then the suite.
- `prLabeler.yml` labels PRs by the paths they touch (rules in
  `.github/labels.mjs`). It runs on `pull_request_target` with a base-branch
  checkout, so fork PRs get labels too and no PR code runs with the write token:

  | Label               | Paths                                                                                                                                                                                                            |
  | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `contract:changed`  | `*Visualizer.ts`, `src/index.ts`, plugin `types/`, `src/shared/uem/types/`, `*SelectionGraph.ts`, `ui/main.tsx`, `createPluginApp.tsx`; the host contract copy: `shared/host-contract.ts`, `*/mock-host/host.ts` |
  | `e2e:tests-changed` | `playwright/specs`, `fixtures`, `setup`, config, `serve.mjs`, `coverage.mjs`; `*/mock-host/suite.ts`                                                                                                             |

  The job also leaves one sticky comment listing the matched labels and their
  files. A match never fails it, so labels do not block merge. Transient API
  errors are retried; a real one (e.g. 401/422) fails the job.

## Rule for new plugins

Every new plugin with a UI (`ui/main.tsx`) ships its Playwright spec in the
same PR: `playwright/specs/<pluginId>.e2e.ts`. `npm run test:e2e:web:coverage`
fails if it is missing or lacks a required tag. Plugins without a UI are
skipped and logged as n/a. See
[playwright/README.md](playwright/README.md#adding-a-plugin).
