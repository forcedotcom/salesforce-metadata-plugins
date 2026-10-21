---
name: web-e2e
description: Add or maintain the web-adapter Playwright e2e suite under platforms/e2e/playwright. Invoke when adding a plugin (every plugin ships a tagged spec in the same PR), changing a plugin's UI selectors, or touching the mock-seam / fixture / spec / shared-suite baselines.
---

# Web-adapter E2E (Playwright)

Per-plugin render, payload-guard, bootstrap, live-update, and vibe-edit tests that load each
plugin's **built** UI in a browser and drive it through the real browser postMessage contract. The host is the
**real web adapter from the visualizer repo** (a checkout named by `E2E_HOST_DIR`, built with this checkout's
plugins; `main` HEAD in CI): its engine parses the fixtures and builds the iframe bundle. No VS Code. A small mock seam covers what the adapter cannot produce. The VS Code lane (real window,
local on request, xvfb in CI) is a separate lane; see `platforms/e2e/README.md`.

Lives in `platforms/e2e/playwright/`. Its sibling is the real-VS-Code lane in
`platforms/e2e/electron/` (see `E2E_TESTING.md`). Both read the per-plugin
tables in `shared/cases/` and the component assertions in
`shared/assertions/` (both under `platforms/e2e/`) (`expect<Plugin>Rendered(root)`; the web specs call them
on the iframe, the VS Code render spec on `pluginFrame(window)`); add a plugin's
case and assertions there, and in `electron/support/cases.ts`.

CI vs local: the web lane is headless everywhere. The VS Code lane opens a real
window locally (`E2E_VSIX=<file.vsix> npm run test:e2e:vscode`) and runs under
`xvfb-run -a` in CI. It never runs from the default test scripts.

## The rule

**Every plugin has a UI (`ui/main.tsx`) and ships its own spec in the same PR
that adds the plugin.** A plugin without a UI fails the gate. The build allows
UI-less plugins, but none exists today.

Each test carries a tag. What a plugin must cover is derived from its source:

| Tag          | Required when                                           | Test                                            |
| ------------ | ------------------------------------------------------- | ----------------------------------------------- |
| `@render`    | always                                                  | real-parse (or payload) render                  |
| `@bootstrap` | always                                                  | `bootstrapSuite` — first load, errors           |
| `@update`    | always                                                  | `liveUpdateSuite` — `PLUGIN_DATA_UPDATE` paths  |
| `@guard`     | `ui/main.tsx` passes `validateData` to the bootstrap    | `guardSuite` — invalid payload → block + report |
| `@vibe-edit` | the plugin's non-UI source defines `getSelectableNodes` | `vibeEditSuite` — select, panel, `SUBMIT_EDIT`  |

So flexipage has no `@guard` (no `validateData`); flowintent has no
`@vibe-edit` (payload-only, no selectable nodes).

A plugin with no spec, or a missing required tag, is an incomplete PR.

## Run it

```bash
npm run build                 # dist/plugins/<id>/ui/index.html must exist first
# Host: a visualizer checkout with this repo's `npm pack` unpacked over its
# node_modules/@salesforce/metadata-plugins, then `build:core-sdk`, `build:framework`, `build:web` there.
# Steps in platforms/e2e/playwright/README.md. CI does it in webE2E.yml.
E2E_HOST_DIR=<visualizer checkout> npm run test:e2e:web   # fails with instructions when unset
npm run test:e2e:web -- --grep schema
npm run test:e2e:web -- --grep @vibe-edit
```

Outputs (`test-results/`, `playwright-report/`) go to `<os.tmpdir()>/metadata-plugins-e2e-web-<hash>` (hash of the repo path; `E2E_WORK_DIR` overrides), not the repo. The cleanup reporter deletes it on exit; `E2E_KEEP_ARTIFACTS=1` keeps it and prints the dir. Keep the reporter last in `playwright.config.ts`.

## Coverage

