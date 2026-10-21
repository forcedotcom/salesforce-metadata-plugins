---
name: plugin-review
description: Analyze plugin implementations for compliance with Metadata Visualizer framework contracts, onboarding guidelines, and TypeScript best practices. Invoke with a plugin name to review a specific plugin, or without arguments to review all plugins.
---

# Plugin Review Skill

Review plugin implementations in `src/plugins/` for compliance with the Metadata Visualizer framework contracts, onboarding guidelines, and TypeScript best practices from the Salesforce Extension Pack (salesforcedx-vscode).

## Arguments

- `$ARGUMENTS` — Optional plugin name (e.g., `flexipage`, `schema`). If omitted, review ALL plugins under `src/plugins/`.

## Workflow

### Step 1: Identify Target Plugins and Plugin Type

```bash
# If $ARGUMENTS is provided, validate the plugin folder exists
ls src/plugins/$ARGUMENTS 2>/dev/null

# If $ARGUMENTS is empty, list all plugin folders
ls src/plugins/
```

For each target plugin, **first determine its type**:

- **UEM-based plugin** — Visualizer extends `UemBasedVisualizer` from `src/shared/uem/transformer/UemBasedVisualizer.ts`. These plugins also have a `transformer/` directory and implement `ITransformer`. Their UI delegates to the shared `UEMVisualization` component in `src/shared/uem/ui/`.
- **Direct implementation plugin** — Visualizer directly implements `IVisualizationPlugin` from `@salesforce/metadata-core-sdk`. These plugins have their own custom UI components.

Check the Visualizer file for `extends UemBasedVisualizer` to determine the type. This distinction affects several checks below (directory structure, UI compliance, contract compliance).

For each target plugin, run ALL checks below and produce a compliance report.

### Step 2: Directory Structure Check

**For direct implementation plugins**, every plugin MUST have this structure:

```
src/plugins/<pluginId>/
  __tests__/
    <PluginId>Parser.test.ts
  types/
    <PluginId>Metadata.ts
  <PluginId>Parser.ts
  <PluginId>Visualizer.ts
  ui/
    components/
      <PluginId>Visualization/
        <PluginId>Visualization.tsx
        <PluginId>Visualization.css
    index.html
    main.tsx
```

**For UEM-based plugins**, the structure differs — they delegate UI rendering to the shared `UEMVisualization` component and add a `transformer/` directory:

```
src/plugins/<pluginId>/
  __tests__/
    <PluginId>Parser.test.ts
    <PluginId>ToUemTransformer.test.ts    # Transformer tests
  types/
    <PluginId>Metadata.ts
  transformer/
    <PluginId>ToUemTransformer.ts          # ITransformer implementation
    <PluginId>TransformerUtils.ts           # Optional transformer utilities
  <PluginId>Parser.ts
  <PluginId>Visualizer.ts
  ui/
    main.tsx                                # Bootstraps shared UEMVisualization
    index.html
```

UEM-based plugins do NOT need plugin-specific `ui/components/<PluginId>Visualization/` directories — they use the shared `src/shared/uem/ui/components/UEMVisualization/` component instead. This is expected and correct.

**Check:** Verify each required file/directory exists for the appropriate plugin type. Report missing items as errors.

### Step 3: Plugin Contract Compliance (IVisualizationPlugin)

Read the Visualizer file (`<PluginId>Visualizer.ts`) and verify:

**For direct implementation plugins:**

1. **Implements IVisualizationPlugin<T>** — The class must explicitly implement `IVisualizationPlugin` from `@salesforce/metadata-core-sdk`
2. **getMetadataPluginInfo()** returns a `MetadataPluginInfo` object with required fields:
   - `id` (string) — MUST match the plugin folder name exactly
   - `name` (string) — Display name
   - `author` (string) — Team name
   - `filePatterns` (string[]) — File patterns to handle (e.g., `['.object-meta.xml']`)
   - `description?` (string) — Plugin description (optional)
   - `priority?` (number) — Higher values = higher priority, default 0 (optional)
   - `trustedSources?` — Optional CSP declarations for external CDN resources:
     - `scripts?: string[]` — HTTPS URLs for CSP script-src (e.g., `['https://cdn.jsdelivr.net']`)
     - `styles?: string[]` — HTTPS URLs for CSP style-src
     - `connect?: string[]` — HTTPS URLs for CSP connect-src
     - **Security:** Only HTTPS URLs are permitted. Plugins without `trustedSources` get strict CSP with no external access.
