# E2E tests

End-to-end tests for the plugin UIs. There are two lanes. They test different
things and run separately.

| Lane                        | What it runs                                                                              | Needs                                         | Docs                                                       |
| --------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------- | ---------------------------------------------------------- |
| [`playwright/`](playwright) | Each plugin's **built** UI in Chromium, hosted by the visualizer repo's real web adapter. | `npm run build` + `E2E_HOST_DIR`. No VS Code. | [playwright/README.md](playwright/README.md)               |
| [`vscode/`](vscode)         | The real extension (release VSIX) in VS Code, via ExTester.                               | VS Code + VSIX download, opens a GUI.         | [vscode/E2E_TESTING_GUIDE.md](vscode/E2E_TESTING_GUIDE.md) |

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
    host-contract.ts # postMessage wire types shared by the e2e hosts
  vscode/            # VS Code lane — specs/, utils/, settings.json, guides
    mock-host/       # small mock seam for the Playwright lane (plugin as the top page)
```

## Shared test data

`test-data/sfdc-proj/` is a minimal SFDX project
(`force-app/main/default/...`). It holds:

- `flexipages/Account_Record_Page.flexipage-meta.xml`
- `objects/SchemaTestA__c`, `objects/SchemaTestB__c` (with fields), `objects/Test__c`

The Playwright lane does **not** read this folder. It has its own committed
fixtures (`playwright/fixtures/metadata/`). The flexipage and schema fixtures
has six files that are byte-for-byte copies of files above (the flexipage, the
two schema objects and their three fields). The other fixtures there exist only
for the Playwright lane. If you change a copied file, change the other, or say
in the PR why they differ.

The project has no flow, agent or permission set files yet. The Playwright lane
has fixtures for those; the VS Code lane has no specs for them yet.

## Running

```bash
# Playwright (web) lane
npm run build
E2E_HOST_DIR=<visualizer checkout> npm run test:e2e:web   # host setup: playwright/README.md
npm run test:e2e:web:coverage   # required-tag check, no build needed

# VS Code lane
npm run vs:e2e          # against the latest release VSIX
npm run vs:e2e:local    # with locally built plugins overlaid on the VSIX
```

## CI

- `commit.yml` runs the **Web E2E** job (`webE2E.yml`) on every PR. It
  runs the Playwright lane only: coverage gate, lint and typecheck of
  `playwright/`, build, check out the visualizer (`main` HEAD, or the
  `visualizer-ref` input; needs `IDEE_GH_TOKEN`), unpack this PR's `npm pack`
  over its plugins, build its web host, then the suite. The visualizer SHA is
  in the job summary. `releasePackage.yml` runs it too, as a release gate.
- `prLabeler.yml` labels PRs by the paths they touch (rules in
  `.github/labels.mjs`). It runs on `pull_request_target` with a base-branch
  checkout, so fork PRs get labels too and no PR code runs with the write token:

  | Label               | Paths                                                                                                                                                                                                  |
  | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
  | `contract:changed`  | `*Visualizer.ts`, `src/index.ts`, plugin `types/`, `src/shared/uem/types/`, `src/shared/uem/transformer/`, `*SelectionGraph.ts`, `ui/main.tsx`, `createPluginApp.tsx`, `*Parser.ts`, `uemTreeUtils.ts` |
  | `e2e:tests-changed` | `playwright/specs`, `setup`, `helpers`, `playwright/__tests__`; `*/mock-host/**`, `shared/**`; `vscode/specs`, `vscode/utils`; `.github/labels.mjs`. Not fixtures, config, CI or the gate scripts      |

  The job also leaves one sticky comment listing the matched labels and their
  files. A match never fails it, and the check does not block merge. Transient API
  errors are retried (a comment POST only on rate limits, since a repeat would
  post twice); a real one (e.g. 401/422) shows as a red check with an error
  annotation. Over GitHub's
  3000-file list cap it warns and only adds labels.

## Rule for new plugins

Every plugin has a UI (`ui/main.tsx`) and ships its Playwright spec in the
same PR: `playwright/specs/<pluginId>.e2e.ts`. `npm run test:e2e:web:coverage`
fails if it is missing or lacks a required tag. The build allows a plugin
without a UI, but none exists today, so the gate fails on one instead of
skipping it. A spec left behind for a plugin that is gone fails too. See
[playwright/README.md](playwright/README.md#adding-a-plugin).