```bash
npm run test:e2e:web:coverage            # markdown table; exit 1 on any gap
npm run test:e2e:web:coverage -- --json  # machine-readable (plugin-review uses this)
```

`coverage.mjs` lists tests with `playwright test --list` (no build, no browser)
and checks each `specs/<id>.e2e.ts` has every required tag. CI runs it first in
`webE2E.yml` and posts the table to the job summary. Put tags in the test
options (`test(title, { tag: '@render' }, fn)`), not in the title.

What counts:

- Every plugin must have a UI: `ui/index.html` (same rule as the build) and the
  entry `ui/main.tsx`. One without fails the gate.
- No skipped tests. ESLint bans `test.skip/fixme/fail/only` and an early
  `return;` in specs. A known product bug gets a `TODO` comment in the spec
  and the test is left out (or commented out). It is never declared skipped.
- Every counted test must assert (`expect`, a helper that asserts, or a
  `toPass`/poll). The check lives in `coverage-lib.mjs` and is unit-tested in
  `playwright/__tests__/`.
- `@bootstrap`, `@update`, `@guard` and `@vibe-edit` only count from tests declared in
  `specs/suites.ts`, under the plugin's own `<id> …` describe. A copied spec
  with the wrong `id`, or a look-alike test elsewhere, fails.
- A spec with no matching plugin, or one that lists no tests, fails.
- If there isn't exactly one `runPluginAppWhenReady` call with plain
  object-literal options (no spread, no computed keys), the gate fails instead
  of guessing about `validateData`. Quoted keys count.
- If `playwright --list` errors, finds no tests or prints an unknown report
  shape, the gate fails with that reason, not with fake gaps.

"Defines" means a method, class field or object property with that name, read
from the TypeScript AST. Formatting, comments and calls don't matter. The
gate catches a missing spec or tag; it doesn't judge how good the tagged tests
are. That's for review.

`serve.mjs` serves `dist/` over HTTP (Chromium blocks `<script type=module>` on
`file://`). `playwright.config.ts` starts it as the webServer.

## Layout

```
platforms/e2e/playwright/
├── serve.mjs                 # static server for dist/ (infra)
├── coverage.mjs              # required-vs-tagged coverage check (infra)
├── coverage-lib.mjs          # source analysis for the gate (infra, unit-tested)
├── __tests__/                # node:test tests for coverage-lib (infra)
├── playwright.config.ts      # testDir specs/, chromium, webServer (infra)
├── helpers/
│   ├── host.ts               # baseline — engine, bundle cache, openAdapterPlugin, FramedSender
│   ├── parent.html           # baseline — host page framing the adapter bundle
│   └── node-file-system.ts   # baseline — read-only Node IFileSystem
├── setup/
│   └── build-payload.ts           # baseline — engine-parsed render payload builder
└── specs/
    ├── support.ts             # baseline — shared helpers (not a *.e2e.ts)
    ├── suites.ts              # baseline — bootstrap / live-update / vibe-edit suites
    └── <id>.e2e.ts            # baseline — one per plugin

├── helpers/host-contract.ts   # baseline — wire types, constants, platform CSS, outbox (web lane only)
└── mock-seam/
    ├── host.ts                # baseline — mock seam: plugin as the top page
    └── suite.ts               # baseline — the mock-only tests (no bridge, silent host, renderId, self message)

platforms/e2e/shared/          # read by BOTH lanes; imports neither lane
├── cases/                     # baseline — render table per plugin
├── assertions/                # baseline — expect<Plugin>Rendered(root)
├── payloads/*.json            # baseline — flowintent.valid + <id>.invalid
└── test-data/                 # baseline — fixtures.ts (project root, id -> path) + sfdx-project/ (the fixture SFDX project)
```

## The contract (hosts)

Mirrors core-sdk `HostCommunicationUtils`. Do not fork it.

- Bundle calls `window.__ExtensionHostPostMessage({ type: 'REQUEST_PLUGIN_DATA' })`.
  On the adapter the bundle's own bootstrap defines it (posts to `window.parent`).
  On the mock seam it is injected via `page.addInitScript`.