3. **parser** property — Must be `readonly` and typed as `IMetadataParser<T>`
4. **canHandle(filePath: string): boolean** — Must be implemented, should use `filePatterns` from metadata
5. **initialize(context: IPlatformContext): Promise<void>** — Must:
   - Create a child logger: `context.logger.createChild(pluginId)`
   - Pass platform context to parser via `setPlatformContext(context)`
6. **dispose?()** — Optional but recommended for cleanup

**For UEM-based plugins:**

1. **Extends `UemBasedVisualizer`** from `src/shared/uem/transformer/UemBasedVisualizer.ts` — which implements `IVisualizationPlugin<UemMetadata>`
2. **Constructor passes `MetadataPluginInfo`** to `super(metadata)` with ALL required fields (same as above — id must match folder name)
3. **`protected readonly transformer`** — Must be an instance of an `ITransformer` implementation
4. **`public readonly parser`** — Must be the plugin's parser instance
5. The base class (`UemBasedVisualizer`) handles `getMetadataPluginInfo()`, `canHandle()`, `initialize()`, and `dispose()` — the plugin does NOT need to re-implement these. Verify they are NOT overridden unless there's a specific reason.
6. The base class's `initialize()` auto-registers the transformer with `transformerRegistry`, creates a child logger, and passes context to the parser. Verify the plugin is NOT duplicating this logic.

**Import check (both types):** Visualizer must import ONLY from:

- `@salesforce/metadata-core-sdk`
- Local plugin files (relative imports)
- `src/shared/` (shared utilities, UEM base classes)

NO imports from:

- `@salesforce/metadata-visualizer-core` (framework) — **enforced by architecture test**
- `salesforce-metadata-visualizer-vscode` (vscode extension) — **enforced by architecture test**
- `fs`, `node:fs` (Node.js file system) — **enforced by architecture test**
- `vscode` module — convention (NOT enforced by test, but required by plugin contract)
- `path`, `node:path` (Node.js path) — convention (NOT enforced by test; use `context.fileSystem` path methods instead)

### Step 4: Parser Contract Compliance (IMetadataParser)

Read the Parser file (`<PluginId>Parser.ts`) and verify:

1. **Implements IMetadataParser<T>** from `@salesforce/metadata-core-sdk`
   - For UEM-based plugins, `T` is `UemMetadata` (from `src/shared/uem/types/UemMetadata.ts`)
   - For direct plugins, `T` is the plugin's own metadata type
2. **parse(filePath: string, versionInfo: VersionInfo): Promise<T>** — Required method that:
   - Checks `this.platformContext` is set (throw if not initialized)
   - Creates a child logger: `this.platformContext.logger.createChild('<PluginId>Parser')`
   - Reads files via `this.platformContext.fileSystem.readFile(filePath)` (NOT Node.js `fs`)
   - Uses `SalesforceXMLParser` from core-sdk for XML parsing
   - Returns properly typed metadata
3. **setPlatformContext?(context: IPlatformContext): void** — Must store the context for use in `parse()`.
4. **validate?(data: T): ValidationResult** — Optional but recommended. Note: `ValidationResult` requires `errors: string[]` and `warnings: string[]` (NOT optional — always provide arrays, even empty `[]`)
5. **getVizDependentFilePaths?(filePath: string): Promise<string[]>** — Optional, for multi-file plugins. Note: return type is `Promise<string[]>` (async), NOT `string[]`
6. **extractMetadataInfo?(data: T): MetadataFileInfo | null** — Optional. Lets the framework reuse parsed data to derive display labels (`MetadataFileInfo`) without a second file read. Called synchronously after `parse()` returns. Both `FlexipageParser` and `SchemaParser` implement this.

**For UEM-based plugins additionally check:**

- Parser should call the transformer's `transform()` method to convert parsed XML into UEM format
- The parser returns `UemMetadata` (with `fragment`, `metadata`, `filePath`, `name` fields)

**Platform-agnostic file operations:** The parser MUST use `context.fileSystem` methods, NOT Node.js. The `IFileSystem` interface provides full path manipulation and file I/O:

File I/O (returns `Result<T>` wrapper — check `.success` before using `.data`):

- `fileSystem.readFile(filePath)` instead of `fs.readFileSync()`
- `fileSystem.writeFile(filePath, content)` instead of `fs.writeFileSync()`
- `fileSystem.exists(filePath)` instead of `fs.existsSync()`
- `fileSystem.findFiles(pattern, maxResults?)` instead of `glob` or `fs.readdirSync()`
- `fileSystem.readDirectory(dirPath)` instead of `fs.readdirSync()`
- `fileSystem.getMetadata(filePath)` for file metadata

Path manipulation (synchronous, replaces Node.js `path` module):

- `fileSystem.basename(filePath, ext?)` instead of `path.basename()`
- `fileSystem.dirname(filePath)` instead of `path.dirname()`
- `fileSystem.join(...segments)` instead of `path.join()`
- `fileSystem.extname(filePath)` instead of `path.extname()`
- `fileSystem.resolve(...segments)` instead of `path.resolve()`
- `fileSystem.relative(from, to)` instead of `path.relative()`
- `fileSystem.parse(filePath)` instead of `path.parse()`
- `fileSystem.isAbsolute(filePath)` instead of `path.isAbsolute()`
- `fileSystem.normalizePath(filePath)` instead of `path.normalize()`
- `fileSystem.separator` instead of `path.sep`
- `fileSystem.getWorkspaceRoot()` instead of `process.cwd()`

**Note:** In transformer utility code where `IPlatformContext` is not available (e.g., pure transformation functions), string operations like `filePath.split('/')` for path extraction are acceptable but should be noted as a minor limitation.

### Step 5: Transformer Compliance (UEM-based plugins only)

If the plugin is UEM-based, read the transformer files under `transformer/` and verify:

1. **Implements `ITransformer<TSource>`** from `src/shared/uem/transformer/ITransformer.ts`
2. **`transform(source, filePath)` method** returns `{ fragment: UEMFragment, metadata: TransformMetadata }`
3. **UEMFragment structure** — Root must have `type: 'block'`, valid `definition`, and proper children hierarchy (`Block | Region | Field`)
4. **TransformMetadata** — Must include `sourceType`, `transformedAt`, `blockCount`
5. **Error handling** — Uses `ErrorBuilder` from core-sdk with appropriate `ErrorCategory`
6. **No Node.js built-in imports** in transformer code

### Step 6: Type Definitions Check

Read `types/<PluginId>Metadata.ts` and verify:

1. **Exports typed interfaces** for the parsed metadata structure
2. **No `any` types** — Use `unknown` and narrow, or define proper interfaces
3. **No type assertions** (`as Foo`, `as unknown as Foo`) — Use type guards instead
4. **Prefer `undefined` over `null`** — Unless external API requires null
5. **Use `readonly` where appropriate** for immutable data
6. **Array type syntax** — Use `type[]` not `Array<type>`

For UEM-based plugins, also check the shared UEM types (`src/shared/uem/types/UemMetadata.ts`) at a lighter level — note any `any` types but mark as shared infrastructure concern, not plugin-specific.

### Step 7: React UI Compliance

Read `ui/main.tsx` and verify the bootstrap pattern:

**Current standard pattern** — all plugins MUST use `runPluginAppWhenReady` from `@shared/bootstrap/createPluginApp`:

1. **Calls `runPluginAppWhenReady<T>({ pluginName, rootClass, render, validateData? })`** — this is the ONLY required call in `main.tsx`. The bootstrap internally:
   - Calls `setupErrorHandlers()` (plugins must NOT call it themselves)
   - Fetches initial data via `getPluginData()` (message-passing to host — NOT a global, NOT polling)
   - Subscribes to real-time data updates via `onDataUpdate()` (automatic — plugins do NOT manually subscribe)
   - Creates and manages the React root lifecycle
   - Wraps rendering in `<React.StrictMode>` and the local `<ErrorBoundary>`
   - Reports errors via `ErrorBuilder` when data is missing or validation fails
2. **Does NOT import platform.css** — The build pipeline injects it automatically

**Plugins must NOT:**

- Declare or read `window.__PLUGIN_DATA__` (obsolete pattern)
- Poll with `setInterval` for data availability
- Manually create `ReactDOM.createRoot` or manage unmount
- Call `setupErrorHandlers()` directly
- Manually subscribe to data updates

