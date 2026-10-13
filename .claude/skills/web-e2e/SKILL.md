---
name: web-e2e
description: Add or maintain the web-adapter Playwright e2e suite under platforms/e2e/playwright. Invoke when adding a plugin (every plugin ships a tagged spec in the same PR), changing a plugin's UI selectors, or touching the mock-host / fixture / spec / shared-suite baselines.
---

# Web-adapter E2E (Playwright)

Per-plugin render, payload-guard, bootstrap, live-update, and vibe-edit tests that load each
plugin's **built** UI in a browser and drive it through the real browser postMessage contract. No VS Code,
no engine — the mock host stands in for the extension host.

Lives in `platforms/e2e/playwright/` (beside the VS Code `platforms/e2e/vscode`).

## The rule

**Every new plugin with a UI (`ui/main.tsx`) ships its own spec in the same PR
that adds the plugin.** Plugins without a UI are skipped and logged as n/a.

Each test carries a tag. What a plugin must cover is derived from its source:

| Tag          | Required when                                          | Test                                           |
| ------------ | ------------------------------------------------------ | ---------------------------------------------- |
| `@render`    | always                                                 | real-parse (or payload) render                 |
| `@bootstrap` | always                                                 | `bootstrapSuite` — first load, errors          |
| `@update`    | always                                                 | `liveUpdateSuite` — `PLUGIN_DATA_UPDATE` paths |
| `@guard`     | `ui/main.tsx` defines `validateData`                   | invalid payload → invalid-data block + report  |
| `@vibe-edit` | the plugin's `*Parser.ts` defines `getSelectableNodes` | `vibeEditSuite` — select, panel, `SUBMIT_EDIT` |

So flexipage has no `@guard` (no `validateData`); flowintent has no
`@vibe-edit` (payload-only, no selectable nodes).

A plugin with no spec, or a missing required tag, is an incomplete PR.

## Run it

```bash
npm run build                 # dist/plugins/<id>/ui/index.html must exist first
npm run test:e2e:web          # playwright, chromium, serves dist/ on a free port
npm run test:e2e:web -- --grep schema
npm run test:e2e:web -- --grep @vibe-edit
```

## Coverage

```bash
npm run test:e2e:web:coverage            # markdown table; exit 1 on any gap
npm run test:e2e:web:coverage -- --json  # machine-readable (plugin-review uses this)
```