- Host replies with a `message` event: `{ type: 'PLUGIN_DATA_RESPONSE', payload: { data, context, fileId } }`.
- Trust is by `event.source`: top level accepts any `Window`; in an iframe
  only `window.parent`. A `null` source (native bridges) is always trusted. No origin check.
- `context.kind`: `'file'` for the five file plugins, `'payload'` for flowintent.
- Everything the bundle sends (`REQUEST_PLUGIN_DATA`, `PLUGIN_ERROR`,
  `SUBMIT_EDIT`) lands in the host window's `__mockHostOutbox`; read it with
  `sentOfType` / `expectSent`.
- The adapter inlines the platform CSS and the web scrollbar override in the
  bundle. Nothing in the tests copies them. The mock seam serves core-sdk's
  design-system sheet at `@dist/design-system/platform.css`.

### Hosts

- **Adapter (default).** `specs/support.ts` `openPlugin` returns `{ frame, errors }`
  for the plugin iframe. Options: `preReplyUpdates`, `rejectTypes` (the parent's
  `postMessage` throws on those types). `pushDataUpdate` / `postToPage` talk to
  the bundle; `postToAdapter(page, msgs, 'parent' | 'sibling' | 'self')` picks the sender.
  `rejectTypes` cannot be combined with `sibling`/`self` senders (`postToAdapter` throws).
  The frame fills the viewport at (0, 0), so selection helpers use page mouse
  coordinates as-is.
- **Mock seam.** `platforms/e2e/playwright/mock-seam/`. Used by `mockSeamSuite`
  (tag `@mock`) and by flowintent, because the adapter cannot enable payload-only
  plugins (`ADAPTER_UNSERVED` in `support.ts`; a guard fails when the adapter starts
  serving it). The frame is the page's main frame.
- Do not add a shared test to the mock suite. Add it there only if the real
  adapter cannot produce the case.
- `setup/host-dir.ts` (Playwright `globalSetup`) checks the host before the suite: `E2E_HOST_DIR`
  set, the adapter built, the host's `@salesforce/metadata-plugins` and the adapter's UIs equal to
  this checkout's `dist/`, and one core-sdk (warns when the host's major leaves our peer range).
  Each failure names the fix. It edits nothing: the repo and its `node_modules` are not touched.
- The adapter is not a dependency. `helpers/host.ts` imports it from `E2E_HOST_DIR` at run time and
  types the engine with a small local `HostEngine` interface.
- **Host contract changes: expand, then contract.** The host (visualizer `main`) and the plugins
  test each other from opposite sides (this suite: PR plugins vs `main` host; visualizer CI: `main`
  vs RELEASED plugins). A change to the contract (payload shape, message types, plugin id or file
  patterns, `payloadOnly`, SelectionGraph ids) keeps the old path until the other repo has moved,
  and the old path goes only after that. If the pair must change together, run web e2e with
  `visualizer-ref` set to the visualizer PR branch.

## Render payload = real parse

