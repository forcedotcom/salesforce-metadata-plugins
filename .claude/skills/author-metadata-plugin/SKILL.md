---
name: author-metadata-plugin
description: Step-by-step guide to author a new metadata visualization plugin in the salesforce-metadata-plugins repo. Use when adding a new plugin (a visualizer for a Salesforce metadata type) or scaffolding the Visualizer/Parser/types/UI files that implement IVisualizationPlugin. Targets the repo at salesforce-metadata-plugins/.
---

# Author a Metadata Visualizer Plugin

Guide for adding a new visualization plugin to the **`salesforce-metadata-plugins`** repo. Each plugin parses one or more Salesforce metadata file types and renders them as an interactive React visualization inside the VS Code extension (or web host).

**Applies to:** the repository whose `package.json` name is `@salesforce/metadata-plugins`. If you are not in that repo, this skill does not apply. Read the repo's `CLAUDE.md` first — it is the source of truth; this skill is the actionable how-to on top of it.

## Step 0 — Choose the plugin type

There are two patterns. Pick one before scaffolding:

- **UEM-based** — Use when the metadata maps naturally to a hierarchical UI (regions → components → fields). The Visualizer `extends UemBasedVisualizer`, you write an `ITransformer` that converts source XML into a UEM tree, and the UI reuses the shared `UEMVisualization` component. **Canonical example: `src/plugins/flexipage/`.**
- **Direct implementation** — Use when you need custom visualization logic (graphs, ERDs, flow diagrams). The Visualizer `implements IVisualizationPlugin<TData>` directly, and you write your own React components. **Canonical examples: `src/plugins/schema/` (ERD via React Flow + dagre) and `src/plugins/agent/`.**

When unsure, open `flexipage/FlexipageVisualizer.ts` and `schema/SchemaVisualizer.ts` side by side and match whichever resembles your metadata.

Use a lowercase plugin `id` (e.g. `permissionset`). It **must equal the folder name** under `src/plugins/`. Below, `<id>` is that id and `<Id>` is its PascalCase form.

## Step 1 — Scaffold the directory

This is the structure the `/plugin-review` skill enforces.

**Direct implementation:**

```
src/plugins/<id>/
  __tests__/
    <Id>Parser.test.ts
    <Id>Visualizer.test.ts
  types/
    <Id>Data.ts            # the parsed-metadata type, e.g. SchemaERDData.ts
  <Id>Parser.ts            # IMetadataParser<TData>
  <Id>Visualizer.ts        # implements IVisualizationPlugin<TData>
  ui/
    components/
      <Id>Visualization/
        <Id>Visualization.tsx
        <Id>Visualization.css
    index.html
    main.tsx
```

**UEM-based** — same, but the UI delegates to the shared `UEMVisualization` and you add a `transformer/`:

```
src/plugins/<id>/
  __tests__/
    <Id>Parser.test.ts
    <Id>Visualizer.test.ts
    <Id>ToUemTransformer.test.ts
  transformer/
    <Id>ToUemTransformer.ts   # implements ITransformer
  types/
    <Id>Metadata.ts
  <Id>Parser.ts               # IMetadataParser<UemMetadata>
  <Id>Visualizer.ts           # extends UemBasedVisualizer
  ui/
    index.html
    main.tsx                  # renders shared UEMVisualization
```

Every `.ts`/`.tsx` file must begin with the BSD-3 license header (see Conventions).

## Step 2 — Implement the Visualizer

**UEM-based** — mirror `src/plugins/flexipage/FlexipageVisualizer.ts`:

```typescript
import { MetadataPluginInfo } from '@salesforce/metadata-core-sdk';
import { UemBasedVisualizer } from '../../shared/uem/transformer/UemBasedVisualizer.js';
import { MyTypeParser } from './MyTypeParser.js';
import { MyTypeToUemTransformer } from './transformer/MyTypeToUemTransformer.js';

export class MyTypeVisualizer extends UemBasedVisualizer {
  protected readonly transformer = new MyTypeToUemTransformer();
  public readonly parser: MyTypeParser;

  constructor() {
    const metadata: MetadataPluginInfo = {
      id: 'mytype', // MUST match the folder name
      name: 'Salesforce MyType Visualizer',
      description: 'Visualize MyType metadata using UEM transformer',
      author: 'MyType Team',
      filePatterns: ['.mytype-meta.xml'],
    };
    super(metadata);
    this.parser = new MyTypeParser(metadata);
  }
}
```

`UemBasedVisualizer` (`src/shared/uem/transformer/UemBasedVisualizer.ts`) handles `getMetadataPluginInfo()`, `canHandle()`, `initialize()`/`dispose()`, and auto-registers your transformer with the `transformerRegistry` for each `filePattern`. You only provide `transformer` and `parser`.

**Direct implementation** — mirror `src/plugins/schema/SchemaVisualizer.ts`:

```typescript
import {
  IVisualizationPlugin, MetadataPluginInfo, IMetadataParser,
  IPlatformContext, ILogger,
} from '@salesforce/metadata-core-sdk';
import { MyTypeData } from './types/MyTypeData.js';
import { MyTypeParser } from './MyTypeParser.js';
import { matchesFilePattern } from '../../shared/utils/patternMatcher.js';

export class MyTypeVisualizer implements IVisualizationPlugin<MyTypeData> {
  private readonly pluginMetadata: MetadataPluginInfo = {
    id: 'mytype',
    name: 'Salesforce MyType Visualizer',
    description: 'Interactive visualization of MyType metadata',
    author: 'MyType Team',
    filePatterns: ['.mytype-meta.xml'],
    priority: 10, // optional; higher wins when multiple plugins canHandle the same file
  };

  readonly parser: IMetadataParser<MyTypeData>;
  private logger?: ILogger;

  constructor() {
    this.parser = new MyTypeParser();
  }

  getMetadataPluginInfo(): MetadataPluginInfo {
    return this.pluginMetadata;
  }

  canHandle(filePath: string): boolean {
    return this.getMetadataPluginInfo().filePatterns.some((pattern: string) =>
      matchesFilePattern(filePath, pattern)
    );
  }

  async initialize(context: IPlatformContext): Promise<void> {
    this.logger = context.logger.createChild(this.getMetadataPluginInfo().id);
    this.logger.info('MyType visualizer initialized');
    (this.parser as unknown as { setPlatformContext?(ctx: IPlatformContext): void })
      .setPlatformContext?.(context);
  }

  dispose?(): void {
    this.logger?.info(`Disposing ${this.getMetadataPluginInfo().name}`);
  }
}
```

`matchesFilePattern` (`src/shared/utils/patternMatcher.ts`) supports `*.ext` (wildcard) and `.ext` (suffix) patterns — always use it in `canHandle`, never hand-roll string matching.

## Step 3 — Implement the Parser

Implement `IMetadataParser<TData>` from `@salesforce/metadata-core-sdk`. Core rules:

- Receive the platform context via a `setPlatformContext(context)` method (the Visualizer calls it in `initialize`).
- **Read files only through `context.fileSystem`** — never import Node `fs` or `path`. This is enforced by `src/__tests__/architecture.test.ts`.
- Parse XML with `SalesforceXMLParser` from core-sdk — do not add an XML library.
- Build errors with `ErrorBuilder` + `ErrorCategory`; preserve an existing plugin error's category using the `isPluginError` guard (`src/shared/utils/isPluginError.ts`).

```typescript
import {
  IMetadataParser, MetadataPluginInfo, IPlatformContext, ILogger,
  ErrorBuilder, ErrorCategory,
} from '@salesforce/metadata-core-sdk';
import { MyTypeData } from './types/MyTypeData.js';
import { isPluginError } from '../../shared/utils/isPluginError.js';

export class MyTypeParser implements IMetadataParser<MyTypeData> {
  private platformContext?: IPlatformContext;
  private logger?: ILogger;

  setPlatformContext(context: IPlatformContext): void {
    this.platformContext = context;
  }

  async parse(filePath: string): Promise<MyTypeData> {
    if (!this.platformContext) {
      throw ErrorBuilder.create()
        .category(ErrorCategory.Configuration)
        .message('Parser not initialized with platform context')
        .build();
    }
    this.logger = this.platformContext.logger.createChild('MyTypeParser');

    try {
      const read = await this.platformContext.fileSystem.readFile(filePath);
      if (!read.success || !read.data) {
        throw ErrorBuilder.create()
          .category(ErrorCategory.Dependency)
          .message(`Failed to read file: ${read.error?.message}`)
          .context({ filePath })
          .build();
      }
      return this.transform(read.data, filePath);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const category = isPluginError(error)
        ? (error as { category: ErrorCategory }).category
        : ErrorCategory.Parsing;
      throw ErrorBuilder.create().category(category).message(message).context({ filePath }).build();
    }
  }

  private transform(xml: string, filePath: string): MyTypeData {
    // Use SalesforceXMLParser from core-sdk, then map to MyTypeData.
    return { /* ... */ } as MyTypeData;
  }
}
```

Verify the exact `IMetadataParser` method signatures (`parse`, optional `validate`, `extractMetadataInfo`) against the installed core-sdk types — read `node_modules/@salesforce/metadata-core-sdk` or `src/plugins/schema/SchemaParser.ts` rather than assuming.

## Step 4 — Define the data type

Put the parsed-metadata interface in `types/<Id>Data.ts` (direct) or `types/<Id>Metadata.ts` (UEM). Export it as `type` and keep it serializable — it crosses the host→webview message boundary as JSON.

## Step 5 (UEM only) — Implement the Transformer

Implement `ITransformer<TSource>` from `src/shared/uem/transformer/ITransformer.ts`. `transform(source, filePath)` returns `{ fragment, metadata }` where `fragment` is a `UEMFragment` tree (`src/shared/uem/types/UemMetadata.ts`). Use `flexipage/transformer/FlexipageToUemTransformer.ts` as the template.

## Step 6 — Build the UI

