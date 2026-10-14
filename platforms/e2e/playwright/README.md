# Playwright (web-adapter) e2e

Loads each plugin's **built** UI (`dist/plugins/<id>/ui/index.html`) in
Chromium and drives it through the real browser postMessage contract. A mock
host plays the extension host. No VS Code, no engine.

Two host seams are mocked: **vscode** (plugin as the top page) and **web**
(plugin in an iframe, parent is the host). The shared tests run once, on the
vscode seam. Each seam adds a few tests for what only it does.

Shared e2e info (lanes, test data, CI, labels): [../README.md](../README.md).

## Run

```bash
npm run build                    # dist/plugins/<id>/ui must exist
npm run test:e2e:web             # all specs, Chromium, serves dist/ on a free port
npm run test:e2e:web -- --grep @vibe-edit        # one tag
npm run test:e2e:web -- --grep @web              # one seam's own tests
npm run test:e2e:web -- specs/flow.e2e.ts        # one plugin
npm run test:e2e:web:coverage    # required-tag table; exit 1 on a gap (no build needed)
```

`serve.mjs` starts on its own (Playwright `webServer`) on a free port, and
stops when the run ends. To pick a port: `E2E_SERVE_PORT=9000 npm run test:e2e:web`.
A running server is never reused, so a stale one from another worktree can't
serve the wrong `dist/`. It binds to 127.0.0.1, serves GET/HEAD only, and
refuses paths (and symlinks) that leave `dist/`. A missing `dist/`, a bad
`E2E_SERVE_PORT` or a busy port exits with one clear line.

## How it works

1. `serve.mjs` serves `dist/` over HTTP. Chromium blocks ES modules on `file://`.
2. The spec installs a mock host before the page loads. It adds
   `window.__ExtensionHostPostMessage`, the bridge the bundle uses to talk to
   the host.
3. The bundle boots and sends `REQUEST_PLUGIN_DATA`. The mock host answers with
   `PLUGIN_DATA_RESPONSE` carrying the test's payload.
4. The spec asserts on the DOM, and on the **outbox**: every message the bundle
   sent (`PLUGIN_ERROR`, `SUBMIT_EDIT`, ...).
5. The spec can push `PLUGIN_DATA_UPDATE` messages to test live updates.

## Host seams

Each seam's environment lives with its platform, outside this folder:
`platforms/e2e/vscode/mock-host/` and `platforms/e2e/web/mock-host/`. Shared
bits (wire types, message constants, platform CSS, outbox reader) are in
`platforms/e2e/shared/host-contract.ts`.

| Seam   | Files                      | Mirrors (visualizer repo)              | Setup                                                                                                                 |
| ------ | -------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| vscode | `vscode/mock-host/host.ts` | `vscodeHostApiBootstrap.ts`            | Plugin is the top page. Bridge on the page. Replies posted into the same window. Optional `renderId`.                 |
| web    | `web/mock-host/host.ts`    | web adapter `BROWSER_IFRAME_BOOTSTRAP` | Plugin in an iframe filling the viewport. Bridge relays to `window.parent`; the parent answers. Hidden sibling frame. |

**Why the shared tests run once.** Both hosts load the same bundle. Plugin
and bootstrap code never check which host they are in. Only core-sdk
branches: `sendToHost`'s parent fallback, the trust check, and `renderId`.
The seam suites cover those. Running all tests twice would double the run for
no new coverage. These are hand-written mocks, so drift in the real hosts is
the visualizer repo's job to catch.

vscode seam options (`MockHostOptions`):

| Option                               | Use                                                           |
| ------------------------------------ | ------------------------------------------------------------- |
| `mode: 'reply'`                      | Default. Answers the data request.                            |
| `mode: 'silent'`                     | Never answers. Drives the bootstrap's 5 s timeout.            |
| `mode: 'absent'`                     | No bridge at all.                                             |
| `expectedRenderId` / `replyRenderId` | Render correlation, as VS Code does it.                       |
| `preReplyUpdates`                    | Updates posted before the reply, into the bootstrap's buffer. |
| `rejectTypes`                        | Message types the bridge throws on (a broken host channel).   |

web seam: `openFramedPlugin(page, id, response, { bridge })` returns the
plugin frame. `pushFramedUpdate(page, response, from)` posts from the
`parent`, the `sibling` frame, or the plugin itself (`self`).

Platform CSS: both seams serve core-sdk's design-system sheet at
`@dist/design-system/platform.css`, as the real hosts do. It defines the
`--mv-*` tokens. The web seam appends the web adapter's scrollbar override,
like the real one.

## Layout

