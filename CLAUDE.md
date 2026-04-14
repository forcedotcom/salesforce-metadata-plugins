# Salesforce Metadata Plugins

## Overview

Visualization plugin implementations for the Salesforce Metadata Visualizer. Each plugin provides parsing and rendering for a specific Salesforce metadata type.

## Structure

```
src/
  plugins/
    flexipage/    # FlexiPage (Lightning Page) visualizer — UEM-based
    schema/       # Schema (Object/ERD) visualizer — React Flow-based
  shared/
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
- **ui/** — Optional React components for rendering (built by Vite)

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

### flexipage (UEM-based)

- `FlexipageVisualizer` extends `UemBasedVisualizer`
- `FlexipageToUemTransformer` converts flexipage XML → UEM tree
- `FlexipageTransformerUtils` — helper functions for transformation
- File pattern: `.flexipage-meta.xml`
- UI: React entry point (`ui/main.tsx`)

### schema (standalone — not UEM-based)

- `SchemaVisualizer` implements `IVisualizationPlugin<SchemaERDData>` directly
- `SchemaParser` discovers all `.object-meta.xml` and `.field-meta.xml` files in project
- Builds ERD graph with relationships (Master-Detail solid, Lookup dashed, crow's foot notation)
- UI: Full React app with `@xyflow/react` + `@dagrejs/dagre` auto-layout
  - Components: `ERDCanvas`, `ObjectCard`, `FieldRow`, `FilterPanel`, `LegendPanel`, `RelationshipEdge`
  - `layout.ts` — dagre graph layout algorithm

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

## Build & Test

```bash
npm run build          # TypeScript compile + Vite React UI builds (two-phase)
npm test               # Jest tests with coverage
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
npm run vs:e2e         # Run E2E tests
```

### E2E Testing Design

E2E tests for VS Code extension integration use `vscode-extension-tester`. See [E2E_TESTING.md](./E2E_TESTING.md) for full documentation.

**VSIX Download Workflow:**

During setup (`npm run vs:platform setup` or `npm run vs:e2e`), an interactive prompt allows choosing the download source:

- **GitHub** (private repo) — Latest release from `forcedotcom/salesforce-metadata-visualizer`
  - Requires `gh` CLI with authentication (`gh auth login` with `repo` scope)
  - May include pre-release versions not yet on OpenVSX
  - Auto-fallback to OpenVSX if download fails
- **OpenVSX** (public registry) — Latest published version from `open-vsx.org`
  - No authentication required
  - Always available as fallback

**Interactive Prompt:**

```
📦 Choose VSIX download source:
  [1] GitHub  — latest release version (default, requires gh auth)
  [2] OpenVSX — latest published version (public, no auth needed)

Select [1/2] (auto-selects GitHub in 5s):
```

**Behavior:**

- Press `1` or wait 5 seconds → GitHub (with OpenVSX fallback on failure)
- Press `2` → OpenVSX directly
- Prompt appears on every setup run (allows re-downloading different versions)
- VSIX files are **not checked into version control** — downloaded on-demand

**GitHub Authentication (optional):**

```bash
# Local development: authenticate interactively
gh auth login

# CI: set token as environment variable
GH_TOKEN=your_token npm run vs:e2e
# or
GITHUB_TOKEN=your_token npm run vs:e2e
```

Build pipeline: `tsc` compiles TypeScript to `dist/`, then `scripts/build-react-apps.js` runs Vite to build each plugin's `ui/` directory into `dist/plugins/{pluginId}/ui/`.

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
- The visualizer repo is only checked out for integration tests (`integrationTest.yml`) which build the full VSIX

### Key Workflows

- `prepareRelease.yml` — Creates release branch from `main` (supports both `workflow_dispatch` and `repository_dispatch` triggers)
- `releasePackage.yml` — Full pipeline: validate, build, test, integration test, tag, GitHub Release, npm publish