**Minimal reference shape for a UEM-based plugin's `main.tsx`:**

```tsx
import UEMVisualization from '../../../shared/uem/ui/components/UEMVisualization/UEMVisualization';
import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';

runPluginAppWhenReady({
  pluginName: 'FlexiPage',
  rootClass: 'flexipage-app',
  render: (data, context) => <UEMVisualization data={data} context={context} />,
});
```

**Minimal reference shape for a direct-implementation plugin's `main.tsx`:**

```tsx
import SchemaVisualization from './components/SchemaVisualization/SchemaVisualization';
import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
import { SchemaERDData } from '../types/SchemaERDData';

runPluginAppWhenReady<SchemaERDData>({
  pluginName: 'Schema',
  rootClass: 'schema-app',
  render: (data, context) => <SchemaVisualization data={data} />,
  validateData: (data) => {
    if (!data.objects || !data.relationships) {
      return 'Schema data structure is missing required properties';
    }
    return null;
  },
});
```

**For UEM-based plugins specifically:**

- `main.tsx` should import and render the shared `UEMVisualization` component from `src/shared/uem/ui/components/UEMVisualization/UEMVisualization`
- Plugin does NOT need its own visualization component

**For direct implementation plugins:**

- `main.tsx` should import and render the plugin's own visualization component from `ui/components/`
- May provide a `validateData` function to fail fast with clear messages

Read UI components (plugin-specific or shared UEM) and verify:

8. **Styles and Themes compliance:**
   - Uses `--mv-*` CSS custom properties (design tokens), NOT hardcoded hex/RGB colors
   - Uses `.mv-*` utility classes for layout, spacing, typography, and components where appropriate
   - Uses Four Pillars semantic accents for metadata categorization:
     - `--mv-accent-data` for persistence (SObjects, Fields, Custom Settings)
     - `--mv-accent-logic` for processing (Apex, Flow, Triggers)
     - `--mv-accent-ui` for presentation (Flexipages, LWC, Layouts)
     - `--mv-accent-system` for configuration (Profiles, Permission Sets)
   - Uses state indicator tokens (`--mv-status-positive`, `--mv-status-negative`, etc.) NOT custom colors
   - For third-party libraries needing resolved colors, uses `resolveTokens()` or `getCSSVariableValue()` from `@salesforce/metadata-core-sdk/design-system`
   - TypeScript token objects imported from `@salesforce/metadata-core-sdk/design-system` when needed in code