**Every plugin UI must bootstrap through `runPluginAppWhenReady`** from `@shared/bootstrap/createPluginApp` (file: `src/shared/bootstrap/createPluginApp.tsx`). Do not create a React root or fetch data yourself — the bootstrap fetches initial data, validates it, mounts React, and **auto-subscribes to real-time `PLUGIN_DATA_UPDATE` re-renders**.

`CreatePluginAppOptions<T>`: `pluginName`, `rootClass`, `render: (data, context) => ReactNode`, optional `validateData: (data) => string | null`.

`ui/main.tsx` (direct implementation):

```tsx
import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
import { MyTypeVisualization } from './components/MyTypeVisualization/MyTypeVisualization';
import type { MyTypeData } from '../types/MyTypeData';

runPluginAppWhenReady<MyTypeData>({
  pluginName: 'MyType',
  rootClass: 'mytype-app',
  render: (data, context) => <MyTypeVisualization data={data} context={context} />,
  validateData: (data) => (data?.name ? null : 'MyType data is missing required "name"'),
});
```

`ui/index.html` must contain a root div whose class equals `rootClass`:

```html
<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8" /><title>MyType Visualizer</title></head>
  <body>
    <div id="mytype-app" class="mytype-app"></div>
    <script type="module" src="/main.tsx"></script>
  </body>
</html>
```

UI guidance:

- Use the `@shared` path alias for shared imports (`@shared/...`) — configured in `tsconfig.json` and `vite.config.ts`.
- Style with the design-system `--mv-*` CSS tokens (e.g. `--mv-accent-data`, `--mv-accent-logic`, `--mv-accent-ui`, `--mv-accent-system`) rather than hard-coded colors, so themes apply.
- The bootstrap already wraps content in `ErrorBoundary` (`src/shared/components/ErrorBoundary.tsx`); report runtime errors via `ErrorBuilder...send()`, which posts a `PLUGIN_ERROR` message to the host.
- `.tsx` imports may omit the `.js` extension (Vite bundles them); `.ts` imports must keep `.js` (see Conventions).

## Step 7 — Register the plugin

Edit `src/index.ts`: add the import/export and append a new instance to the `getAllVisualizers()` array. Registration is the only wiring step — there is no separate manifest.

```typescript
import { MyTypeVisualizer } from './plugins/mytype/MyTypeVisualizer.js';
export { MyTypeVisualizer } from './plugins/mytype/MyTypeVisualizer.js';
export { MyTypeParser } from './plugins/mytype/MyTypeParser.js';
export type { MyTypeData } from './plugins/mytype/types/MyTypeData.js';

// inside getAllVisualizers():
const all: IVisualizationPlugin[] = [
  new FlexipageVisualizer(),
  new SchemaVisualizer(),
  new AgentVisualizer(),
  new MyTypeVisualizer(), // ← add here
];
```

Because `getAllVisualizers` filters on `plugin.getMetadataPluginInfo().id`, your plugin is automatically feature-flaggable via `pluginSettings['mytype'] === false` — no extra mapping needed.

## Step 8 — Write tests

Mirror an existing `__tests__/` directory (e.g. `flexipage/__tests__/FlexipageParser.test.ts`):

- Mock `transformerRegistry` and construct a mock `IPlatformContext` (with a mock logger and `fileSystem.readFile`). UEM-based plugins also test the transformer.
- Test files relax `no-explicit-any`, so `as unknown as IPlatformContext` mocks are fine.
- The repo-level `src/__tests__/architecture.test.ts` enforces that plugin source has no `vscode`/Node `fs` imports — run the full suite so it covers your new files.

## Conventions (enforced — do not skip)

- **ESM `.js` extensions** on relative imports in `.ts` files (`./MyTypeParser.js`). `.tsx` files may omit them.
- **BSD-3 license header** at the top of every source file:
  ```
  /**
   * Copyright (c) 2025, Salesforce, Inc.
   * All rights reserved.
   * Licensed under the BSD 3-Clause license.
   * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
   **/
  ```
- **No `any`** in source (ESLint error); strict TS; `===` not `==`; `const`/`let` not `var`.
- **Platform-agnostic:** no `vscode`, no Node `fs`/`path` in plugin source — use `IPlatformContext`.
- **Depend only on `@salesforce/metadata-core-sdk`** — never on the framework or extension packages.
- Prettier: 100 print width, 2-space indent, single quotes, trailing commas (`es5`).
- Commits: conventional commits with a plugin scope, e.g. `feat(mytype): add MyType visualization plugin`. PR title: `W-XXXXXXXX: <description>`; PR body includes `@W-XXXXXXXX@`.

## Verify

```bash
npm run lint          # ESLint
npm run typecheck     # tsc --noEmit
npm run build         # tsc + Vite React UI builds
npm test              # Jest (incl. architecture + index tests)
npm run vs:dev        # launch the extension to see the plugin live
```

Then run the existing **`/plugin-review`** skill against your plugin (`/plugin-review mytype`) to self-check contract/structure compliance before opening a PR. Re-read `CLAUDE.md` for the bootstrap, UEM, and release details.
