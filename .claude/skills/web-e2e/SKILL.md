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

**Every new plugin ships its own spec in the same PR that adds the plugin.**

Each test carries a tag. What a plugin must cover is derived from its source:

| Tag          | Required when                                      | Test                                           |
| ------------ | -------------------------------------------------- | ---------------------------------------------- |
| `@render`    | always                                             | real-parse (or payload) render                 |
| `@bootstrap` | always                                             | `bootstrapSuite` — first load, errors, iframe  |
| `@update`    | always                                             | `liveUpdateSuite` — `PLUGIN_DATA_UPDATE` paths |
| `@guard`     | `ui/main.tsx` defines `validateData`               | invalid payload → invalid-data block + report  |
| `@vibe-edit` | the plugin's `*Parser.ts` has `getSelectableNodes` | `vibeEditSuite` — select, panel, `SUBMIT_EDIT` |

So flexipage has no `@guard` (no `validateData`); flowintent has no
`@vibe-edit` (payload-only, no selectable nodes).

A plugin with no spec, or a missing required tag, is an incomplete PR.

## Run it

```bash
npm run build                 # dist/plugins/<id>/ui/index.html must exist first
npm run test:e2e:web          # playwright, chromium, serves dist/ on :8974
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

`serve.mjs` serves `dist/` over HTTP (Chromium blocks `<script type=module>` on
`file://`). `playwright.config.ts` starts it as the webServer.

## Layout

```
platforms/e2e/playwright/
├── serve.mjs                 # static server for dist/ (infra)
├── coverage.mjs              # required-vs-tagged coverage check (infra)
├── playwright.config.ts      # testDir specs/, chromium, webServer (infra)
├── host/mock-host.ts         # baseline — the postMessage contract shim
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
```

## The contract (mock-host.ts)

Mirrors core-sdk `HostCommunicationUtils`. Do not fork it.

- Bundle calls `window.__ExtensionHostPostMessage({ type: 'REQUEST_PLUGIN_DATA' })`.
  Must exist BEFORE the bundle loads → injected via `page.addInitScript`.
- Host replies with a `message` event: `{ type: 'PLUGIN_DATA_RESPONSE', payload: { data, context, fileId } }`.
- Trust is by `event.source` (top level: any `Window`), no origin check — so
  `window.postMessage(msg, '*')` from the page satisfies it.
- `context.kind`: `'file'` for the five file plugins, `'payload'` for flowintent.
- Live update: `pushDataUpdate(page, response)` posts `PLUGIN_DATA_UPDATE`.
- Everything the bundle sends (`REQUEST_PLUGIN_DATA`, `PLUGIN_ERROR`,
  `SUBMIT_EDIT`) lands in `window.__mockHostOutbox`; read it with
  `sentOfType` / `expectSent`.
- Host options (`installMockHost`): `mode` (`reply` / `silent` / `absent`),
  `expectedRenderId` / `replyRenderId` (render correlation), `preReplyUpdates`,
  `rejectTypes` (a bridge that throws).
- Framed harness (`openFramedPlugin`): the plugin in an iframe with a parent
  host and an untrusted sibling frame. Only the parent is trusted.
- `openPlugin` also serves core-sdk's default design-system sheet at
  `@dist/design-system/platform.css`, like the host does. Without it every
  `--mv-*` token is unset and layout (the edit panel's docking) is wrong.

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

- `e2e:fixtures-changed` — `fixtures/`. Labeler job goes red (non-blocking).
- `contract:consumer-shapes-changed` — `src/plugins/*/types/`, `*SelectionGraph.ts`,
  `ui/main.tsx` (validateData), `createPluginApp.tsx`, `fixtures/payloads/`.
  Labeler job goes red (non-blocking).
- `e2e:tests-changed` — `host/`, `setup/`, `specs/`, `serve.mjs`, `coverage.mjs`, playwright config. Label only.

Red labels also leave a sticky PR comment and request CODEOWNER review; the PR
merges only after CODEOWNER approval. A silent baseline edit can mask real
contract drift, so call it out in the PR description.
