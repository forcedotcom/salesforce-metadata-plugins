# Playwright (web-adapter) e2e

Loads each plugin's **built** UI in Chromium through the **real web adapter** of
the visualizer repo (`forcedotcom/salesforce-metadata-visualizer`, package
`packages/visualizer-web-adapter`). Its engine parses the fixtures and builds
the iframe bundle. A thin parent page plays the host. No VS Code.

The adapter is not an npm dependency of this repo. The suite runs THIS checkout's
plugins on a visualizer checkout (`main` HEAD in CI) named by `E2E_HOST_DIR`.

A small mock seam is kept for what the real adapter cannot produce: no bridge,
a silent host, a wrong `renderId`, and the payload-only plugin flowintent (the
adapter does not serve it).

Shared e2e info (lanes, test data, CI, labels): [../README.md](../README.md).

## Run

```bash
npm run build                    # dist/plugins/<id>/ui must exist
export E2E_HOST_DIR=<visualizer checkout, prepared as below>
npm run test:e2e:web             # all specs, Chromium, serves dist/ on a free port
npm run test:e2e:web -- --grep @vibe-edit        # one tag
npm run test:e2e:web -- --grep @mock             # the mock seam's own tests
npm run test:e2e:web -- specs/flow.e2e.ts        # one plugin
npm run test:e2e:web:coverage    # required-tag table; exit 1 on a gap (no build needed)
```

### Prepare the host (`E2E_HOST_DIR`)

The host is a visualizer checkout that runs this checkout's plugins. Use a
throwaway clone: the steps edit the clone's `node_modules`, never this repo's.
CI does the same in `.github/workflows/webE2E.yml`.

```bash
# 1. a visualizer checkout (private repo: needs access). main HEAD is what CI uses.
git clone git@github.com:forcedotcom/salesforce-metadata-visualizer.git /tmp/viz
(cd /tmp/viz && npm ci)

# 2. build this repo, pack it, unpack it over the visualizer's plugins package
npm run build
npm pack --ignore-scripts --silent --pack-destination /tmp
target=/tmp/viz/node_modules/@salesforce/metadata-plugins
rm -rf "$target" && mkdir -p "$target"
tar -xzf /tmp/salesforce-metadata-plugins-*.tgz -C "$target" --strip-components=1

# 3. build the visualizer's web host AFTER step 2 (it copies the plugin UIs it finds)
(cd /tmp/viz && npm run build:core-sdk && npm run build:framework && npm run build:web)

E2E_HOST_DIR=/tmp/viz npm run test:e2e:web
```

Repeat steps 2 and 3 after every plugin change. `setup/host-dir.ts` (Playwright
`globalSetup`) fails fast, with this recipe, if `E2E_HOST_DIR` is unset, the web
adapter is not built, the host's plugins or UIs are not this checkout's build, or
the host would load two copies of core-sdk. To test against another visualizer
revision (a branch, a tag), check that out in step 1; CI takes it as the
`visualizer-ref` input.

### Host contract changes: expand, then contract

This suite tests this repo's plugins against the visualizer's `main`. The
visualizer's own CI tests its `main` against the RELEASED plugins. Each side only
sees the other's last release or last merge, so a contract change (payload
shape, message types, plugin id or file patterns, `payloadOnly`, SelectionGraph
ids) must keep the old path until the other repo has moved, and drop it only
after that:

1. The host accepts old and new. It merges; its CI stays green on released plugins.
2. Plugins moves. This suite is green against the new `main`. Plugins releases.
3. The host bumps plugins, then removes the old path.

If both sides must change at once, run the web e2e with `visualizer-ref` set to the
visualizer PR branch (or point `E2E_HOST_DIR` at that branch) to prove the pair
before either merges. The CI pin logs a warning. A broken visualizer `main`
turns this suite red even when the plugins are fine: pin `visualizer-ref` to a
good SHA, and fix forward in the visualizer.

