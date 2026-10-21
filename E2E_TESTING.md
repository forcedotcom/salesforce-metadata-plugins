# E2E Testing: VS Code lane

Real VS Code, the real Metadata Visualizer extension, the real
`salesforce.salesforcedx-vscode-core`. Playwright drives it through Electron.

The other lane (the visualizer's web host via `E2E_HOST_DIR`, a mock seam,
Chromium) is in
[platforms/e2e/playwright/README.md](platforms/e2e/playwright/README.md).
Use that one for plugin UI behaviour. Use this one for the essentials through
the real host: each plugin renders right in the webview, and new data reaches
an open view.

Code: `platforms/e2e/electron/`.

## Run it

You need a VSIX that contains your plugins. Build one in the visualizer repo
(`npm run package:visualizer`), after packing this repo into it. CI does exactly
that, see [`.github/workflows/vscodeE2E.yml`](.github/workflows/vscodeE2E.yml).
It uses the visualizer at `main` HEAD, or at the `visualizer-ref` input (branch,
tag or SHA), the same as the web lane.

```bash
npm run build
E2E_VSIX=/path/to/salesforcedx-metadata-visualizer-vscode-X.Y.Z.vsix npm run test:e2e:vscode
```

Without `E2E_VSIX` the run stops at once with a clear message.

| Variable             | Meaning                                                                                                                                   |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `E2E_VSIX`           | Required. Path to the `.vsix` under test.                                                                                                 |
| `E2E_VSCODE_VERSION` | VS Code version to download. Default `stable` (not pinned).                                                                               |
| `E2E_KEEP_ARTIFACTS` | `1` or `true` keeps the work dir after the run (`0` does not). See below.                                                                 |
| `E2E_WORK_DIR`       | Work dir. Default `<os.tmpdir()>/mpe2e-<8 random hex>`, new per run. Must be outside the repo (inside is refused). Keep it short (below). |

**Keep the work dir short.** VS Code binds a Unix socket
`<user-data-dir>/<version>-main.sock`. macOS rejects a path over 103 bytes
(Linux: 107), and VS Code then exits at startup. Setup checks the longest path
(`setup/socket-path.ts`) before it downloads or launches anything, and fails
with the length, the limit and the fix: set a shorter `E2E_WORK_DIR`, e.g.
`E2E_WORK_DIR=/tmp/mpe2e`. Windows (named pipes) has no limit.

### Generated files

Nothing is written inside the repo. One work dir per run holds the VS Code download,
the temp profile and workspace, `test-results/` and `playwright-report/`.
A reporter (`setup/cleanup-reporter.ts`) deletes it when the run ends, pass or
fail, locally and in CI alike. So VS Code (about 900 MB) is downloaded on every
run. To inspect a failed run, keep it:

```bash
E2E_KEEP_ARTIFACTS=1 E2E_VSIX=... npm run test:e2e:vscode   # prints the dir
npx playwright show-report <work dir>/playwright-report
```

Only `1` or `true` keeps the dir. `0`, empty or anything else does not.
The default dir is `<os.tmpdir()>/mpe2e-<8 random hex>`, unique per run, so two
runs never delete each other's VS Code. The first process picks the id and
exports `E2E_RUN_ID`, so Playwright workers and the cleanup reporter use the
same dir. An `E2E_WORK_DIR` inside the repo is refused.

Delete the dir by hand afterwards. The delete is guarded: it only removes a dir
this lane created (marker file) under `os.tmpdir()` or named by `E2E_WORK_DIR`,
never the repo, the home dir or the temp root. CI sets `E2E_WORK_DIR` to the
runner temp dir plus `E2E_KEEP_ARTIFACTS=1`, so the upload step finds the report.

## Local vs CI

