# Salesforce Metadata Plugins

## Overview

Visualization plugin implementations for the Salesforce Metadata Visualizer. Each plugin provides parsing and rendering for a specific Salesforce metadata type.

## Structure

```
src/
  plugins/
    flexipage/    # FlexiPage (Lightning Page) visualizer
    flow/         # Flow visualizer (Mermaid diagrams)
    object/       # Custom Object visualizer (Mermaid diagrams)
    permissionset/ # Permission Set visualizer
  shared/         # Shared utilities (UEM transformer)
  __tests__/      # Architecture tests, index tests
  __mocks__/      # vscode mock for tests
  index.ts        # Entry point: getAllVisualizers(), re-exports
```

## Plugin Contract

Each plugin implements `IVisualizationPlugin` from `@salesforce/metadata-core-sdk`:

- **Visualizer class** — `getMetadataPluginInfo()`, `canHandle()`, `parser`, optional `initialize()`/`dispose()`
- **Parser class** — implements `IMetadataParser<T>`, parses XML to typed metadata
- **types/** — TypeScript interfaces for the parsed metadata
- **ui/** — Optional React components for rendering (built by Vite)

Plugin ID (in `MetadataPluginInfo.id`) must match the folder name under `src/plugins/`.

## Entry Point

`getAllVisualizers(config?: PluginConfig)` in `src/index.ts`:

- Returns all plugin instances by default
- Accepts optional `PluginConfig` with `pluginSettings` for feature flags
- Filters out plugins where `pluginSettings['<pluginId>.enabled'] === false`
- New plugins added to the array are automatically filterable (no manual mapping)

## Constraints

- **Platform-agnostic**: No Node `fs`, no `vscode` imports in plugin source (enforced by architecture tests)
- **Depends only on core-sdk**: Never import from framework or vscode-ext packages
- Uses `SalesforceXMLParser` from core-sdk for XML parsing

## Build & Test

```bash
npm run build          # TypeScript compile + React UI builds (Vite)
npm test               # Jest tests
npm run vs:dev         # Dev mode with watch
npm run vs:sync-plugin # Sync plugin builds to extension
```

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

- **Phase A:** GitHub Releases only. `file:` deps for builds. npm-publish steps exist but are skipped.
- **Phase B (Now):** npm publishing enabled (`NPM_PUBLISHING_ENABLED=true`). `prepare-release.js` swaps `file:` devDep to npm version on release branches.
- **Phase D (Future):** Remove `file:` deps entirely.

### Release Scripts

- `scripts/prepare-release.js` — Bump version, update peerDependency range, swap `file:` devDep to npm version on release branches.

### Cross-Repo Coordination (Phase A — active now)

- When `core-sdk` is released in the visualizer repo, a `repository_dispatch` event auto-creates a PR here updating the `peerDependency` version on `@salesforce/metadata-core-sdk`
- When this repo releases, `notify-upstream` sends `repository_dispatch` to visualizer repo to auto-create PRs for framework (if major) and vscode-ext (always)
- PRs are labeled `upstream-update` and require manual review before merge/release
- Coordination works with `file:` deps — only updates version metadata
- Uses `IDEE_GH_TOKEN` for `repository_dispatch` (already has `repo` scope)

### peerDependency Management

- `@salesforce/metadata-core-sdk` is a `peerDependency` with caret range (e.g., `^1.0.0`)
- The `file:` reference in `devDependencies` is for local dev only and is swapped to npm version on release branches (Phase B)

### Key Workflows

- `prepareRelease.yml` — Creates release branch from `main` (supports both `workflow_dispatch` and `repository_dispatch` triggers)
- `releasePackage.yml` — Full pipeline: validate, build, test, integration test, tag, GitHub Release, npm publish (Phase B), notify upstream (Phase A)