```
playwright/
  playwright.config.ts   # Chromium, webServer = serve.mjs, testMatch **/*.e2e.ts
  serve.mjs              # static server for dist/
  coverage.mjs           # required-tag check per plugin
  coverage-lib.mjs       # source analysis for the gate (tested in __tests__/)
  __tests__/             # node:test tests for coverage-lib
  setup/
    build-payload.ts         # runs the real parsers over fixtures/metadata
    node-platform-context.ts # Node fs-backed platform context for the parsers
  fixtures/
    metadata/            # committed Salesforce metadata files (parser input)
    payloads/            # committed static JSON payloads
  specs/
    <pluginId>.e2e.ts    # one per plugin: @render, and calls the shared suites (incl. guardSuite)
    suites.ts            # shared suites: bootstrap, live update, vibe-edit (+ calls the seam suites)
    support.ts           # helpers: error-block asserts, outbox, selection (Page or Frame)

# outside playwright/, one folder per host:
platforms/e2e/shared/host-contract.ts  # wire types, constants, platform CSS, outbox reader
platforms/e2e/vscode/mock-host/
  host.ts                # vscode seam setup (primary: shared suites use it)
  suite.ts               # vscode-only tests
platforms/e2e/web/mock-host/
  host.ts                # web seam setup (iframe harness)
  suite.ts               # web-only tests
```

## Fixtures

