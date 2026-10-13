# Writing a Payload-Only Plugin

A **payload-only** plugin never reads a file from disk. The host already holds structured data and pushes it in-memory
to the plugin by id. This guide walks through building one, using a hypothetical **Checklist** plugin as the
example. The reference implementation in this repo is `src/plugins/flowintent/`.

## When to use a payload-only plugin

| Use payload-only when...                                    | Use a file-based plugin when...                  |
| ----------------------------------------------------------- | ------------------------------------------------ |
| The host (e.g. an agent or tool) already assembled the data | The data lives in a metadata file in the project |
| There is no file pattern to match (`*.flow-meta.xml`, etc.) | A file extension identifies the metadata type    |
| The input is JSON/an object, not XML                        | The input is XML parsed by `SalesforceXMLParser` |

## Directory layout

The plugin folder name **must match** the plugin id (`MetadataPluginInfo.id`).

```
src/plugins/checklist/
  ChecklistVisualizer.ts      # IVisualizationPlugin
  ChecklistParser.ts          # IMetadataParser
  types/
    ChecklistData.ts         # payload contract + CHECKLIST_PLUGIN_ID
    validateChecklistData.ts # runtime validator
    index.ts               # barrel
  ui/
    index.html
    main.tsx               # runPluginAppWhenReady entry
    styles.css
    components/
  __tests__/
    ChecklistParser.test.ts
    ChecklistVisualizer.test.ts
```

Every source file needs the BSD 3-Clause license header (enforced by architecture tests). Copy it from any existing
file.

## Step 1: Define the payload contract

Keep the contract in `types/` and export the plugin id from there so the visualizer, parser, and tests share one
constant.

```ts
// types/ChecklistData.ts
export const CHECKLIST_PLUGIN_ID = 'checklist';

export interface ChecklistItem {
  id: string;
  title: string;
  description?: string;
}

export interface ChecklistGroup {
  id: string;
  title: string;
  items: ChecklistItem[];
}

export interface ChecklistData {
  checklistLabel: string;
  groups: ChecklistGroup[];
}

/** Optional: lets the host show a placeholder instead of failing. */
export interface ChecklistEmptyStateData {
  viewState: 'empty';
}

export type ChecklistViewData = ChecklistData | ChecklistEmptyStateData;

export function isChecklistEmptyStateData(v: unknown): v is ChecklistEmptyStateData {
  return (
    typeof v === 'object' && v !== null && (v as { viewState?: unknown }).viewState === 'empty'
  );
}
```

Write a runtime validator too (see `flowintent/types/validateIntentFlow.ts`). The payload is `unknown` at the boundary,
so check structure, id uniqueness, and referential integrity there rather than trusting the caller.

## Step 2: Write the parser

Implement `IMetadataParser<T>`. The real work is in `parseContent`. `parse(filePath)` must exist to satisfy the
interface but should throw, since a file-path call means something was misrouted.

```ts
// ChecklistParser.ts
import {
  IMetadataParser,
  IPlatformContext,
  ILogger,
  ValidationResult,
} from '@salesforce/metadata-core-sdk';
import {
  assertChecklistData,
  isChecklistEmptyStateData,
  type ChecklistViewData,
} from './types/index.js';

export class ChecklistParser implements IMetadataParser<ChecklistViewData> {
  private logger?: ILogger;

  setPlatformContext(context: IPlatformContext): void {
    this.logger = context.logger.createChild('ChecklistParser');
  }

  async parseContent(raw: unknown): Promise<ChecklistViewData> {
    if (isChecklistEmptyStateData(raw)) return { viewState: 'empty' };
    const checklist = assertChecklistData(raw); // throws on invalid input
    return canonicalize(checklist); // copy only known fields
  }

  async parse(_filePath: string): Promise<ChecklistViewData> {
    throw new Error('Checklist is payload-only; invoke via the by-id in-memory path');
  }

  validate(data: ChecklistViewData): ValidationResult {
    // Map your validator's errors onto string[] errors/warnings.
    return { valid: true, errors: [], warnings: [] };
  }
}
```

Recommended practices (all done by `FlowIntentParser`):

- **Canonicalize.** Build a fresh object containing only the fields in your contract. This detaches the result from the
  caller's object and strips unknown fields.
- **Don't leak payload content in errors or telemetry.** Throw a generic message (`'Invalid ChecklistData payload.'`) and
  record only codes and counts. Item titles and descriptions may be sensitive.
- Use `context.telemetry` spans for parse timing if you want metrics.

## Step 3: Write the visualizer

The visualizer declares the plugin to the framework. Three fields make it payload-only:

```ts
// ChecklistVisualizer.ts
export class ChecklistVisualizer implements IVisualizationPlugin<ChecklistViewData> {
  private readonly pluginMetadata: MetadataPluginInfo = {
    id: CHECKLIST_PLUGIN_ID, // must equal the folder name
    name: 'Checklist Visualizer',
    displayName: 'Checklist',
    description: 'View of a Checklist payload (pushed in-memory, not read from disk)',
    author: 'Your Team',
    filePatterns: [], // nothing to match on
    payloadOnly: true, // exempts the plugin from the non-empty filePatterns rule
    defaultEnabled: false,
    priority: 10,
  };

  readonly parser = new ChecklistParser();

  getMetadataPluginInfo() {
    return this.pluginMetadata;
  }

  canHandle(_filePath: string): boolean {
    return false; // never selected by file path
  }

  async initialize(context: IPlatformContext) {
    this.parser.setPlatformContext(context);
  }
}
```

There is no `renderer` property. The framework auto-detects the Vite-built UI under `ui/`.

## Step 4: Build the UI

Use `runPluginAppWhenReady` (required by this repo, never set up a React root manually) and declare
`expectedSourceKind: 'payload'`.

```tsx
// ui/main.tsx
import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
import { ChecklistView } from './components/ChecklistView';
import { isChecklistEmptyStateData, type ChecklistViewData } from '../types';
import './styles.css';

runPluginAppWhenReady<ChecklistViewData, 'payload'>({
  pluginName: 'Checklist',
  rootClass: 'checklist-app',
  expectedSourceKind: 'payload',
  render: (data) => <ChecklistView data={data} />,
  // Applied to the initial payload and to every live update.
  validateData: (data) =>
    isChecklistEmptyStateData(data) || data?.groups?.length ? null : 'Checklist has no groups',
});
```

Notes:

- With `'payload'` as the expected kind, the bootstrap shows an "Unsupported visualization source" error if the host
  ever sends file data. Plugins that should work either way pass an array, e.g. `['file', 'payload']`, and must then
  guard any use of `context.filePath` / `context.fileName` with `context.kind === 'file'`.
- Live updates are automatic. When the host pushes a new payload the bootstrap re-validates and re-renders.
- `ui/index.html` needs a `#root` element carrying your `rootClass`:

```html
<div id="root" class="checklist-app"></div>
<script type="module" src="./main.tsx"></script>
```

- Components must handle the empty state if your contract has one.
- Keep the UI accessible (roles, labels, and not relying on color alone). FlowIntent has an a11y test you can model.

## Step 5: Register the plugin

In `src/index.ts`, import the visualizer, add it to the array returned by `getAllVisualizers()`, and re-export the
visualizer, parser, and public payload type:

```ts
import { ChecklistVisualizer } from './plugins/checklist/ChecklistVisualizer.js';

export { ChecklistVisualizer } from './plugins/checklist/ChecklistVisualizer.js';
export { ChecklistParser } from './plugins/checklist/ChecklistParser.js';
export type { ChecklistData } from './plugins/checklist/types/index.js';

// inside getAllVisualizers():
new ChecklistVisualizer(),
```

Plugins added to the array are automatically filterable through `pluginSettings['checklist'] === false`.

## Step 6: Test

Place tests in `src/plugins/checklist/__tests__/`. At minimum cover:

- **Parser:** valid payload parses; unknown fields are stripped; the result is detached from the input; invalid input
  (duplicate ids, dangling references, wrong types) throws; the empty state passes through; `parse()` throws.
- **Visualizer:** metadata has `id === 'checklist'`, `payloadOnly === true`, `filePatterns` is empty, and `canHandle()`
  returns `false` for any path.
- **Contract:** a sample payload fixture (e.g. `__tests__/sample/sample.checklist.json`) that must always validate.
- **UI:** render with a valid payload and with the empty state.

Then run:

```bash
npm run typecheck
npm run lint
npm test
npm run build   # tsc + Vite UI builds
```

## Constraints checklist

- [ ] Folder name equals `MetadataPluginInfo.id`
- [ ] `filePatterns: []`, `payloadOnly: true`, and `canHandle()` returns `false`
- [ ] `parse(filePath)` throws; `parseContent(raw)` validates and canonicalizes
- [ ] No `fs` or `vscode` imports in plugin source (enforced by architecture tests)
- [ ] Depends only on `@salesforce/metadata-core-sdk`
- [ ] UI uses `runPluginAppWhenReady` with `expectedSourceKind: 'payload'`
- [ ] BSD 3-Clause header on every source file
- [ ] `.js` extensions on TypeScript imports
- [ ] Registered and exported in `src/index.ts`
- [ ] Errors and telemetry contain no payload content