|          | Local                                  | CI (`vscodeE2E.yml`)                         |
| -------- | -------------------------------------- | -------------------------------------------- |
| Display  | A real VS Code window opens and closes | `xvfb-run -a`: a virtual display, no window  |
| Command  | `npm run test:e2e:vscode`              | `xvfb-run -a npm run test:e2e:vscode`        |
| Retries  | 0                                      | 1                                            |
| Blocking | n/a                                    | Releases yes; PRs (`commit.yml`) not for now |

The `vscode-e2e` job is skipped on fork PRs (`github.event.pull_request.head.repo.fork != true`). Fork PRs get no secrets, so `IDEE_GH_TOKEN` is empty and the private visualizer checkout (needed to build the VSIX) fails. They get no VS Code E2E check. It still runs for in-repo branches and in `releasePackage.yml`.

The lane never starts from `npm test`, `npm run test:e2e:web`, a git hook or the
default Playwright config. It has its own config and its own script, and the
script names the `vscode` project.

Each run uses a fresh temp profile and extensions folder. VS Code is closed
when the run ends, also when a test fails. Do not touch the window during a
local run: the tests use the keyboard.

## What a run does

1. Global setup (once): download VS Code, install the core extension and your
   VSIX with the VS Code CLI, copy the fixture SFDX project
   (`shared/test-data/sfdx-project`, the same one the web lane reads) as is into a temp
   workspace.
2. One worker (`workers: 1`) launches VS Code once and shares the window.
3. File-plugin tests open a fixture with Quick Open, click **Visualize**, and
   assert inside the webview. Payload tests push through `payload-caller`
   instead. The plugin page is two iframes deep. Use `pluginFrame()`.
4. After each test: webview and page errors fail the test, editors are closed,
   a failed test keeps a `trace.zip` and a screenshot.

## Specs

| Spec            | Checks                                                                                                                                                                                                                                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `render.e2e.ts` | Each file plugin, opened from its fixture, draws every component the web lane asserts for that fixture (shared `shared/assertions/`), shows no error block, and loads its bundle from its own `dist/plugins/<id>/ui`. Also: the `Visualization: Visualize` command-palette path, and schema from a `.field-meta.xml` |
| `render.e2e.ts` | flowintent (payload-only, no file) renders `payloads/flowintent.valid.json`, pushed by another extension through `sf.metadata.viz.showVisualizerData`                                                                                                                                                                |
| `render.e2e.ts` | Every folder under `src/plugins` is in `RENDER_CASES` (`support/cases.ts`) or `PAYLOAD_CASES` (`support/payload.ts`): a new plugin without a VS Code test fails here                                                                                                                                                 |
| `update.e2e.ts` | New data reaches an open view. flow: the fixture changes on disk, the view shows the change (the host reloads the webview). flowintent: the caller runs `updateVisualizerData`, the plugin re-renders in place (same React tree)                                                                                     |

The table is `platforms/e2e/shared/cases/` (one entry per file plugin, shared with
the web lane; payload-only plugins are in `PAYLOAD_CASES`). The component assertions are `platforms/e2e/shared/assertions/`:
the web specs call them on the adapter's iframe, this lane calls them on
`pluginFrame(window)`. They take a Frame or Locator root and never load a payload
or open a file; that host setup stays in each lane.

The error-block check is the contract check: the real extension builds the
payload itself, so a plugin change the host does not meet (for example a new
required `context.kind`) shows as "Invalid Data" or "No data provided" and fails
here. The host bridge and CSP are the visualizer repo's to test, not this lane's.

**Payload-only plugins.** flowintent has no file. Its host (Flow Jam) pushes
the payload by id with the hidden `showVisualizerData` command, which takes the
caller's extension id and only accepts an installed one. So the lane loads a
test-only caller, `platforms/e2e/electron/payload-caller/`, with
`--extensionDevelopmentPath`. A spec writes `{ pluginId, data }` to
`<workspace>/.e2e/request.json`, runs `E2E: Show Payload` or `E2E: Update Payload`
from the palette, and reads the reply from `<workspace>/.e2e/result.json`
(`pushPayload` in `support/payload.ts`). The user settings allowlist it:
`advanced.payloadPlugins: ['flowintent']`. The real parser runs on the payload,
so the fixture must pass the IntentFlow contract. The caller is an ESM
extension, so it needs a VS Code that loads ESM extensions. The lane runs
`stable`, and an old `E2E_VSCODE_VERSION` may not load it. Then every flowintent
test fails at the poll.