Fixtures are baselines. Changing one changes what "correct" means, so PRs that
touch `fixtures/` get the `e2e:tests-changed` label (see
[../README.md](../README.md#ci)). Call the change out in the PR description.

### `fixtures/metadata/` — real parser input

The valid render payload for each file-based plugin is **not** stored as JSON.
`setup/build-payload.ts` runs the plugin's real parser over these files at test
time, through a Node platform context. So the tests cover parser → UI together.
The trade-off: a parser change can change a render result without any fixture
change.

Each plugin has one **primary** fixture (the shared suites and the first
`@render` test use it) plus variant files, each with its own `@render` test.
`buildPayload(id, file)` takes a file relative to `fixtures/metadata/<id>/`.

| Plugin        | Primary                                         | Variants                                                                                                                                                                                                                                                  |
| ------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| agent         | `Support_Bot.agent`                             | `Employee_Sales_Assistant` (employee agent), `Service_Order_Support` (service agent, linked vars, utils, connected subagent), `Legacy_Topic_Agent` (`topic` keyword), `Field_Service_Dispatch` (no label, before/after reasoning)                         |
| flexipage     | `Account_Record_Page.flexipage-meta.xml`        | `Sales_Home_Page` (HomePage), `Service_Operations_Dashboard` (AppPage, tabs, accordion), `Opportunity_Dynamic_Record_Page` (dynamic forms), `Sales_Console_Utility_Bar` (UtilityBar), `Partner_Portal_Landing` (CommAppPage)                              |
| flow          | `Route_Support_Case.flow-meta.xml`              | `Screen_Case_Intake` (screen), `Account_Before_Save_Defaults`, `Opportunity_After_Save_Followup` (scheduled path), `Scheduled_Stale_Lead_Cleanup` (loop), `Order_Shipped_Event_Handler` (platform event), `Autolaunched_Invoice_Followup` (wait, subflow) |
| permissionset | `Sales_Manager.permissionset-meta.xml`          | `Platform_Admin_Access` (every category), `Service_Console_Agent` (license), `Session_Elevated_Data_Export` (session activation), `API_Integration_User` (one category), `Field_Service_Dispatcher` (object-setting edge cases)                           |
| schema        | `objects/SchemaTestA__c/…` (+ `SchemaTestB__c`) | Event cluster: `Conference__c`, `Session__c`, `Speaker__c` (self-lookup), `Attendee__c`, `Registration__c` (junction), `Account` (standard). Master-Detail chain: `Project__c` → `Task__c` → `Subtask__c`. `Standalone_Note__c` (isolated)                |

The schema clusters do not link to each other or to `SchemaTestA__c`, so each
trigger reaches only its own cluster.

The flexipage and schema files are copies of `../test-data/sfdc-proj/`. Keep
them in sync.

flexipage goes through `FlexipageVisualizer.initialize()` first, so the UEM
transformer is registered the way the framework does it.

### `fixtures/payloads/` — static JSON

| File                         | Content                       | Used for                                                    |
| ---------------------------- | ----------------------------- | ----------------------------------------------------------- |
| `flowintent.valid.json`      | 4-node intent flow            | flowintent render. It is payload-only (no file, no parser). |
| `flowintent.loop-fault.json` | 10 nodes, every node type     | Render: loop-back, fault, group                             |
| `flowintent.large.json`      | 15 nodes, 18 edges            | Render: multi-way decisions, merges                         |
| `flowintent.long-text.json`  | Long and markup-like text     | Render: no truncation, text not parsed as HTML              |
| `flowintent.empty.json`      | `{ "viewState": "empty" }`    | Render: the valid empty state                               |
| `flowintent.invalid.json`    | `{ "nodes": [] }`             | Guard: "Flow Intent has no nodes"                           |
| `agent.invalid.json`         | `{ "graph": {} }`             | Guard: "Agent script data is missing pre-built graph"       |
| `flow.invalid.json`          | `{ "nodes": [] }`             | Guard: "Flow has no elements"                               |
| `permissionset.invalid.json` | `{ "objectPermissions": [] }` | Guard: missing required "apiName"                           |
| `schema.invalid.json`        | `{ "objects": [] }`           | Guard: missing objects or relationships                     |

flexipage has no `validateData`, so it has no invalid payload.

Other bad inputs (crash payloads, wrong source kinds, empty updates) are built
in the specs from the valid payload. They are not committed files.

## Tags and coverage

Every test carries a tag in its options: `test(title, { tag: '@render' }, fn)`.
Seam-only tests also carry `@vscode` or `@web`.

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

| Plugin        | Checks                                                                |
| ------------- | --------------------------------------------------------------------- |
| agent         | 3 graph nodes, incl. "Support Bot" and "Main Router"                  |
| flexipage     | 9 tree items, incl. the header and main regions                       |
| flow          | 7 canvas elements, incl. "Route Support Case" and "Route by Priority" |
| flowintent    | 4 node cards, incl. "Start here" and "Done" (payload source)          |
| permissionset | 6 grants, incl. "AccountService"                                      |
| schema        | 2 object cards: SchemaTestA**c, SchemaTestB**c                        |

### `@guard` — invalid data is rejected

The invalid payload shows the "Error: Invalid Data" block with the plugin's
message, and sends a `PLUGIN_ERROR` (category Rendering). One shared
`guardSuite`. Plugins: agent, flow, flowintent, permissionset, schema.

### `@bootstrap` — first load (all 6 plugins, vscode seam)

1. Clean boot: one data request, nothing reported.
2. Silent host: times out; a late reply is ignored; a pushed update recovers.
3. Null response: "Failed to load data".
4. Response with no data: "No data provided".
5. Response with no context: "No data provided", no file line.
6. Failed first load: a later valid update recovers.
7. Wrong source kind (`payload` / `file` / bogus): rejected, later updates ignored.
8. Legacy context with no `kind`: read as a file. For flowintent it is a mismatch.
9. Uncaught errors and promise rejections are reported as Runtime errors.
10. Platform stylesheet: linked and applied.
11. Render crash: caught by the ErrorBoundary, shown, and reported.
12. Render crash, then another file opens: recovers. (File plugins only.)

### `@update` — live updates (all 6 plugins)

1. Same source: re-renders in place, no remount.
2. Another file: remounts. (File plugins only.)
3. A burst of updates: settles on the last one.
4. Updates sent before the first reply: replayed, latest wins.
5. Empty update: "No updated data provided", then recovers.
6. Invalid update: "Invalid Updated Data", then recovers. (Plugins with `validateData`.)
7. Crashing update: caught, shown, and reported.
8. Wrong-source update: rejected, later updates ignored.
9. Late responses and unrelated messages: ignored.

### `@vibe-edit` — select and edit (agent, flexipage, flow, permissionset, schema; vscode seam)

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

### `@vscode` — vscode seam only (all 6 plugins)

1. No host bridge: fails fast, logs it; the report has nowhere to go. (`@bootstrap`)
2. Top level: messages from its own window are taken. (`@bootstrap`)
3. Render correlation: only the current `renderId` is taken. (`@bootstrap`)
4. Render correlation: outbound messages carry the render id (stamped like the real bridge). (`@bootstrap`)
5. No render correlation: outbound messages are not stamped. (`@bootstrap`)
6. Render correlation: a reply for another render is ignored. (`@bootstrap`)
7. Host rejects the edit: selection and prompt are kept. (`@vibe-edit`, plugins with vibe-edit)

### `@web` — web seam only (all 6 plugins)

1. In an iframe: boots via the parent, renders, takes a live update. (`@bootstrap`)
2. In an iframe: only the parent window is trusted (sibling and self ignored). (`@bootstrap`)
3. In an iframe with no bridge: reports still reach the parent, which can still push data. (`@bootstrap`)
4. Web platform stylesheet: tokens resolve and the scrollbar override applies. (`@bootstrap`)
5. In an iframe: select and Send, `SUBMIT_EDIT` reaches the parent. (`@vibe-edit`, plugins with vibe-edit)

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
   `vibeEditSuite` if it has selectable nodes. The seam suites come with them.
3. Add a metadata fixture (and wire it in `setup/build-payload.ts`), or a
   static payload for a payload-only plugin. Add an invalid payload if it has
   `validateData`.
4. Run `npm run test:e2e:web:coverage` and `npm run test:e2e:web`.

Full contract and selector details: `.claude/skills/web-e2e/SKILL.md`.