Nothing is written inside the repo. `test-results/` and `playwright-report/`
go to `<os.tmpdir()>/metadata-plugins-e2e-web-<hash>` (hash of the repo path; override with `E2E_WORK_DIR`).
The last reporter (`setup/cleanup-reporter.ts`) deletes that dir when the run
ends, pass or fail, locally and in CI alike. To inspect a failed run, keep it:

```bash
E2E_KEEP_ARTIFACTS=1 npm run test:e2e:web   # prints the dir
npx playwright show-report <work dir>/playwright-report
npx playwright show-trace <work dir>/test-results/<test>/trace.zip
```

Delete the dir by hand afterwards. The delete is guarded: it only removes a dir
this lane created (marker file) under `os.tmpdir()` or named by `E2E_WORK_DIR`,
never the repo, the home dir or the temp root. `webE2E.yml` sets `E2E_WORK_DIR`
to the runner temp dir plus `E2E_KEEP_ARTIFACTS=1`, so the upload step finds the
report. `--list` (the coverage gate) and `--reporter=...` overrides skip the
reporter, so they create and delete nothing.

`serve.mjs` starts on its own (Playwright `webServer`) on a free port, and
stops when the run ends. To pick a port: `E2E_SERVE_PORT=9000 npm run test:e2e:web`.
A running server is never reused, so a stale one from another worktree can't
serve the wrong `dist/`. It binds to 127.0.0.1, serves GET/HEAD only, and
refuses paths (and symlinks) that leave `dist/`. A missing `dist/`, a bad
`E2E_SERVE_PORT` or a busy port exits with one clear line.

## How it works

1. `setup/host-dir.ts` runs first (Playwright `globalSetup`). It only checks
   that `E2E_HOST_DIR` is a visualizer checkout built with THIS checkout's
   plugins (see above). It changes nothing. The adapter's framework then loads
   this checkout's parsers from the host's `node_modules`, and the adapter serves
   the UI builds it copied from them.
2. `serve.mjs` serves `dist/` over HTTP. Chromium blocks ES modules on `file://`.
3. `helpers/host.ts` makes the adapter engine (`createWebVisualizationEngine`,
   Node file system over the fixtures; the adapter is imported from `E2E_HOST_DIR`,
   typed by a small local `HostEngine` interface). `engine.getParsedMetadata` parses a
   fixture. `engine.visualizeMetadata` returns the self-contained bundle (assets
   inlined, `BROWSER_IFRAME_BOOTSTRAP`, platform CSS plus the web scrollbar
   override). Nothing of that is copied into the tests.
4. `page.route` serves `helpers/parent.html`, the bundle and a config at
   `/__mv__/...`. The parent frames the bundle and answers `REQUEST_PLUGIN_DATA`
   with `PLUGIN_DATA_RESPONSE` carrying the real parse result.
5. The spec asserts on the DOM and on the **outbox**: every message the bundle
   sent (`PLUGIN_ERROR`, `SUBMIT_EDIT`, ...).
6. The spec can push `PLUGIN_DATA_UPDATE` messages to test live updates.

## Hosts

| Host    | Files                                    | Used for                                                                                                                                     |
| ------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| adapter | `helpers/host.ts`, `helpers/parent.html` | Every shared suite, for the five plugins the adapter serves. Plugin in an iframe. Hidden sibling frame. Real bundle and CSS.                 |
| mock    | `mock-seam/host.ts`, `suite.ts`          | `mockSeamSuite` (no bridge, silent host, `renderId`, self message), flowintent and devopscenter. Plugin is the top page, bridge on the page. |

`openPlugin(page, id, response, options)` in `specs/support.ts` picks the host
and returns `{ frame, errors }`. flowintent is `ADAPTER_UNSERVED`: the adapter
cannot enable payload-only plugins. A guard fails the run when the adapter starts
serving it, so the exception is removed on purpose.

Adapter options (`AdapterHostOptions`):