`buildPayload(id, fixture?)` asks the adapter engine (`getParsedMetadata`, the
production parse path with this checkout's parsers) to parse the committed metadata
fixture, and returns the response envelope (including `selectableNodes`).

- flowintent: no parser, no file. Static `shared/payloads/flowintent.valid.json`.
  The VS Code lane pushes the same file through the real host parser, so it must
  pass the IntentFlow contract.

The metadata file is a committed baseline; the parser is live code. A parser change
can move a render outcome without touching a fixture. That is deliberate, for parser→UI realism.

## Selectors (verified against the built bundles)

Success renders the plugin's **own** component root, not `.<rootClass>`. The
`.<rootClass>` wrapper only appears on the error path.

| id            | success selector                                           | error rootClass     | payload guard                                    |
| ------------- | ---------------------------------------------------------- | ------------------- | ------------------------------------------------ |
| schema        | `.schema-visualization .object-card__title`                | `schema-app`        | needs `objects` + `relationships`                |
| agent         | `.agent-app .react-flow__node`                             | `agent-app`         | needs `graph.nodes[]`                            |
| flow          | `.flow-app [data-mv-id]`                                   | `flow-app`          | needs non-empty `nodes`                          |
| permissionset | `.permissionset-app li[data-mv-id]`                        | `permissionset-app` | needs `apiName`                                  |
| flowintent    | `.flow-intent-app .node-card:not(.node-card--measurement)` | `flow-intent-app`   | needs `nodes` (or empty-state); kind `'payload'` |
| flexipage     | `.uem-visualizer [role="treeitem"]`                        | `flexipage-app`     | none → render-only                               |

flowintent renders an aria-hidden `.node-card--measurement` layer for sizing;
exclude it or the locator resolves to a hidden node.

## Adding a spec (template)

Copy an existing `specs/<id>.e2e.ts`. Tag every test.

- `@render`: `openPlugin(page, id, await buildPayload(id))`, then assert the
  success selector + parsed content + no `BRIDGE_ERROR` in console errors.
- `@guard`: call `guardSuite(case)` (in `specs/suites.ts`) with the `invalid`
  payload, its context and the validator message. It checks the invalid-data
  block, success selector count 0, and the `PLUGIN_ERROR` report.
- Fill a `PluginCase` (`id`, `name`, `rootClass`, `kind`, `success`, `valid`,
  `relabel` + `labelAt`, `invalid`, `crash`) and call `bootstrapSuite(case)`,
  `liveUpdateSuite(case)`, and — with selectable nodes — `vibeEditSuite(case,
{ idle, active, placeholder })`. `crash` must pass validation and throw while
  rendering, so the ErrorBoundary catches it.

Then run `npm run test:e2e:web:coverage` — it must be green.

Add the invalid payload under `shared/payloads/` so it trips the plugin's
`validateData`. For a file-based plugin also add its metadata to the
shared SFDX project `platforms/e2e/shared/test-data/sfdx-project/force-app/main/default/` (the plugin's
folder; map it in `shared/test-data/fixtures.ts`), add its `PRIMARY` entry in `setup/build-payload.ts`, and
it is picked up by the VS Code lane too.

## Baselines — PR labels

CI (`.github/workflows/prLabeler.yml`, rules in `.github/labels.mjs`) labels any
PR that touches the suite or a plugin's payload shape:

- `contract:changed` — what the host relies on: `*Visualizer.ts`, `src/index.ts`,
  `src/plugins/*/types/`, `src/shared/uem/types/`, `src/shared/uem/transformer/`,
  `*SelectionGraph.ts`,
  `ui/main.tsx` entrypoints, `createPluginApp.tsx`, `*Parser.ts`, `uemTreeUtils.ts`.
  Only consumer-facing code; nothing under `platforms/e2e`.
- `e2e:tests-changed` — e2e test code: `specs/`, `setup/`, `helpers/`,
  `playwright/mock-seam/**`, `playwright/__tests__/`, `shared/cases/`, `shared/assertions/` (and `shared/test-data/fixtures.ts`; not the rest of `shared/test-data/` or `shared/payloads/`), the VS Code lane
  `electron/specs/`, `support/`, `setup/`, `payload-caller/` and `__tests__/`; `.github/labels.mjs`. Not fixtures, config, CI or the gate scripts.

Matched labels also leave one sticky PR comment listing the files. A match
never fails the job and never blocks merge. A real API error (401, 422, retries used up) shows as a red check with an error annotation. The comment and job summary
are cut to fit GitHub's size limits ("…and N more"). GitHub lists at most 3000
changed files; past that the job warns, adds labels but removes none, and still
rewrites or creates the sticky comment, with a note that the file list is cut short. Each API call times out after 30 s; the job after 5 min. A silent baseline edit can mask real
contract drift, so call it out in the PR description.