`coverage.mjs` lists tests with `playwright test --list` (no build, no browser)
and checks each `specs/<id>.e2e.ts` has every required tag. CI runs it first in
`pluginE2E.yml` and posts the table to the job summary. Put tags in the test
options (`test(title, { tag: '@render' }, fn)`), not in the title.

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
├── playwright.config.ts      # testDir specs/, chromium, webServer (infra)
├── setup/
│   ├── node-platform-context.ts   # baseline — Node IPlatformContext for parsers
│   └── build-payload.ts           # baseline — real-parse render payload builder
├── fixtures/
│   ├── metadata/<id>/...      # baseline — real input file per file-based plugin
│   └── payloads/*.json        # baseline — flowintent.valid + <id>.invalid
└── specs/
    ├── support.ts             # baseline — shared helpers (not a *.e2e.ts)
    ├── suites.ts              # baseline — bootstrap / live-update / vibe-edit suites
    └── <id>.e2e.ts            # baseline — one per plugin

platforms/e2e/                 # mock hosts live beside their platform, not in playwright/
├── shared/host-contract.ts    # baseline — wire types, constants, platform CSS, outbox
├── vscode/mock-host/
│   ├── host.ts                # baseline — VS Code seam: plugin as the top page (primary)
│   └── suite.ts               # baseline — vscode-only tests (renderId, no bridge, ...)
└── web/mock-host/
    ├── host.ts                # baseline — web seam: plugin in an iframe, parent is host
    └── suite.ts               # baseline — web-only tests (smoke, parent trust, ...)
```

## The contract (mock hosts)

Mirrors core-sdk `HostCommunicationUtils`. Do not fork it.

- Bundle calls `window.__ExtensionHostPostMessage({ type: 'REQUEST_PLUGIN_DATA' })`.
  Must exist BEFORE the bundle loads → injected via `page.addInitScript`.
- Host replies with a `message` event: `{ type: 'PLUGIN_DATA_RESPONSE', payload: { data, context, fileId } }`.
- Trust is by `event.source`: top level accepts any `Window`; in an iframe
  only `window.parent`. No origin check.
- `context.kind`: `'file'` for the five file plugins, `'payload'` for flowintent.
- Everything the bundle sends (`REQUEST_PLUGIN_DATA`, `PLUGIN_ERROR`,
  `SUBMIT_EDIT`) lands in the host window's `__mockHostOutbox`; read it with
  `sentOfType` / `expectSent`.
- Both seams serve core-sdk's design-system sheet at
  `@dist/design-system/platform.css`. Without it every `--mv-*` token is unset
  and layout (the edit panel's docking) is wrong. The web seam appends the
  web adapter's scrollbar override.

### Seams: shared tests run once

Both real hosts load the same bundle; only core-sdk branches on the seam. So:

- **Shared suites run once, on the vscode seam** (`platforms/e2e/vscode/mock-host/host.ts`,
  re-exported by `specs/support.ts` as `openPlugin` / `pushDataUpdate` /
  `postToPage`). Options: `mode` (`reply` / `silent` / `absent`),
  `expectedRenderId` / `replyRenderId`, `preReplyUpdates`, `rejectTypes`.
- **Seam-only tests** live in `platforms/e2e/<seam>/mock-host/suite.ts`, tagged `@vscode` or
  `@web`. The shared suites call them, so every plugin gets them for free.
  - vscode: no bridge fails fast; own-window messages taken; renderId x2;
    a throwing bridge keeps the edit.
  - web (`openFramedPlugin`, `pushFramedUpdate`): iframe smoke (boot, render,
    update); only the parent is trusted; no bridge falls back to the parent;
    scrollbar override; select and Send reach the parent.
- The web plugin frame fills the viewport at (0, 0), so the selection helpers
  take a `Frame` and use page mouse coordinates as-is.
- Do not add a shared test to a seam suite. Add it there only if it can only
  pass on that seam.

## Render payload = real parse

`buildPayload(id)` runs the plugin's **real parser** over the committed metadata
fixture through a Node platform context and returns the response envelope.

- Most plugins: `new <Id>Parser()` + `setPlatformContext(ctx)`.
- flexipage: its UEM transformer only registers when the **visualizer** inits, so
  build via `new FlexipageVisualizer(); await v.initialize(ctx); v.parser`.
- flowintent: no parser, no file — static `fixtures/payloads/flowintent.valid.json`.

The metadata file is a committed baseline; the parser is live code. A parser change
can move a render outcome without touching a fixture — deliberate, for parser→UI realism.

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
- `@guard`: `loadPayload('<id>.invalid.json')` with `fileContext`/`payloadContext`,
  then `expectErrorBlock(...)` with the validator message, success selector
  count 0, and the `PLUGIN_ERROR` report.
- Fill a `PluginCase` (`id`, `name`, `rootClass`, `kind`, `success`, `valid`,
  `relabel` + `labelAt`, `invalid`, `crash`) and call `bootstrapSuite(case)`,
  `liveUpdateSuite(case)`, and — with selectable nodes — `vibeEditSuite(case,
{ idle, active, placeholder })`. `crash` must pass validation and throw while
  rendering, so the ErrorBoundary catches it.

Then run `npm run test:e2e:web:coverage` — it must be green.

Add the invalid payload under `fixtures/payloads/` so it trips the plugin's
`validateData`. For a file-based plugin also add its metadata under
`fixtures/metadata/<id>/` and wire it into `setup/build-payload.ts`.

## Baselines — PR labels

CI (`.github/workflows/prLabeler.yml`, rules in `.github/labels.mjs`) labels any
PR that touches the suite or a plugin's payload shape:

- `contract:changed` — what the host relies on: `*Visualizer.ts`, `src/index.ts`,
  `src/plugins/*/types/`, `src/shared/uem/types/`, `*SelectionGraph.ts`,
  `ui/main.tsx` (validateData), `createPluginApp.tsx`, and our copy of the host
  contract (`shared/host-contract.ts`, `*/mock-host/host.ts`).
- `e2e:tests-changed` — baselines: `specs/`, `fixtures/`, `setup/`,
  `*/mock-host/suite.ts`, `coverage.mjs`, `serve.mjs`, playwright config.

Matched labels also leave one sticky PR comment listing the files. A match
never fails the job (only a real API error does). A silent baseline edit can mask real
contract drift, so call it out in the PR description.
