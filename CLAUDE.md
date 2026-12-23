# Salesforce Metadata Plugins

## Overview

Visualization plugin implementations for the Salesforce Metadata Visualizer. Each plugin provides parsing and rendering for a specific Salesforce metadata type.

## Structure

```
src/
  plugins/
    agent/        # Agent script visualizer — standalone
    flexipage/    # FlexiPage (Lightning Page) visualizer — UEM-based
    flow/         # Flow visualizer — standalone
    keyvaluetable/ # Flat key/value metadata visualizer (custom metadata, remote sites, ...) — standalone
    schema/       # Schema (Object/ERD) visualizer — React Flow-based
    validationrule/ # Validation Rule visualizer
  shared/
    bootstrap/    # runPluginAppWhenReady, createPluginApp
    components/   # ErrorBoundary (React error boundary) — lint-covered shared components
    ui/           # Vite-built webview UI, eslint-ignored like plugin ui/ (see eslint.config.js **/ui/**)
      components/ # CanvasViewport (shared pan/zoom canvas: drag-pan, wheel/modifier-wheel/pinch zoom, keyboard pan/zoom (arrows + -/0, WCAG 2.1.1), fit-to-view, zoom chrome)
    uem/
      types/      # UemMetadata, UEMFragment, Block, Region, Field
      transformer/ # ITransformer, TransformerRegistry, UemBasedVisualizer base class
    utils/        # uemTreeUtils, vizDependentPathsHelper
  __tests__/      # Architecture tests, index tests
  __mocks__/      # vscode mock, rawAsset mock for tests
  index.ts        # Entry point: getAllVisualizers(), re-exports
packages/         # Pre-built platform-specific packages (visualizer, expert, previewer dist/)
```

## Plugin Contract

Each plugin implements `IVisualizationPlugin` from `@salesforce/metadata-core-sdk`:

- **Visualizer class** — `getMetadataPluginInfo()`, `canHandle()`, `parser`, optional `initialize()`/`dispose()`
- **Parser class** — implements `IMetadataParser<T>`, parses XML to typed metadata
- **types/** — TypeScript interfaces for the parsed metadata
- **ui/** — React components for rendering (built by Vite). The build treats `ui/` as optional (`isReactApp` skips a plugin without `ui/index.html`), but that is not the case today: every plugin has one, and the web e2e coverage gate fails on a plugin without one

Plugin ID (in `MetadataPluginInfo.id`) must match the folder name under `src/plugins/`.

## UEM (Universal Element Model)

Shared abstraction for metadata-to-visualization transformation (`src/shared/uem/`):

- **UemMetadata** — Output type: `{ filePath, name, fragment: UEMFragment, metadata: TransformMetadata }`
- **UEMFragment** — Tree: root `Block` with children of `Block | Region | Field`, plus `DataProvider[]`
- **ITransformer\<TSource\>** — Interface: `transform(source, filePath)` returns `{ fragment, metadata }`
- **TransformerRegistry** — Singleton mapping file patterns to transformers. Pattern matching: `*.ext` (wildcard) or `.ext` (suffix)
- **UemBasedVisualizer** — Abstract base class implementing `IVisualizationPlugin<UemMetadata>`. Subclasses provide `transformer` and `parser`. Handles auto-registration, standard `canHandle()`, `initialize()`, `dispose()`

**Adding a UEM plugin:** Extend `UemBasedVisualizer`, implement `ITransformer`, create a parser. See `flexipage/` as reference.

## Current Plugins

### validationrule (standalone)

- ID `validationrule` with file pattern `.validationRule-meta.xml`.
- `ValidationRuleVisualizer` implements `IVisualizationPlugin<ValidationRuleData>` directly.
- `ValidationRuleParser` reads the rule XML.
- `types/` defines the readonly parsed rule data.
- `ui/` shows status, error message and placement, and highlighted source formula text.

### flexipage (UEM-based)

- `FlexipageVisualizer` extends `UemBasedVisualizer`
- `FlexipageToUemTransformer` converts flexipage XML → UEM tree
- `FlexipageTransformerUtils` — helper functions for transformation
- File pattern: `.flexipage-meta.xml`
- UI: React entry point (`ui/main.tsx`) using `runPluginAppWhenReady`

### schema (standalone — not UEM-based)

- `SchemaVisualizer` implements `IVisualizationPlugin<SchemaERDData>` directly
- `SchemaParser` discovers all `.object-meta.xml` and `.field-meta.xml` files in project
- Builds ERD graph with relationships (Master-Detail solid, Lookup dashed, crow's foot notation)
- UI: Full React app with `@xyflow/react` + `@dagrejs/dagre` auto-layout
  - Entry point (`ui/main.tsx`) using `runPluginAppWhenReady`
  - Components: `ERDCanvas`, `ObjectCard`, `FieldRow`, `FilterPanel`, `LegendPanel`, `RelationshipEdge`
  - `layout.ts` — dagre graph layout algorithm

### agent (standalone — not UEM-based)

- `AgentVisualizer` implements `IVisualizationPlugin<AgentScriptData>` directly
- `AgentParser` parses `.agent` script files
- `extract/` — reasoning parser that classifies `If` / `Run` / `Set` / `Transition` blocks and resolves `@variables.*`, `@actions.*`, `@subagent.*`, `@connected_subagent.*`, `@topic.*`, `@utils.*` references
- File pattern: `.agent`
- UI: Full React app rendering agent meta, start-agent, and subagents with a detailed subagent overlay (chip-based reasoning cards, SLDS-family icons)
  - Entry point (`ui/main.tsx`) using `runPluginAppWhenReady`

### flow (standalone — not UEM-based)

- `FlowVisualizer` implements `IVisualizationPlugin<FlowModel>` directly
- `FlowParser` parses `.flow-meta.xml` files
- `parser/` — flow-element parsing helpers (decisions, loops, faults, GoTo, etc.)
- File pattern: `.flow-meta.xml`
- UI: Custom React canvas with hand-rolled column-based layout — decisions, loops, and fault paths rendered with a Flow Builder-style vertical spine
  - Entry point (`ui/main.tsx`) using `runPluginAppWhenReady`
  - Components (under `ui/components/FlowVisualization/`): `FlowCanvas`, node components, `LoopBracket`, `GoToChip`, plus `transforms.ts` (group / branch / fault collapse, per-Decision End merging) and `layout/computeLayout.ts` (column-and-row placement with fault-subtree and merged-End convergence handling)

### keyvaluetable (standalone — not UEM-based)

- `KeyValueTableVisualizer` implements `IVisualizationPlugin<KeyValueTableData>` directly
- Claims 26 file patterns (`filePatterns` in the visualizer). `KeyValueTableParser` has no per-type config: it infers the layout from the XML (root element name → type label; scalar children → `entries`; repeated object children → one table each, columns from the child keys; a wide or repeat-bearing lone object → Field / Value table; deeper nesting → tree). A new type needs only a file pattern. Parses flat metadata files (CustomMetadata `.md-meta.xml`, remote sites, custom permissions, field sets, labels, list views, profiles, folders, ...)
- UI: overview card, Field / Value table, one table per repeated list
  - Entry point (`ui/main.tsx`) using `runPluginAppWhenReady`; components `KeyValuePanel`, `NestedTable`, `panel-kit`
- vibe-edit: `keyvaluetableSelectionGraph.ts` emits `metadata` > `section` > `property` / `row` / `treeNode` (tree rows recurse). `panelModel.ts` is the pure module the SelectionGraph and the panel share (section keys, visible entries, content-addressed row keys), so ids match `data-mv-id` byte for byte under search and paging

## Shared Bootstrap

Plugin UIs use a standardized bootstrap pattern (`src/shared/bootstrap/`) for data loading, real-time updates, and React lifecycle:

### `runPluginAppWhenReady<T>(options: CreatePluginAppOptions<T>)`

Entry point for plugin `main.tsx`. Defers app creation until DOM is ready (ensures root element exists).

**Usage:**

```typescript
import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';

runPluginAppWhenReady<FlexipageUemData>({
  pluginName: 'flexipage',
  rootClass: 'flexipage-root',
  render: (data, context) => (
    <FlexipageApp data={data} context={context} />
  ),
});
```

### `createPluginApp<T>(options: CreatePluginAppOptions<T>)`

Core function that:

1. Fetches initial data via `getPluginData()` (message passing from host)
2. Validates data with optional `validateData` function
3. Creates React root and renders plugin UI
4. **Automatically subscribes to real-time data updates** via `onDataUpdate()` — when the host detects file changes, the plugin re-renders with fresh data
5. Manages lifecycle (cleanup subscription and unmount on re-render)

**Options:**

- `pluginName: string` — Plugin identifier (for error messages)
- `rootClass: string` — CSS class for root div (must exist in HTML)
- `render: (data: T, context: PluginAppContext) => React.ReactNode` — Render function (receives parsed data and file context: `{ filePath, fileName }`)
- `validateData?: (data: T) => string | null` — Optional validator; returns error message string or null if valid (validates both initial and updated data)

**Real-time Updates:**

The bootstrap automatically handles real-time updates. When the host pushes updated data via `PLUGIN_DATA_UPDATE` messages:

1. The new data is validated (if `validateData` is provided)
2. The plugin re-renders with fresh data
3. No manual subscription needed — it's built into the bootstrap

Plugins using `runPluginAppWhenReady` get automatic real-time updates without any additional code.

### Error Handling

- `ErrorBoundary` — React error boundary component at `src/shared/components/ErrorBoundary.tsx` (moved from core-sdk)
- Wraps plugin UIs to catch and display rendering errors
- Reports errors via `ErrorBuilder...send()` which internally sends `PLUGIN_ERROR` message to host

### Path Aliases

- `@shared` — Resolves to `src/shared/` (configured in both `tsconfig.json` and `vite.config.ts`)
- Allows clean imports: `import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp'`

## Entry Point

`getAllVisualizers(config?: PluginConfig)` in `src/index.ts`:

- Returns all plugin instances by default
- Accepts optional `PluginConfig` with `pluginSettings` for feature flags
- Filters out plugins where `pluginSettings['<pluginId>'] === false`
- New plugins added to the array are automatically filterable (no manual mapping)

## Constraints

- **Platform-agnostic**: No Node `fs`, no `vscode` imports in plugin source (enforced by architecture tests)
- **Depends only on core-sdk**: Never import from framework or vscode-ext packages
- Uses `SalesforceXMLParser` from core-sdk for XML parsing
- **ErrorBoundary is local**: Error boundary component is in `src/shared/components/ErrorBoundary.tsx` (not from core-sdk)
- **Bootstrap pattern required**: Plugin UIs must use `runPluginAppWhenReady` from `@shared/bootstrap/createPluginApp` — do not manually set up React roots or fetch data

## Build & Test

```bash
npm run build          # TypeScript compile + Vite React UI builds (two-phase)
npm test               # Jest tests with coverage
npm run test:scripts   # node:test unit tests for .github/scripts (PR labeler); needs Node >= 22.6 locally (uses --experimental-strip-types), CI uses the latest Node 22
npm run typecheck      # TypeScript type check (--noEmit)
npm run lint           # ESLint on src/
npm run format:check   # Prettier format check
npm run watch          # TypeScript watch mode
npm run watch:react    # React UI watch mode (scripts/watch-react-apps.js)
npm run bundle-size    # Analyze bundle sizes

# Plugin-specific tests
npm run test:flexipage

# VS Code platform integration
npm run vs:dev         # Dev mode with watch
npm run vs:sync        # Sync builds to extension
npm run vs:sync-plugin # Sync plugin builds to extension

# E2E
npm run test:e2e:web                         # web lane (headless Chromium)
E2E_VSIX=<file.vsix> npm run test:e2e:vscode # VS Code lane (opens a real VS Code window)
```

### E2E Testing Design

Two lanes, both Playwright. See [E2E_TESTING.md](./E2E_TESTING.md) for the VS Code lane.

**VS Code lane** (`platforms/e2e/electron/`): drives real VS Code through Playwright `_electron`, with the real `salesforce.salesforcedx-vscode-core` and a VSIX that contains this checkout's plugins. `@vscode/test-electron` only downloads VS Code and installs extensions. It replaced the old ExTester (`vscode-extension-tester`) lane.

- `E2E_VSIX` (path to the `.vsix`) is required. Without it the run stops with a clear error.
- Generated files (VS Code download, test-results, report, temp profile) go to a work dir under `os.tmpdir()` (`setup/workdir.ts`, override `E2E_WORK_DIR`), never into the repo. `setup/cleanup-reporter.ts` deletes it on exit, locally and in CI; `E2E_KEEP_ARTIFACTS=1` keeps it (CI sets it to upload the report). VS Code is re-downloaded every run.
- CI builds the VSIX itself: `vscodeE2E.yml` checks out the visualizer (`main` HEAD, or the `visualizer-ref` input; same as the web lane, SHA in the job summary, `ref-is-default` keeps the "pinned" warning off), installs this PR's packed plugins over the registry copy (same recipe as `integrationTest.yml`) and builds the VSIX. `releasePackage.yml` passes it the SHA from `resolve-visualizer`, the same as the integration test and web e2e.
- `render.e2e.ts` is table-driven over `platforms/e2e/shared/cases/` (one entry per file plugin, shared with the web lane; payload-only plugins are in `PAYLOAD_CASES`). It runs the web lane's component assertions (`shared/assertions/`, the same helpers the web specs call) on `pluginFrame(window)`, and checks that no error block shows. The real host builds the payload, so a payload-contract change fails here. It also covers the command-palette path and schema from a `.field-meta.xml`. The host bridge and CSP are not tested here (visualizer repo).
- Payload-only flowintent is pushed by `payload-caller/`, a test-only extension loaded with `--extensionDevelopmentPath` (the hidden `showVisualizerData` command only takes an installed caller). Its payload goes through the real parser, so `payloads/flowintent.valid.json` must pass the IntentFlow contract. `payload-caller/extension.cjs` is CommonJS on purpose: the one exception to the "ESM, NOT `require()`" convention. The VS Code extension host loads it (not Node scripts). CommonJS works on every host matching `engines.vscode`; ESM needs host support, and without it a failure shows only as a 60s `result.json` timeout.
- `update.e2e.ts`: new data reaches an open view (flow: file changed on disk; flowintent: `updateVisualizerData`, in place).
- Every folder under `src/plugins` must be in `RENDER_CASES` or `PAYLOAD_CASES`, or `render.e2e.ts` fails. A new plugin adds its VS Code entry in the same PR.
- Versions: PRs run unpinned on purpose (VS Code `stable`, latest core extension) as an early warning for upstream changes. The release gate is pinned (`vscode-version`, `core-ext-version`, `services-ext-version` in `releasePackage.yml`), so an upstream release cannot block a release. The services pin is needed because installing core pulls in `salesforce.salesforcedx-vscode-services` at its latest; setup installs the pinned services first. All three are optional `vscodeE2E.yml` inputs (also on manual dispatch), passed as `E2E_VSCODE_VERSION`, `E2E_CORE_EXT_VERSION` and `E2E_SERVICES_EXT_VERSION`; empty means unpinned. The versions that ran are logged and written to the CI step summary. When the PR job goes red for an upstream reason, fix the plugins or bump the pins in `releasePackage.yml` (take the versions from the job summary of a green run).
- Webview console errors and page errors fail the test. Console errors with no source URL are not counted but are logged with `console.warn` (see E2E_TESTING.md, "Console errors with no source URL"); trade-off: inline webview scripts and CSP violations from inline code also have no URL, so this gate does not catch them (the plugin UI bundle is an external script, so its own errors carry a URL, and uncaught exceptions arrive as `pageerror` and still count). A failed test keeps a trace and a screenshot.

**CI vs local display:**

- CI: `xvfb-run -a npm run test:e2e:vscode`. A virtual display, so no window shows.
- Local: `npm run test:e2e:vscode` opens a real VS Code window. Leave it alone while it runs.
- It never starts from `npm test`, `npm run test:e2e:web`, a git hook or the default Playwright config. It has its own config and script (`--project=vscode`).
- Each run uses a temp profile and extensions folder. VS Code is closed at the end, also after a failure.

**CI status:** `commit.yml` runs it as `vscode-e2e`, unpinned and red-but-not-enforced on PRs: a failed job shows red, and it does not block merge because `VS Code E2E` is not a required status check (a repo setting, not in the workflow). `IDEE_GH_TOKEN` is required, except on fork PRs (the first step of each visualizer job fails without it). Fork PRs get none and the visualizer checkout falls back to `github.token`, which only reads the visualizer repo while that repo is public (a hard dependency). `commit.yml` runs on PRs to any base. If the visualizer is private, a fork PR (any base) skips the three visualizer jobs (`integration-test`, `web-e2e`, `vscode-e2e`; preflight job `visualizer-access` in `commit.yml`) and gets the `e2e:skipped-fork` label. `releasePackage.yml` runs it pinned, together with the web e2e, and `tag-and-release` needs it to succeed, so it blocks a release.

Build pipeline: `tsc` compiles TypeScript to `dist/`, then `scripts/build-react-apps.js` runs Vite to build each plugin's `ui/` directory into `dist/plugins/{pluginId}/ui/`.

### Web-adapter E2E (Playwright)

Separate from the VS Code lane. Loads each plugin's **built** UI in a browser and drives it through the real browser postMessage contract, hosted by the **visualizer repo's real web adapter**. The host is not an npm dependency: it is a checkout of `forcedotcom/salesforce-metadata-visualizer` (`main` HEAD by default) named by `E2E_HOST_DIR`, with THIS checkout's `npm pack` unpacked over its `@salesforce/metadata-plugins` and its `build:web` run after that. So the suite tests this PR's parsers and UIs against the next host, and the host has one core-sdk. Its engine parses fixtures and builds the iframe bundle. The metadata fixtures are one SFDX project, `platforms/e2e/shared/test-data/sfdx-project/` (`force-app/main/default/...`), shared with the VS Code lane, which copies it as is into its temp workspace. A small mock seam covers what the adapter cannot produce (no bridge, silent host, `renderId` correlation, top-level self messages) plus flowintent, which the adapter does not serve. No VS Code. Lives in `platforms/e2e/playwright/`. Everything both lanes read (cases, assertions, payload JSON, the fixture project) lives in `platforms/e2e/shared/`; nothing shared lives in `playwright/`.

```bash
npm run build           # dist/plugins/<id>/ui must exist first
# Prepare the host once per build (CI does this in webE2E.yml; commands in platforms/e2e/playwright/README.md):
#   clone the visualizer, `npm ci`, unpack `npm pack` of this repo over its node_modules/@salesforce/metadata-plugins,
#   then `npm run build:core-sdk && npm run build:framework && npm run build:web` there.
E2E_HOST_DIR=<visualizer checkout> npm run test:e2e:web  # fails with instructions when unset; mutates nothing in this repo
npm run test:e2e:web:coverage  # required-vs-tagged coverage table; exit 1 on gap
```

CI (`webE2E.yml`, job `Web Playwright Suite`, check `Web E2E`) does the same with `secrets.IDEE_GH_TOKEN || github.token` (the token is required except on fork PRs, which use `github.token`; this works only while the visualizer repo is public; `commit.yml` passes `IDEE_GH_TOKEN` explicitly, `releasePackage.yml` uses `secrets: inherit`). `visualizer-ref` input (workflow_call and workflow_dispatch) pins the host to a branch, tag or SHA; empty means `main` HEAD, green or red. The SHA is logged to the job summary and a `::warning` is raised when pinned. `releasePackage.yml` resolves the ref once (`resolve-visualizer` job, `git ls-remote`) and passes the same SHA to both the integration test and web e2e; `ref-is-default: true` keeps the warning off when that SHA is just main HEAD. The `releasePackage.yml` dispatch `visualizer-ref` input is the pin for both. The pin is the only escape hatch: web e2e stays in the release gate, with no skip input.

**Host contract changes: expand, then contract.** Plugins CI tests this repo against visualizer `main`; visualizer CI tests `main` against the RELEASED plugins. Neither side can break the other if every change to the plugin/host contract (payload shape, message types, plugin id or file patterns, `payloadOnly`, SelectionGraph ids) keeps the old path until the other repo has moved, and the old path is removed only after that. Order for a contract change: (1) host accepts old and new, merges; (2) plugins moves, PR is green against `main`, releases; (3) host bumps plugins, then drops the old path. If both sides must change at once, run this PR's web e2e with `visualizer-ref` set to the visualizer PR branch to prove the pair.

Generated files (`test-results/`, `playwright-report/`) go to a work dir under `os.tmpdir()` (`setup/workdir.ts`, override `E2E_WORK_DIR`), never into the repo. `setup/cleanup-reporter.ts` (last reporter) deletes it on exit, locally and in CI; `E2E_KEEP_ARTIFACTS=1` keeps it and prints the dir (CI sets it to upload the report). The delete is guarded by a marker file and refuses the repo, home, temp root and root.

**Rule: every plugin has a UI (`ui/main.tsx`) and ships its own spec in the same PR that adds the plugin** — tagged `@render`, `@bootstrap`, `@update` (always — the last two come from the shared suites in `specs/suites.ts`), `@guard` (if `ui/main.tsx` passes `validateData` to `runPluginAppWhenReady`), `@vibe-edit` (if the plugin's non-UI source defines `getSelectableNodes`). Definitions are read from the TypeScript AST, so formatting, comments and calls don't matter. A plugin without `ui/index.html` (and a `ui/main.tsx` entry) fails the gate: the build allows UI-less plugins, but none exists today, so we don't skip them silently. Only runnable tests count (`skip`/`fixme`/`fail` don't; ESLint bans them in specs). Suite tags count only from tests declared in `specs/suites.ts` under the plugin's own describe. A spec with no matching plugin or no tests fails, and so does a `--list` error or unknown report shape. A plugin with no `platforms/e2e/playwright/specs/<id>.e2e.ts`, or a missing required tag, is an incomplete PR. The gate catches a missing spec or tag; it doesn't judge test quality. Check with `npm run test:e2e:web:coverage` (no build needed; CI runs it in `webE2E.yml`).

CI labels PRs (`.github/labels.mjs`). `contract:changed` = would a consumer of this repo break if this changed: `*Visualizer.ts`, `src/index.ts`, `*Parser.ts`, payload `types/`, UEM types and transformer, `uemTreeUtils.ts`, `*SelectionGraph.ts`, plugin `ui/main.tsx` entrypoints, `createPluginApp.tsx`. `e2e:tests-changed` = e2e test code (not fixtures, not config): `specs/`, `setup/`, `helpers/`, `playwright/__tests__/`, `playwright/mock-seam/`, the web host helpers, `shared/cases/`, `shared/assertions/` and `shared/test-data/fixtures.ts` (not the rest of `shared/test-data/` or `shared/payloads/`), the VS Code lane `specs/`, `support/`, `setup/`, `payload-caller/` and `__tests__/`, and `.github/labels.mjs` (so a label cannot be dropped unnoticed). Each match also gets a sticky comment (cut to fit GitHub size limits; over the 3000-file API cap it only adds labels). A match never fails the job and the check never blocks merge. `e2e:skipped-fork` is not path-driven: the labeler sets it from the PR (fork PR, read from the API) and a read of the visualizer repo (404 = private), and the sticky comment says why. Label create/add calls are retried on transient errors; a real API error (e.g. 401/422) shows as a red check with an error annotation.

E2E test rules: no skipped tests (`skip`/`fixme`/`fail`/`only` are banned by ESLint). A known product bug gets a `TODO` comment in the spec, with the test left out or commented out; do not declare it as skipped. Imports in `platforms/e2e` use `.js` extensions (lint-enforced). A `*.e2e.ts` file is never imported from another spec. The `@guard` test comes from the shared `guardSuite` in `specs/suites.ts`.

Full contract, selectors, and how to add a spec: **`.claude/skills/web-e2e/SKILL.md`**.

## Key Dependencies

- **@salesforce/metadata-core-sdk** — peerDependency (contracts, types, XML parser)
- **@xyflow/react** ^12.10.1 — React Flow for schema ERD visualization
- **@dagrejs/dagre** ^2.0.4 — Graph layout algorithm for ERD auto-positioning
- **react** ^18.2.0 / **react-dom** ^18.2.0 — UI framework for plugin webviews
- **vite** ^5.0.0 + **@vitejs/plugin-react** — React UI build tooling

All above except core-sdk are devDependencies (bundled into dist at build time).

## Testing

- Parser tests: `src/plugins/<type>/__tests__/<Type>Parser.test.ts`
- Architecture tests: `src/__tests__/architecture.test.ts` (import restriction enforcement)
- Index tests: `src/__tests__/index.test.ts` (getAllVisualizers filtering)
- Jest config requires `moduleNameMapper` for `.js` -> source resolution: `'^(\\.{1,2}/.*)\\.js$': '$1'`

## Conventions

- ESM-style `.js` extensions in TypeScript imports
- Repo has `"type": "module"` in package.json — all `.js` files are ESM. Use `import`/`export`, NOT `require()`/`module.exports`. Scripts must use ESM imports (e.g., `import { readFileSync } from 'fs'`).
- BSD 3-Clause license header on all source files
- Mocks use `jest.mock()` with factory functions for Visualizer/Parser classes

## Release Pipeline

### Branch Model — Trunk-Based

- `main` — single long-lived branch (all development merges here)
- `feature/*` -> `main` (squash merge)
- `release/v<version>` -> `main` (release preparation)
- `hotfix/v<version>` from release tag -> `main` (critical fixes)
- Branch protection on `main`: 1-2 approvals, status checks required

### Tag Naming (single package)

- `v1.2.3`, beta: `v1.2.3-beta.1`

### Phased Rollout (aligned with visualizer repo)

- **Phase A:** GitHub Releases only.
- **Phase B:** npm publishing enabled (`NPM_PUBLISHING_ENABLED=true`).
- **Phase D (Now):** All `file:` deps removed. All packages reference npm registry versions.

### Release Scripts

- `scripts/prepare-release.js` — Bump version, update peerDependency range.

### Cross-Repo Coordination

- When `core-sdk` is released in the visualizer repo, a `repository_dispatch` event auto-creates a PR here updating the `peerDependency` version on `@salesforce/metadata-core-sdk` (currently disabled)
- When this repo releases, `notify-upstream` sends `repository_dispatch` to visualizer repo (currently disabled)
- Uses `IDEE_GH_TOKEN` for `repository_dispatch` (already has `repo` scope)

### peerDependency Management

- `@salesforce/metadata-core-sdk` is a `peerDependency` with caret range (e.g., `^1.0.0`)

### CI Dependencies

- `@salesforce/metadata-core-sdk` is installed from npm in CI — no cross-repo checkout needed for lint, typecheck, or unit tests
- The visualizer repo is only checked out for integration tests (`integrationTest.yml`) which build the full VSIX. That job packs this checkout (`npm pack`) and installs it over the registry copy of `@salesforce/metadata-plugins` in the visualizer, so the VSIX contains this PR's plugins. The overlay step fails if the visualizer ends up with more than one copy of the package. `commit.yml` and `releasePackage.yml` both call it (the release lane passes `visualizer-ref`), so the release job builds the VSIX from the release candidate, not the registry copy

### Key Workflows

- `prepareRelease.yml` — Creates release branch from `main` (supports both `workflow_dispatch` and `repository_dispatch` triggers)
- `releasePackage.yml` — Full pipeline: validate, build, test, integration test, web e2e, VS Code e2e (both gate the release), tag, GitHub Release, npm publish
