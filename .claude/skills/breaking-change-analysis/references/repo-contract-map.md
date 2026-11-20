# Repo contract map (breaking-change analysis KB)

Navigation map for the breaking-change skill. It answers "how does this repo function and **where does the consumer-facing surface live**" so the analysis reads a handful of known files instead of grepping the tree. Trust this map; only fall back to searching when the diff touches a path this map doesn't cover. The skill never edits this map — it reports uncovered paths as a follow-up. The map is kept current by `update-documentation` (or by hand).

Paths are the **source of truth** (what you edit); the shipped `dist/index.d.ts` is generated from `src/index.ts`. Plugin **identity** values (`id`, `filePatterns`, `payloadOnly`) are string literals in each Visualizer's `getMetadataPluginInfo()` — they are NOT in the `.d.ts`; recover their baseline from git (`git show "$MB:<path>"`) or the npm tarball's compiled `dist/**/\*.js`.

## How the repo functions (1 paragraph)

One published package: `@salesforce/metadata-plugins`. It **consumes** `@salesforce/metadata-core-sdk` (a `peerDependency`, caret range) and depends on nothing else of ours — direction is `core-sdk → metadata-plugins → host`. Each plugin under `src/plugins/<id>/` implements `IVisualizationPlugin` from core-sdk: a Visualizer (`getMetadataPluginInfo`, `canHandle`, `parser`, `initialize`/`dispose`) and a Parser (`IMetadataParser<T>`, parses metadata to a typed shape, optional `getSelectableNodes` for vibe-edit). Some plugins are UEM-based (extend `UemBasedVisualizer`), some standalone. The single entry point `getAllVisualizers(config?)` in `src/index.ts` instantiates every plugin and returns `IVisualizationPlugin[]`, filtered by `pluginSettings['<id>'] === false`. The **host** (visualizer framework / vscode-ext / web-adapter / viz-service, in the `salesforce-metadata-visualizer` repo) calls `getAllVisualizers()`, routes files to a plugin via `canHandle()`/`filePatterns`, loads that plugin's built UI bundle from `dist/plugins/<id>/ui/`, and feeds it the parser's typed output over the core-sdk postMessage envelope. Hosts depend on us; we never depend on them.

## The exported surface (go straight here)

| What                                                                                           | Surface source (edit here)                                                   | Baseline (last npm release)                            |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------ |
| Package entry: `getAllVisualizers`, all Visualizer classes, all Parser classes, all data types | `src/index.ts`                                                               | `package/dist/index.d.ts` in the npm tarball           |
| Plugin identity: `id`, `filePatterns`, `payloadOnly`, `name`                                   | `src/plugins/<id>/<Name>Visualizer.ts` → `getMetadataPluginInfo()`           | `git show "$MB:…"` or compiled `dist/**/*.js` literals |
| Parser output shape (webview payload)                                                          | `src/plugins/<id>/types/*.ts` (exported from `src/index.ts`)                 | tarball `dist/index.d.ts`                              |
| vibe-edit SelectionGraph                                                                       | `src/plugins/<id>/*SelectionGraph.ts` + `getSelectableNodes()` on the parser | tarball `dist` + git `$MB` for id derivation           |
| core-sdk version constraint                                                                    | `peerDependencies["@salesforce/metadata-core-sdk"]` in `package.json`        | tarball `package/package.json`                         |

Docs of record (the written promise): root `README.md` (`## Supported Metadata Types`, `## API`, `## Package Exports`, `## Creating a New Plugin`) and `CLAUDE.md` (`## Current Plugins`, `## Plugin Contract`, `## UEM`). Read as-is; this skill never edits them.

## The consumer seams (so you don't re-derive them)

- **Host loader — typed.** The host imports `getAllVisualizers()` and the exported Visualizer/Parser classes + data types from `dist/index.d.ts`. Breaks = removing/renaming an export, changing `getAllVisualizers`'s signature or return type, narrowing an exported data type consumed by a host. TS-visible.
- **Plugin registry / config — identity (untyped, string-keyed).** The host keys `pluginSettings` on each plugin's `id`, routes files by `filePatterns`, and must match `id` to the folder name. Breaks = renaming an `id` (silently disables that plugin's feature flag + breaks the `id`↔folder rule), narrowing/removing a `filePattern` (files stop routing to the plugin), or flipping `payloadOnly`. NOT TS-visible — these are literals in method bodies; recover the baseline from git `$MB` or the tarball JS.
- **Webview data payload — typed round-trip.** Each parser's output type (`SchemaERDData`, `AgentScriptData`, `FlowModel`, `PermissionSetData`, `KeyValueTableData`, `IntentFlow`, `UemMetadata`) is serialized to that plugin's UI via the core-sdk envelope. A removed/renamed/narrowed field breaks the UI render (**in-repo** — the UI under `src/plugins/<id>/ui/` is the first consumer) and any external payload consumer. `flowintent` is `payloadOnly: true` — its `IntentFlow` payload is consumed directly by the host with no file, so its shape is a pure contract.
- **vibe-edit SelectionGraph — typed + id-stability.** Parsers that opt into vibe-edit implement `getSelectableNodes(data): SelectableNode[]` (from core-sdk) with **byte-stable deterministic ids** and matching `data-mv-id` stamps in the UI. The vibe-edit write path maps a selected DOM node → `SelectableNode.id` → source. Changing an id-derivation function (`flowRowId`, `structuralId`, `flattenToSelectableNodes`, etc.) breaks that mapping even though the type is unchanged — a **semantic** break. Only plugins with a `*SelectionGraph.ts` / `getSelectableNodes` participate.
- **core-sdk peerDependency — install constraint.** `@salesforce/metadata-core-sdk` is a caret `peerDependency`. Raising the floor (e.g. `^1.7.0` → `^1.9.0`) or narrowing the range forces hosts on an older core-sdk to upgrade — a consumer-facing install break.