| Option            | Use                                                                                                                              |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `preReplyUpdates` | Updates posted before the reply, into the bootstrap's buffer.                                                                    |
| `rejectTypes`     | Message types the parent's channel throws on (a broken host channel). Not with `sibling`/`self` senders: `postToAdapter` throws. |

`postToAdapter(page, messages, from)` posts from the `parent`, the `sibling`
frame, or the plugin itself (`self`).

The host runs the plugin in a same-origin iframe with
`sandbox="allow-scripts allow-same-origin"`, like the real web host. core-sdk's
trust check validates `event.source` only, not origin. A fully opaque embed
(sandbox without `allow-same-origin`, or `srcdoc`) is not covered here. The
visualizer repo tests it.

**CI vs local (VS Code).** This lane never opens VS Code. The separate VS Code
lane does; see [../README.md](../README.md).

## Layout

```
playwright/
  playwright.config.ts   # Chromium, webServer = serve.mjs, testMatch **/*.e2e.ts
  serve.mjs              # static server for dist/
  coverage.mjs           # required-tag check per plugin
  coverage-lib.mjs       # source analysis for the gate (tested in __tests__/)
  __tests__/             # node:test tests for coverage-lib
  helpers/
    host.ts              # engine, bundle cache, openAdapterPlugin, FramedSender
    parent.html          # the host page that frames the adapter bundle
    node-file-system.ts  # read-only Node IFileSystem over the fixture project
  setup/
    host-dir.ts              # globalSetup: E2E_HOST_DIR checks, adapterEntry()
    build-payload.ts         # parses shared/test-data/sfdx-project files with the adapter engine
    workdir.ts, cleanup-reporter.ts   # os.tmpdir work dir for reports, deleted on exit
  mock-seam/
    host.ts              # mock seam setup (plugin as the top page)
    suite.ts             # the 3 mock-only tests
  helpers/host-contract.ts   # wire types, constants, outbox reader (web lane only)
  specs/
    <pluginId>.e2e.ts    # one per plugin: @render, and calls the shared suites (incl. guardSuite)
    suites.ts            # shared suites: bootstrap, live update, vibe-edit (+ calls the mock suite)
    support.ts           # helpers: error-block asserts, outbox, selection (Page or Frame)

# outside playwright/, read by both lanes (../shared/):
cases/                   # per-plugin render table (selector, fixture name)
assertions/              # per-plugin component assertions (expect<Plugin>Rendered)
payloads/                # committed static JSON payloads
test-data/                # fixtures.ts (project root, id -> fixture path) + sfdx-project/ (the fixture SFDX project)
```

Nothing in `playwright/` is imported by `../electron/` or `../shared/`.

## Fixtures

