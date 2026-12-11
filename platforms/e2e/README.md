# E2E tests

End-to-end tests for the plugin UIs. There are two lanes. They test different
things and run separately.

| Lane                        | What it runs                                                                                                        | Needs                                                  | Docs                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------- |
| [`playwright/`](playwright) | Each plugin's **built** UI in Chromium, hosted by the visualizer repo's real web adapter.                           | `npm run build` + `E2E_HOST_DIR`. No VS Code.          | [playwright/README.md](playwright/README.md) |
| [`electron/`](electron)     | Real VS Code, the real extension (a VSIX with this checkout's plugins) and the real core extension, via Playwright. | `E2E_VSIX`. Downloads VS Code. Opens a window locally. | [E2E_TESTING.md](../../E2E_TESTING.md)       |

Use the Playwright lane for plugin UI behaviour: rendering, the bootstrap,
live updates, error handling, vibe-edit. Use the VS Code lane for the essentials
through the real host: every plugin renders right in the webview (file plugins
from a file, flowintent from a payload another extension pushes), and new data
reaches an open view. The host bridge and CSP are the visualizer repo's to test.

## Layout

```
platforms/e2e/
  README.md          # this file
  shared/            # everything both lanes read; no Playwright runner code, no lane imports
    cases/           # per-plugin render table (selector, fixture name)
    assertions/      # per-plugin component assertions on a Frame/Locator root
    payloads/        # static JSON payloads (flowintent, invalid payloads for @guard)
    test-data/
      fixtures.ts    # project root path, plugin id -> fixture path
      sfdx-project/  # the SFDX project both lanes read their metadata fixtures from
  playwright/        # web lane only: Chromium + the visualizer's real web adapter
    specs/ setup/ helpers/ mock-seam/ __tests__/   # see playwright/README.md
  electron/          # VS Code lane only: Electron + Playwright, real VS Code
    specs/ setup/ support/ payload-caller/ __tests__/
```

Rule: nothing shared by both lanes lives in `playwright/`. `shared/` imports
neither lane. `playwright/` and `electron/` may import `shared/`, never each
other.

## Shared test data

`shared/test-data/sfdx-project/` is the single source of metadata fixtures for
both lanes: a real SFDX project (`sfdx-project.json`, package directory
`force-app/main/default/`). The files, one copy each:

- `flexipages/`, `flows/`, `permissionsets/`
- `aiAuthoringBundles/<Name>/<Name>.agent`
- `objects/<Object>/<Object>.object-meta.xml` and `objects/<Object>/fields/`
  (also `objects/Account/fields/...` for the standard object)

How each lane reads it:

- **Web lane:** the engine's file system is rooted at the project
  (`playwright/helpers/host.ts`). `buildPayload(id, file)` resolves `file` inside the
  plugin's folder (`shared/test-data/fixtures.ts`).
- **VS Code lane:** `electron/setup/install.ts` copies the whole project, as is, into a
  temp workspace under the work dir and opens that. The temp copy is deleted
  with the work dir; the committed files are never written.

Changing a fixture changes what "correct" means for both lanes: say so in the
PR. `shared/payloads/` keeps only the static JSON payloads.

## Running

```bash
# Playwright (web) lane
npm run build
E2E_HOST_DIR=<visualizer checkout> npm run test:e2e:web   # host setup: playwright/README.md
npm run test:e2e:web:coverage   # required-tag check, no build needed

# VS Code lane (Electron)
E2E_VSIX=/path/to/extension.vsix npm run test:e2e:vscode
```

**Work dir.** The VS Code lane fails fast when its work dir is so long that VS Code's Unix socket path
would pass the OS limit (macOS 103 bytes). Set a shorter `E2E_WORK_DIR`, e.g. `/tmp/mpe2e`
(see [E2E_TESTING.md](../../E2E_TESTING.md)).

**Display.** The VS Code lane opens a real VS Code window when you run it
locally. In CI it runs under `xvfb-run -a` (a virtual display), so nothing
shows. It never starts from `npm test`, `npm run test:e2e:web`, a git hook or
the default Playwright config: it has its own config and script. It uses a temp
profile and extensions folder, and closes VS Code at the end, also after a
failure. Details: [E2E_TESTING.md](../../E2E_TESTING.md).

## CI

- `commit.yml` runs the **Web E2E** job (`webE2E.yml`) on every PR. It
  runs the Playwright lane only: coverage gate, lint and typecheck of
  `playwright/`, build, check out the visualizer (`main` HEAD, or the
  `visualizer-ref` input; `IDEE_GH_TOKEN`, or `github.token` on fork PRs only, while the visualizer is public), unpack this PR's `npm pack`
  over its plugins, build its web host, then the suite. The visualizer SHA is
  in the job summary.
- `commit.yml` also runs the **VS Code E2E** job (`vscodeE2E.yml`). It builds a
  VSIX from the visualizer (`main` HEAD, or the `visualizer-ref` input) with this
  PR's plugins, then runs the Electron suite under `xvfb-run`. Fork PRs (any base) skip it
  while the visualizer is private (see the `visualizer-access` job). Unpinned (VS Code `stable`, latest core extension) as an
  early warning: a red job does not block merge, because the check is not
  required. `releasePackage.yml` runs both e2e jobs, pins the VS Code, core
  and services extension versions, and blocks the release if either fails.
- `prLabeler.yml` labels PRs by the paths they touch (rules in
  `.github/labels.mjs`). It runs on `workflow_run` (after `prLabelerTrigger.yml`) with a
  base-branch checkout, so fork PRs get labels too and no PR code runs with the write token:

  | Label               | Paths                                                                                                                                                                                                                                                                                                                                                                  |
  | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `contract:changed`  | `*Visualizer.ts`, `src/index.ts`, plugin `types/`, `src/shared/uem/types/`, `src/shared/uem/transformer/`, `*SelectionGraph.ts`, `ui/main.tsx`, `createPluginApp.tsx`, `*Parser.ts`, `uemTreeUtils.ts`                                                                                                                                                                 |
  | `e2e:tests-changed` | `playwright/specs`, `setup`, `helpers`, `mock-seam`, `playwright/__tests__`; `shared/cases`, `shared/assertions`, `shared/test-data/fixtures.ts`; `electron/specs`, `electron/support`, `electron/setup`, `electron/payload-caller`, `electron/__tests__`; `.github/labels.mjs`. Not the rest of `shared/test-data`, `shared/payloads`, config, CI or the gate scripts |

  `e2e:skipped-fork` is not path-driven: it marks a fork PR while the
  visualizer repo is private (the e2e jobs are skipped).

  The job also leaves one sticky comment listing the matched labels and their
  files. A match never fails it, and the check does not block merge. Transient API
  errors are retried (a comment POST only on rate limits, since a repeat would
  post twice); a real one (e.g. 401/422) shows as a red check with an error
  annotation. Over GitHub's
  3000-file list cap it warns and only adds labels.

## Rule for new plugins

Every plugin has a UI (`ui/main.tsx`) and ships its Playwright spec in the
same PR: `playwright/specs/<pluginId>.e2e.ts`. It also adds its VS Code lane
entry in the same PR: `RENDER_CASES` (`electron/support/cases.ts`) for a file
plugin, `PAYLOAD_CASES` (`electron/support/payload.ts`) for a payload-only one.
See [E2E_TESTING.md](../../E2E_TESTING.md#add-a-plugin). `npm run test:e2e:web:coverage`
fails if it is missing or lacks a required tag. The build allows a plugin
without a UI, but none exists today, so the gate fails on one instead of
skipping it. A spec left behind for a plugin that is gone fails too. See
[playwright/README.md](playwright/README.md#adding-a-plugin).