**VS Code's own errors.** The error gate ignores VS Code's console errors
(`vscode-file://`) and page errors thrown by its webview shell
(`vscode-webview://<id>/index.html`, which hosts the extension's page). Errors
from the extension's page still fail the test.

## Versions

VS Code (`stable`) and `salesforce.salesforcedx-vscode-core` (marketplace
latest) are deliberately not pinned, so a new release can turn a run red. Each
run logs the versions (`[vscode-e2e] VS Code ...`) and, in CI, writes them to
the job's step summary.

This lane is non-blocking in `commit.yml` for now (a bake period; make it
blocking after 1-2 weeks of stable runs with `blocking: true`) and blocking in
`releasePackage.yml` (release gate). Because VS Code stable and the core
extension are unpinned, an upstream break can block a release. On PRs it only
shows as a red non-blocking job. There is no in-band override: `visualizer-ref`
does not help, and no workflow input pins either version. To unblock, re-run
later or edit the workflow.

## Add a plugin

Add `shared/cases/<id>.ts` and `shared/assertions/<id>.ts`, add them to
`RENDER_CASES` and `EXPECT_RENDERED` in `electron/support/cases.ts`, and add the
id to the `RenderCase` `id` union in `shared/cases/types.ts`. The render
spec picks it up.

A payload-only plugin (no file pattern) goes in `PAYLOAD_CASES`
(`electron/support/payload.ts`) instead: `{ id, fixture, expectRendered }`. Add a
payload fixture in `shared/payloads/` that passes the plugin's real
parser contract, and a shared assertion in `shared/assertions/`. The render
spec loops over the table.

The fixture must exist in `shared/test-data/sfdx-project/force-app/main/default/`, in the
plugin's folder (`shared/test-data/fixtures.ts` maps the id to `flows/`, `flexipages/`,
`permissionsets/`, `aiAuthoringBundles/<Name>/` or, for schema, `objects/`). The
workspace path is the same, from the workspace root (`fixturePath()` in
`electron/support/cases.ts`).

## Debug

```bash
E2E_VSIX=... npx playwright test --config platforms/e2e/electron/playwright.config.ts --debug
E2E_VSIX=... npx playwright test --config platforms/e2e/electron/playwright.config.ts -g "flow"
E2E_KEEP_ARTIFACTS=1 E2E_VSIX=... npm run test:e2e:vscode   # keep the outputs
npx playwright show-trace <work dir>/test-results/<test>/trace.zip
npx playwright show-report <work dir>/playwright-report
```

See [DEBUGGING_E2E_TESTS.md](DEBUGGING_E2E_TESTS.md).

## Troubleshooting

- **`E2E_VSIX` error**: set it to an existing `.vsix` file.
- **Visualize button never shows**: the extension did not activate. Check the
  VSIX has your plugin under `extension/dist/plugins/<id>/ui`. Run with
  `E2E_KEEP_ARTIFACTS=1` and look in the work dir.
- **Test fails on "webview or page errors"**: the plugin logged a console error
  or threw. The message is in the failure. Fix the plugin; do not filter it.
- **Linux: no display**: run under `xvfb-run -a`. Electron needs GTK, NSS and
  ALSA libraries (see the install step in `vscodeE2E.yml`).
- **Old VS Code kept**: you ran with `E2E_KEEP_ARTIFACTS=1`. Delete the work dir.

## Related

- [CLAUDE.md](CLAUDE.md): project overview and test commands
- [platforms/e2e/README.md](platforms/e2e/README.md): both lanes, labels, CI