Fixtures are baselines. Changing one changes what "correct" means, so call the
change out in the PR description. They do not get the `e2e:tests-changed` label
(see [../README.md](../README.md#ci)).

### `../shared/test-data/sfdx-project/` — real parser input

The valid render payload for each file-based plugin is **not** stored as JSON.
`setup/build-payload.ts` has the adapter engine parse these files at test
time (the production parse path, with this checkout's parsers). So the tests
cover parser → UI together.
The trade-off: a parser change can change a render result without any fixture
change.

Each plugin has one **primary** fixture (the shared suites and the first
`@render` test use it) plus variant files, each with its own `@render` test.
`buildPayload(id, file)` takes a file relative to the plugin's folder in the
project's `force-app/main/default/` (`../shared/test-data/fixtures.ts` maps it: `flows/`,
`flexipages/`, `permissionsets/`, `aiAuthoringBundles/<Name>/`; for schema the
file starts with `objects/`).

| Plugin        | Primary                                         | Variants                                                                                                                                                                                                                                                  |
| ------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| agent         | `Support_Bot.agent`                             | `Employee_Sales_Assistant` (employee agent), `Service_Order_Support` (service agent, linked vars, utils, connected subagent), `Legacy_Topic_Agent` (`topic` keyword), `Field_Service_Dispatch` (no label, before/after reasoning)                         |
| flexipage     | `Account_Record_Page.flexipage-meta.xml`        | `Sales_Home_Page` (HomePage), `Service_Operations_Dashboard` (AppPage, tabs, accordion), `Opportunity_Dynamic_Record_Page` (dynamic forms), `Sales_Console_Utility_Bar` (UtilityBar), `Partner_Portal_Landing` (CommAppPage)                              |
| flow          | `Route_Support_Case.flow-meta.xml`              | `Screen_Case_Intake` (screen), `Account_Before_Save_Defaults`, `Opportunity_After_Save_Followup` (scheduled path), `Scheduled_Stale_Lead_Cleanup` (loop), `Order_Shipped_Event_Handler` (platform event), `Autolaunched_Invoice_Followup` (wait, subflow) |
| permissionset | `Sales_Manager.permissionset-meta.xml`          | `Platform_Admin_Access` (every category), `Service_Console_Agent` (license), `Session_Elevated_Data_Export` (session activation), `API_Integration_User` (one category), `Field_Service_Dispatcher` (object-setting edge cases)                           |
| schema        | `objects/SchemaTestA__c/…` (+ `SchemaTestB__c`) | Event cluster: `Conference__c`, `Session__c`, `Speaker__c` (self-lookup), `Attendee__c`, `Registration__c` (junction), `Account` (standard). Master-Detail chain: `Project__c` → `Task__c` → `Subtask__c`. `Standalone_Note__c` (isolated)                |

The schema clusters do not link to each other or to `SchemaTestA__c`, so each
trigger reaches only its own cluster.

The project is shared with the VS Code lane (one copy of every file). `Test__c`
is an extra object (it points at objects that are not in the project, and
nothing points at it), so no schema trigger reaches it.

flexipage goes through `FlexipageVisualizer.initialize()` first, so the UEM
transformer is registered the way the framework does it.

### `../shared/payloads/` — static JSON

| File                         | Content                       | Used for                                                    |
| ---------------------------- | ----------------------------- | ----------------------------------------------------------- |
| `flowintent.valid.json`      | 4-node intent flow            | flowintent render, both lanes. Must pass the real contract. |
| `flowintent.loop-fault.json` | 10 nodes, every node type     | Render: loop-back, fault, group                             |
| `flowintent.large.json`      | 15 nodes, 18 edges            | Render: multi-way decisions, merges                         |
| `flowintent.long-text.json`  | Long and markup-like text     | Render: no truncation, text not parsed as HTML              |
| `flowintent.empty.json`      | `{ "viewState": "empty" }`    | Render: the valid empty state                               |
| `flowintent.invalid.json`    | `{ "nodes": [] }`             | Guard: "Flow Intent has no nodes"                           |
| `devopscenter.valid.json`    | 8 work items, 3 stages        | devopscenter render, both lanes                             |
| `devopscenter.pipeline.json` | `view: "pipeline"`, 3 stages  | Render: the pipeline page                                   |
| `devopscenter.invalid.json`  | no `workItems`                | Guard: "DevOps Center data has no work items"               |
| `agent.invalid.json`         | `{ "graph": {} }`             | Guard: "Agent script data is missing pre-built graph"       |
| `flow.invalid.json`          | `{ "nodes": [] }`             | Guard: "Flow has no elements"                               |
| `permissionset.invalid.json` | `{ "objectPermissions": [] }` | Guard: missing required "apiName"                           |
| `schema.invalid.json`        | `{ "objects": [] }`           | Guard: missing objects or relationships                     |

flexipage has no `validateData`, so it has no invalid payload.

Other bad inputs (crash payloads, wrong source kinds, empty updates) are built
in the specs from the valid payload. They are not committed files.

## Tags and coverage

Every test carries a tag in its options: `test(title, { tag: '@render' }, fn)`.
The mock seam's tests also carry `@mock`.

| Tag          | Required when                              | Comes from        |
| ------------ | ------------------------------------------ | ----------------- |
| `@render`    | always                                     | the plugin spec   |
| `@bootstrap` | always                                     | `bootstrapSuite`  |
| `@update`    | always                                     | `liveUpdateSuite` |
| `@guard`     | `ui/main.tsx` passes `validateData`        | `guardSuite`      |
| `@vibe-edit` | non-UI source defines `getSelectableNodes` | `vibeEditSuite`   |

`coverage.mjs` reads these rules from the plugin source, lists the tests with
`playwright test --list`, and fails on any gap. Current: **28/28**. It reads
definitions from the TypeScript AST, so formatting, comments and calls don't
matter. A plugin without `ui/index.html` fails (the build allows it, but none exists today); so does a leftover spec for a gone plugin. It
catches a missing spec or tag; it doesn't judge test quality. Also:

- No skipped tests: ESLint bans `skip`, `fixme`, `fail`, `only` and early `return;` in specs. A known product bug gets a `TODO` and the test is left out.
- Every test must assert; `coverage-lib.mjs` checks this.
- Suite tags only count from `specs/suites.ts`, under the plugin's own describe.
- A spec with no matching plugin or no tests, or bootstrap options it can't read, fails.
- A `--list` error, no tests, or an unknown report shape fails with that reason.

## Test cases

**328 tests.** Per plugin: agent 57, flexipage 57, flow 58, flowintent 36,
permissionset 60, schema 60.

### `@render` — the real payload draws the expected UI

Each also checks the bundle found its host bridge. The table lists the
primary fixture. Each variant fixture has its own test with exact assertions
(labels, counts, types, edge styles); see the spec files.

| Plugin        | Checks                                                                 |
| ------------- | ---------------------------------------------------------------------- |
| agent         | 3 graph nodes, incl. "Support Bot" and "Main Router"                   |
| flexipage     | 9 tree items, incl. the header and main regions                        |
| flow          | 7 canvas elements, incl. "Route Support Case" and "Route by Priority"  |
| devopscenter  | 7 work item cards on the board, Merge Conflict off it (payload source) |
| flowintent    | 4 node cards, incl. "Start here" and "Done" (payload source)           |
| permissionset | 6 grants, incl. "AccountService"                                       |
| schema        | 2 object cards: SchemaTestA**c, SchemaTestB**c                         |

### `@guard` — invalid data is rejected

The invalid payload shows the "Error: Invalid Data" block with the plugin's
message, and sends a `PLUGIN_ERROR` (category Rendering). One shared
`guardSuite`. Plugins: agent, devopscenter, flow, flowintent, permissionset, schema.

### `@bootstrap` — first load (all 7 plugins)

1. Clean boot: one data request, nothing reported.
2. Silent host: times out; a late reply is ignored; a pushed update recovers.
3. Null response: "Failed to load data".
4. Response with no data: "No data provided".
5. Response with no context: "No data provided", no file line.
6. Failed first load: a later valid update recovers.
7. Wrong source kind (`payload` / `file` / bogus): rejected, later updates ignored.
8. Legacy context with no `kind`: read as a file. For flowintent and devopscenter it is a mismatch.
9. Uncaught errors and promise rejections are reported as Runtime errors.
10. Platform stylesheet: linked and applied.
11. Render crash: caught by the ErrorBoundary, shown, and reported.
12. Render crash, then another file opens: recovers. (File plugins only.)

### `@update` — live updates (all 7 plugins)

1. Same source: re-renders in place, no remount.
2. Another file: remounts. (File plugins only.)
3. A burst of updates: settles on the last one.
4. Updates sent before the first reply: replayed, latest wins.
5. Empty update: "No updated data provided", then recovers.
6. Invalid update: "Invalid Updated Data", then recovers. (Plugins with `validateData`.)
7. Crashing update: caught, shown, and reported.
8. Wrong-source update: rejected, later updates ignored.
9. Late responses and unrelated messages: ignored.

### `@vibe-edit` — select and edit (agent, flexipage, flow, permissionset, schema)

1. Select toggle: present, labelled, toggles on and off.
2. Host sends no selectable nodes: no toggle.
3. Host sends an empty selectable list: no toggle.
4. Host gate: the toggle follows live updates.
5. Host gate off mid-selection: the selection UI goes away.
6. Every stamped `data-mv-id` is a selectable node.
7. Click: selects one element and opens the edit panel.
8. Hover: marks the element under the pointer.
9. Multi-select by clicks; Cmd/Ctrl+Enter sends all of them.
10. Marquee: a drag replaces the selection; a Shift-drag adds to it.
11. Deselect: re-click, chip ✕, "Clear selection", or a click on empty space.
12. Leaving select mode clears the selection.
13. Blank prompt: Send stays disabled, nothing is sent.
14. Send: `SUBMIT_EDIT` with the trimmed prompt, then the panel resets.
15. Enter adds a new line; Cmd/Ctrl+Enter sends it all.
16. Same-file update: select mode and selection kept. **Not run for flow** (see below).
17. Another file: select mode resets.

### `@mock` — the mock seam (all under `@bootstrap`)

1. No host bridge at top level: fails fast, logs it; the report has nowhere to go.
2. In an iframe with no bridge (the adapter bundle minus its bridge script):
   the report falls back to `window.parent`, and the parent can still push data. (Adapter plugins.)
3. Top level: messages from its own window are taken.
4. Render correlation: only the current `renderId` is taken.
5. Render correlation: outbound messages carry the render id.
6. No render correlation: outbound messages are not stamped.
7. Silent host: times out, then a pushed update recovers.
8. Wrong `renderId`: a reply for another render is ignored.

Ported onto the real adapter and the shared `@bootstrap` / `@vibe-edit` suites:
iframe boot, parent-only trust (sibling and self ignored), the web stylesheet and
scrollbar override, `SUBMIT_EDIT` reaching the parent, and the host-rejects-the-edit
case (`sendToHost` tries the primary channel, then `window.parent`: two throws).
The reject mode swaps the parent's `postMessage` and re-dispatches allowed
messages as a synthetic `message` event with the bundle frame as `source`; it is
close to, but not exactly, a real cross-window post.

### Not covered

- **flow, selection across a same-file update.** Flow redraws its canvas on
  every update and loses the selection marks. That is a known product bug, so
  the test is left out for flow (`redrawsOnUpdate: true` in `flow.e2e.ts`).
  Remove that line once it is fixed.
- **schema, saved zoom/pan after a reload.** The viewport is lost because
  React Flow reads `defaultViewport` only at mount. The test is commented out
  in `schema.e2e.ts` with a `TODO(bug)`. Re-enable it once fixed.
- Other known product bugs have no tests. Examples: the ErrorBoundary never
  resets after a crash on the same file.
- Plugin-specific interactions (e.g. flow's zoom, schema's filter panel) are
  not covered yet.

## Adding a plugin

1. Add `specs/<pluginId>.e2e.ts`. Copy a similar plugin: a file plugin like
   `flow.e2e.ts`, or the payload-only `flowintent.e2e.ts`.
2. Fill in its `PluginCase` (root class, success selector, valid payload,
   `relabel`, `invalid`, `crash`). Add a `@render` test, call `guardSuite` if it
   has `validateData`, and call `bootstrapSuite`, `liveUpdateSuite`, and
   `vibeEditSuite` if it has selectable nodes. The mock suite comes with them.
3. Add a metadata fixture (and a `PRIMARY` entry in `setup/build-payload.ts`), or a
   static payload for a payload-only plugin. Add an invalid payload if it has
   `validateData`.
4. Run `npm run test:e2e:web:coverage` and `npm run test:e2e:web`.

Full contract and selector details: `.claude/skills/web-e2e/SKILL.md`.