9. **No hardcoded colors** — Scan CSS files for hex values (#xxx, #xxxxxx), rgb(), rgba(), hsl(). All should use `var(--mv-*)` tokens instead.

### Step 8: Error Handling Compliance

Scan all plugin files for error handling patterns:

1. **Parser errors** — Must use `ErrorBuilder` from `@salesforce/metadata-core-sdk`:
   ```ts
   // In catch blocks: build and throw (framework catches it)
   const pluginError = ErrorBuilder.fromError(ErrorCategory.Parsing, error, { filePath }).build();
   throw pluginError;
   ```
2. **Transformer errors** (UEM-based plugins) — Same pattern as parser errors
3. **UI errors** — Must use `ErrorBuilder.create().category(...).message(...).send()` for runtime errors
4. **Error categories** — Must use correct `ErrorCategory` enum values:
   - `Parsing` — Invalid XML, malformed metadata
   - `Validation` — Missing required fields, invalid values
   - `Network` — CDN failures, external resource load failures
   - `Rendering` — React/diagram render failures
   - `Timeout` — Operations exceeding time limits
   - `Permission` — File system access errors
   - `Configuration` — Invalid plugin/framework configuration
   - `Runtime` — Generic/uncaught errors
   - `Dependency` — Parent or related file not found
5. **No custom error UI** — The framework owns the error panel. Plugins report errors, framework displays them. Minor inline fallback HTML alongside `ErrorBuilder.send()` is acceptable as a warning.
6. **ErrorBoundary** — React components should be wrapped in `ErrorBoundary`
7. **`isPluginError` guard** — Parser catch blocks should use `isPluginError()` from `src/shared/utils/isPluginError.ts` to avoid re-wrapping errors that already have a valid `ErrorCategory`. If the caught error is already a plugin error, re-throw it as-is rather than wrapping in a new `ErrorBuilder`.
8. **`matchesFilePattern` for `canHandle()`** — Direct-implementation plugins should use `matchesFilePattern()` from `src/shared/utils/patternMatcher.ts` in their `canHandle()` implementation (see `SchemaVisualizer`). UEM-based plugins get this from the base class automatically.

### Step 9: Logging & Telemetry Compliance

1. **Logging in parser/visualizer code (server-side):**
   - Uses `context.logger.createChild(pluginId)` for child loggers
   - Uses appropriate log levels: `info`, `debug`, `warn`, `error`, `success`
   - Does NOT use `console.log`, `console.error`, etc. directly — this is an ERROR

2. **Logging in UI code (webview - `ui/` directory):**
   - `console.*` is currently the only logging mechanism available in webview context (there is no `context.logger` in the webview). Using `console.warn`/`console.error` in `ui/main.tsx` is acceptable as a **WARNING** (not an error), but should be minimized.
   - Prefer using `ErrorBuilder.send()` for error reporting over `console.error` where possible.

3. **Telemetry:**
   - Sets up telemetry via `context.telemetry.createChild({ component: '<PluginId>Parser' })` — only in classes that actually send events
   - Only creates telemetry children in classes that actually call `sendEvent()`, `sendException()`, or `withSpan()` (no unused children)
   - Uses `withSpan()` for async operation timing (preferred over `startSpan()`)
   - Does NOT duplicate framework-auto-tracked events (parse failures, visualization timing, plugin load)
   - Only sends custom telemetry for plugin-specific operations not covered by framework
   - If a plugin has no plugin-specific telemetry needs beyond what the framework auto-tracks, having no telemetry setup is acceptable (mark as INFO, not warning)

4. **PII guidelines:**
   - No full file paths in telemetry properties — use `fileSystem.basename()` or `path.basename()` only
   - No usernames, email addresses, org identifiers in telemetry
   - No file contents or raw user data in telemetry
   - Properties must be low-cardinality, non-identifying strings
   - Logging (`logger.*` / `console.*`) CAN include full paths (local only); telemetry (`sendEvent`, `sendException`) MUST NOT

### Step 10: Module & Import Conventions

1. **ESM-style imports** — All imports in `.ts` files must use `.js` extensions:
   ```ts
   // Correct
   import { MyType } from './types/MyTypeMetadata.js';
   // Wrong
   import { MyType } from './types/MyTypeMetadata';
   ```
   **Exception:** `.tsx` files (React UI code) may omit `.js` extensions for local imports — this is handled by the Vite bundler at build time.
2. **ESM modules only** — Use `import`/`export`, NOT `require()`/`module.exports`
3. **Minimal barrel files** — `src/index.ts` is a barrel (the package's public entry point) and that's expected. Do not create gratuitous `index.ts` re-export files inside plugin directories. Barrels are acceptable only at package boundaries.
4. **Named exports only** — No `export *`, name exports explicitly
5. **Import sources** — Only import from:
   - `@salesforce/metadata-core-sdk` (peer dependency)
   - Local plugin files (relative imports)
   - `src/shared/` (shared utilities, UEM infrastructure)
   - React/standard libraries for UI code

### Step 11: TypeScript Best Practices (from salesforcedx-vscode)

Scan ALL TypeScript files in the plugin for these anti-patterns:

1. **No `any` type** — Use `unknown` and type narrowing. Exception: JSON.parse with subsequent schema validation.
2. **No type assertions** — Avoid `as Foo` or `as unknown as Foo`. Use type guards. Acceptable exceptions:
   - Mocks in test files (`as jest.Mock`, `as unknown as jest.Mocked<T>`)
   - Post-XML-parse casting (e.g., `as SalesforceFlexipage` after `SalesforceXMLParser.parse()`) — acceptable since XML parsing output is untyped
   - `(this.parser as unknown as { setPlatformContext?(ctx: IPlatformContext): void }).setPlatformContext?.(context)` in the shared `UemBasedVisualizer` base class — this is a shared infrastructure pattern, not a plugin issue
3. **Prefer `undefined` over `null`** — Unless external API requires null.
4. **Prefer `undefined` over empty string** for absence of value.
5. **No enums or namespaces** — Use string union types instead. Exception: interfaces from external packages.
6. **Prefer functions over classes** — Classes only when implementing framework interfaces (`IVisualizationPlugin`, `IMetadataParser`, `ITransformer`) or managing persistent state. Plugin visualizers and parsers as classes is expected and correct.
7. **Prefer map/filter over loops/conditionals** for data transformations.
8. **Avoid mutation** — Prefer immutable patterns, use `readonly` where possible.
9. **No floating promises** — Always `await` or handle promises.
10. **Use nullish coalescing** (`??`) over logical OR (`||`) for null/undefined checks.
11. **Use optional chaining** (`?.`) for safe property access.
12. **File naming** — `.ts` files should be camelCase (exception: React components in `.tsx` can be PascalCase, and plugin class files like `FlexipageParser.ts` use PascalCase by convention in this repo).
13. **Explicit member accessibility** — Use `public`, `private`, `protected` on class members.
14. **Array type** — Use `type[]` not `Array<type>`.
15. **No runtime errors for developer mistakes** — Use types to ensure exhaustive switch/case.
16. **Prefer `Object.groupBy`/`Map.groupBy`** over older grouping patterns.

### Step 12: Registration Check

Read `src/index.ts` and verify:

1. **Plugin is imported** — `import { <PluginId>Visualizer } from './plugins/<pluginId>/<PluginId>Visualizer.js'`
2. **Plugin is exported** — `export { <PluginId>Visualizer } from './plugins/<pluginId>/<PluginId>Visualizer.js'`
3. **Plugin is instantiated** in `getAllVisualizers()` — `new <PluginId>Visualizer()` in the returned array
4. **Feature flag filtering** — Plugin automatically supports `pluginSettings['<pluginId>'] === false` filtering (bare plugin id, no `.enabled` suffix — no manual mapping needed, just ensure unique `id`)

### Step 13: Testing Check

1. **Parser unit tests exist** at `src/plugins/<pluginId>/__tests__/<PluginId>Parser.test.ts`
2. **Transformer unit tests exist** (UEM-based plugins only) at `src/plugins/<pluginId>/__tests__/<PluginId>ToUemTransformer.test.ts`
3. **Tests use Jest** with `jest.mock()` for Visualizer/Parser classes
4. **Tests mock platform context** — No real file system calls
5. **VS Code e2e case exists** (file plugins): `platforms/e2e/shared/cases/<pluginId>.ts`, listed in `RENDER_CASES` in `platforms/e2e/electron/support/cases.ts`, so `render.e2e.ts` covers it. A payload-only plugin (no file pattern) instead needs a `PAYLOAD_CASES` entry in `platforms/e2e/electron/support/payload.ts`: a payload fixture under `platforms/e2e/shared/payloads/` that passes the plugin's real parser, and a shared assertion in `platforms/e2e/shared/assertions/`
6. **Case structure:**
   - Exports `<pluginId>Case` with `as const satisfies RenderCase`
   - `fixture` exists in `platforms/e2e/shared/test-data/sfdx-project/force-app/main/default/` (the plugin's folder, see `shared/test-data/fixtures.ts`)
   - `success` and `anchor` selectors match the built UI

### Step 13b: Web E2E Coverage (Playwright)

Every plugin with a `ui/main.tsx` MUST ship a web e2e spec (see `.claude/skills/web-e2e/SKILL.md`). Tests are tagged; the coverage script derives what each plugin must cover from its source and compares against the tags Playwright collects. It needs no build or browser.

```bash
npm run test:e2e:web:coverage -- --json
```

Take the plugin's row from `plugins[]`. Do NOT re-derive the requirements by hand — the script is the source of truth:

| Tag          | Required when                                                  | Missing → |
| ------------ | -------------------------------------------------------------- | --------- |
| `@render`    | always                                                         | ERROR     |
| `@bootstrap` | always                                                         | ERROR     |
| `@update`    | always                                                         | ERROR     |
| `@guard`     | `ui/main.tsx` passes `validateData` to `runPluginAppWhenReady` | ERROR     |
| `@vibe-edit` | the plugin's non-UI source defines `getSelectableNodes`        | ERROR     |

`n/a` means not required — report as N/A, not a gap. `spec: false` (no `specs/<pluginId>.e2e.ts`) → ERROR: incomplete PR per the repo rule.

Then read `platforms/e2e/playwright/specs/<pluginId>.e2e.ts` and spot-check quality (each miss is a WARNING):

1. **Real parse** — file-based plugins build the render payload with `buildPayload(pluginId)`, not a hand-written JSON. Payload-only plugins (like flowintent) use a committed `shared/payloads/<pluginId>.valid.json`.
2. **Fixtures present** — metadata under `platforms/e2e/shared/test-data/sfdx-project/force-app/main/default/` and wired in `playwright/setup/build-payload.ts` and `shared/test-data/fixtures.ts` (file-based); `shared/payloads/<pluginId>.invalid.json` when `@guard` is required, and it actually trips `validateData`.
3. **Meaningful render asserts** — asserts on parsed content (counts, labels from the fixture), not just "root is visible".
4. **Guard asserts both sides** — `expectErrorBlock(...)` with the validator message AND the success selector has count 0.
5. **Shared suites** — the spec calls `bootstrapSuite` / `liveUpdateSuite` (and `vibeEditSuite` with selectable nodes) from `specs/suites.ts`, with a `crash` case that throws inside the ErrorBoundary.
6. **Shared helpers** — uses `openPlugin` / `expectErrorBlock` / `expectSent` from `specs/support.ts`; does not re-implement the mock host or selection logic.
7. **Boot check** — every render test asserts no `BRIDGE_ERROR` in console errors.

### Step 14: License Header Check

All source files (.ts, .tsx) MUST have the BSD 3-Clause license header at the top.

### Step 15: Extension Size Impact

1. **Check for heavy dependencies** — Scan the plugin for third-party library imports
2. **Flag large dependencies** — Any dependency that could add MBs to the extension size is a red flag
3. **CDN vs bundled** — For large libraries (e.g., Mermaid), check if they're loaded via CDN rather than bundled

### Step 16: Shared Dependency Analysis (UEM-based plugins)

For UEM-based plugins, perform a **lighter-level review** of the shared UEM infrastructure they depend on. This is NOT a full review of shared code (that's the framework team's responsibility), but a check that the shared code the plugin relies on follows key guidelines:

1. **Read `src/shared/uem/ui/components/UEMVisualization/UEMVisualization.css`** — Verify it uses `--mv-*` design tokens (no hardcoded colors). Note any issues as "Shared Infrastructure" findings.
2. **Read `src/shared/uem/ui/components/UEMVisualization/UEMVisualization.tsx`** — Check for `any` types, proper React patterns.
3. **Read `src/shared/uem/types/UemMetadata.ts`** — Note any `any` types in shared type definitions.
4. **Read `src/shared/uem/transformer/UemBasedVisualizer.ts`** — Note the `(this.parser as unknown as { setPlatformContext?(ctx: IPlatformContext): void }).setPlatformContext?.(context)` pattern — this is a shared infrastructure workaround (uses `as unknown as` with optional chaining, not `as any`).

Report shared infrastructure findings in a separate **"Shared Infrastructure Notes"** section. These are informational for the framework team, not blocking issues for the plugin team.

## Output

### Save to File

After generating the report, ALWAYS save it to a file:

```
plugin-reviews/<pluginId>-review.md
```

Create the `plugin-reviews/` directory if it doesn't exist. If reviewing all plugins, create one file per plugin.

### Report Format

For each plugin reviewed, produce a report:

```markdown
## Plugin Review: <pluginId>

### Summary

- Plugin Type: Direct Implementation / UEM-based (extends UemBasedVisualizer)
- Overall Status: PASS / FAIL / NEEDS ATTENTION
- Issues Found: X errors, Y warnings, Z info

### Directory Structure

- [PASS/FAIL] Required files present (for <plugin type>)
  - Missing: <list any missing files>

### Contract Compliance

- [PASS/FAIL] IVisualizationPlugin implementation (direct) / UemBasedVisualizer extension (UEM-based)
  - <details of any issues>
- [PASS/FAIL] IMetadataParser implementation
  - <details of any issues>
- [PASS/FAIL] Plugin ID matches folder name
- [PASS/FAIL/N/A] ITransformer implementation (UEM-based only)

### Platform Agnosticism

- [PASS/FAIL] No Node.js fs/node:fs imports (architecture-test enforced)
- [PASS/FAIL] No framework/extension imports (architecture-test enforced)
- [PASS/FAIL] Uses context.fileSystem abstraction (no path/node:path — convention)
- [PASS/FAIL] No vscode imports in plugin source (convention)

### UI & Theming

- [PASS/FAIL] Uses runPluginAppWhenReady bootstrap (no manual root/polling/setupErrorHandlers)
- [PASS/FAIL] Uses --mv-\* design tokens (no hardcoded colors)
- [PASS/FAIL] Uses Four Pillars semantic accents where applicable
- [PASS/FAIL] Uses .mv-\* utility classes

### Error Handling

- [PASS/FAIL] Uses ErrorBuilder from core-sdk
- [PASS/FAIL] Correct ErrorCategory usage
- [PASS/WARN] Minimal custom error UI (if any)

### Logging & Telemetry

- [PASS/FAIL] Parser/Visualizer: Uses child loggers (no console.\*)
- [PASS/WARN] UI (webview): console.\* usage (acceptable, minimize)
- [PASS/INFO] Telemetry setup (or framework auto-tracking sufficient)
- [PASS/FAIL] No PII in telemetry

### TypeScript Quality

- [PASS/FAIL] No `any` types (exceptions noted)
- [PASS/FAIL] No type assertions (exceptions noted)
- [PASS/FAIL] No `null` (uses `undefined`)
- [PASS/FAIL] No enums/namespaces
- [PASS/FAIL] ESM imports with .js extensions (.ts files)
- [PASS/FAIL] Named exports (no export \*)
- [PASS/FAIL] No floating promises
- [PASS/FAIL] Uses nullish coalescing (??) and optional chaining (?.)

### Registration

- [PASS/FAIL] Registered in src/index.ts
- [PASS/FAIL] Exported from src/index.ts
- [PASS/FAIL] Feature flag support

### Testing

- [PASS/FAIL] Parser unit tests exist
- [PASS/FAIL/N/A] Transformer unit tests exist (UEM-based only)
- [PASS/FAIL] E2E tests exist
- [PASS/FAIL] Test data files present

### Web E2E Coverage

| spec  | @render | @bootstrap | @update | @guard  | @vibe-edit |
| ----- | ------- | ---------- | ------- | ------- | ---------- |
| ✅/❌ | ✅/❌   | ✅/❌      | ✅/❌   | ✅/❌/— | ✅/❌/—    |

- [PASS/FAIL] All required checks covered (from `npm run test:e2e:web:coverage`)
- [PASS/WARN] Spec quality spot-check (real parse, fixtures, meaningful asserts, shared helpers)
  - <details of any warnings>

### License

- [PASS/FAIL] BSD 3-Clause header on all source files

### Extension Size

- [PASS/WARN] Third-party dependency assessment
  - <list any flagged dependencies>

### Shared Infrastructure Notes (UEM-based plugins only)

Issues found in shared code that the plugin depends on. These are informational for the framework team:

- <findings in shared UEM types, components, base classes>

### Detailed Findings

1. [ERROR/WARNING/INFO] <description with file:line reference>
2. ...
```

At the end, provide a **Sign-Off Readiness** summary mapping to the official checklist:

| #   | Checklist Item                 | Status       | Notes                               |
| --- | ------------------------------ | ------------ | ----------------------------------- |
| 1   | Plugin Visualization UX Review | MANUAL CHECK | Requires framework team review      |
| 2   | Security Review                | PASS/FAIL    | 3PP library assessment              |
| 3   | Telemetry                      | PASS/FAIL    | Based on telemetry check above      |
| 4   | Error Handling                 | PASS/FAIL    | Based on error handling check above |
| 5   | Styles and Themes              | PASS/FAIL    | Based on UI theming check above     |
| 6   | Extension Size                 | PASS/WARN    | Based on dependency assessment      |
| 7   | Best Practices                 | PASS/FAIL    | Based on TypeScript quality check   |
| 8   | Manual Testing                 | MANUAL CHECK | Plugin team responsibility          |
| 9   | Performance Testing            | MANUAL CHECK | Requires performance team           |
| 10  | E2E Automation                 | PASS/FAIL    | VS Code E2E + web e2e coverage      |
| 11  | Feature Flag                   | PASS/FAIL    | Based on registration check above   |