## Seam symbols → file (watch-list → location)

- **Entry point** — `getAllVisualizers`, re-exports: `src/index.ts`.
- **Plugin identity** — `getMetadataPluginInfo()` in `src/plugins/<id>/<Name>Visualizer.ts`. Current ids & patterns:
  - `agent` → `['.agent']` — `src/plugins/agent/AgentVisualizer.ts`
  - `flexipage` → `['.flexipage-meta.xml']` — `src/plugins/flexipage/FlexipageVisualizer.ts` (UEM-based)
  - `flow` → `['.flow-meta.xml']` — `src/plugins/flow/FlowVisualizer.ts`
  - `schema` → `['.object-meta.xml', '.field-meta.xml']` — `src/plugins/schema/SchemaVisualizer.ts`
  - `permissionset` → `['.permissionset-meta.xml', '.permissionset']` — `src/plugins/permissionset/PermissionSetVisualizer.ts`
  - `keyvaluetable` → 26 suffixes (`.md-meta.xml`, `.customPermission-meta.xml`, `.remoteSite-meta.xml`, `.profile-meta.xml`, ... — full list in the file) — `src/plugins/keyvaluetable/KeyValueTableVisualizer.ts`
  - `flowintent` → `[]`, `payloadOnly: true`, `canHandle` always `false` — `src/plugins/flowintent/FlowIntentVisualizer.ts`
- **Parser output types** — `src/plugins/<id>/types/`: `FlexipageMetadata`, `SchemaERDData`, `AgentScriptData`, `FlowModel` (`types/FlowData.ts`), `PermissionSetData`, `KeyValueTableData`, `IntentFlow` (`types/index.ts`). UEM shared type: `src/shared/uem/types/`.
- **SelectionGraph** — `src/plugins/flow/flowSelectionGraph.ts`, `src/plugins/agent/agentSelectionGraph.ts`, `src/plugins/schema/schemaSelectionGraph.ts`, `src/plugins/permissionset/permissionsetSelectionGraph.ts`; flexipage via `flattenToSelectableNodes` in `src/shared/utils/uemTreeUtils.ts`. `getSelectableNodes()` lives on each plugin's Parser.
- **UEM base** — `UemBasedVisualizer`, `ITransformer`, `TransformerRegistry`: `src/shared/uem/transformer/`; `UemMetadata`/`UEMFragment`: `src/shared/uem/types/`.
- **Bootstrap data contract** — `runPluginAppWhenReady`, `createPluginApp`, `validateData`: `src/shared/bootstrap/createPluginApp.ts` (the UI side of the webview payload seam).

## Baseline & build (quick reference)

- Baseline = last **published** npm release only, fetched in a temp dir outside the repo from `https://registry.npmjs.org/`: `npm view "$PKG" version`, then `npm pack "$PKG@<semver>" --ignore-scripts`, extract, read `package/dist/index.d.ts` + `package/package.json`. Never pack local code, a path, or a git/GitHub source (even merged to `main`). No published semver version, or fetch fails → SKIP the structural diff (don't pack). Full guarded snippet: SKILL.md Step 3.
- Head surface = source at `HEAD`: `src/index.ts` (+ re-exports), each Visualizer's `getMetadataPluginInfo()`, `package.json` `peerDependencies`. Never build; don't trust local `dist/`.
- Identity baseline (not in `.d.ts`): grep the tarball's compiled `dist/**/*.js`, or `git show "$MB:src/plugins/<id>/<Name>Visualizer.ts"` where `MB="$(git merge-base HEAD main)"`.
- In-repo consumer check: static only — `rg` the changed symbols/fields in `src/plugins/<id>/ui`, `src/shared`, and the plugin dir, and read each hit against the new shape. Read the installed core-sdk contract (`node_modules/@salesforce/metadata-core-sdk/dist/*.d.ts`) to check Visualizer/Parser fit. No `npm run typecheck`, no build.

## Maintenance

When a plugin is added/removed/renamed, or a new cross-boundary export, data type, SelectionGraph id scheme, or subpath is introduced, update the tables above in the same PR — run `update-documentation`, or edit by hand. `breaking-change-analysis` only reports the gap as a follow-up; it never edits this file. This map is only as fast as it is current.
