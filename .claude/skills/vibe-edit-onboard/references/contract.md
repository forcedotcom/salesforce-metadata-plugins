# Vibe-Edit core-sdk contract (pinned)

Exact `@salesforce/metadata-core-sdk` API surface a plugin codes against, for when the `schema`/`agent` reference implementations aren't in the current checkout. Verified against core-sdk ≥ 1.5.0. If the live reference plugins exist, prefer reading them — code wins over this doc.

## Import map (the two-subpath split)

```ts
// MAIN barrel — react-free, Node-safe. Parser + SelectionGraph module + vite.config helpers.
import { structuralId, sfdxPath, hashString, type SelectableNode, type SfdxPathInput }
  from '@salesforce/metadata-core-sdk';

// /vibe-edit subpath — React UI, BROWSER/BUNDLER ONLY (transitively imports .css). Canvas component only.
import { useVibeEdit, isVibeEditAvailable, VibeEditPanel, MarqueeSelection }
  from '@salesforce/metadata-core-sdk/vibe-edit';

// /constants subpath — Node-safe constants for vite.config.ts (NOT the barrel, which now pulls in .css)
import { PLUGINS_DIR, PLUGINS_DIST_DIR, REACT_UI_DIR_NAME }
  from '@salesforce/metadata-core-sdk/constants';
```

## `SelectableNode` (contracts/types/SelectableNode.ts)

```ts
interface SelectableNode {
  id: string;                            // REQUIRED. Stable, deterministic. Rendered as data-mv-id. The selection key.
  type: string;                          // REQUIRED. Element kind: 'object'|'field'|'region'|'component'|'heading'|… (plugin-defined). → SpatialContext.elementType & data-mv-type
  apiName: string;                       // REQUIRED. Human identifier surfaced to the agent. → SpatialContext.apiName
  parentId?: string;                     // OPTIONAL. Containing node's id. Engine resolves it to parent.apiName for the agent.
  attributes?: Record<string, unknown>;  // OPTIONAL. Salient extras (dataType, label, …). Copied to SpatialContext only when non-empty.
  filePath?: string;                     // OPTIONAL. Metadata file. Prefer sfdxPath(); leave unset for non-file nodes.
}
```

## `SfdxPathInput` + `sfdxPath(input) → string | undefined`

```ts
interface SfdxPathInput {
  type: string;             // node kind — drives which SFDX file
  apiName: string;          // node's own api name
  parentApiName?: string;   // parent object's api name (for fields)
  decomposed?: boolean;     // true = field has its own .field-meta.xml; false/absent = inherits object's .object-meta.xml
  objectsRoot?: string;     // objects tree root. Default: 'objects'
}
```

Rules:
- `type:'object'` → `<objectsRoot>/<apiName>/<apiName>.object-meta.xml`
- `type:'field'`, `decomposed:true` → `<objectsRoot>/<parentApiName>/fields/<apiName>.field-meta.xml`
- `type:'field'`, inline → parent object's `.object-meta.xml`
- any other type / insufficient info → `undefined` (set `filePath` yourself or leave unset)

## Deterministic ids

```ts
hashString(input: string): string                                      // pure, deterministic, environment-independent hash → short hex string. No crypto dep.
structuralId(parentId: string, type: string, apiName: string, index = 0): string
//   → an opaque, deterministic id string derived from (parentId, type, apiName, index).
//   Treat the exact format as opaque; rely only on "same inputs ⇒ same id, both sides."
```

Root nodes pass `parentId = ''`. Children pass the parent's id. Same inputs → same id at parse-time (host, DOM-less) and render-time (iframe) — that byte-identity is the whole point.

If the plugin's host graph already has stable unique ids, reuse them verbatim as `SelectableNode.id` instead of calling `structuralId`.

## Parser hook (contracts/core/IMetadataParser.ts)

```ts
getSelectableNodes?(data: TData): SelectableNode[];   // optional, opt-in. Absent ⇒ plugin degrades to a plain diagram.
```

The framework calls it once per visualize, error-isolates it (throw ⇒ warn + undefined, viz still renders), and forwards the array on `PLUGIN_DATA_RESPONSE` / `PLUGIN_DATA_UPDATE`. The plugin does not touch the wire.

## `useVibeEdit` (vibe-edit/ui/useVibeEdit.tsx)

```ts
function useVibeEdit(args: {
  nodes: SelectableNode[];        // pass the HOST-FORWARDED array straight through: selectableNodes ?? []
  fileName?: string;              // file-level fallback for SpatialContext.fileName (nodes lacking filePath)
  options?: UseVibeEditOptions;
}): UseVibeEditResult;

interface UseVibeEditOptions {
  placeholder?: string;                              // prompt textarea placeholder
  selectLabel?: string;                              // toggle label OFF (default 'Select')
  selectingLabel?: string;                           // toggle label ON  (default 'Selecting')
  chipFor?: (ctx: SpatialContext) => VibeEditChip;   // custom chip builder
  onActivate?: (nodeId: string) => void;             // double-click drill-in WITHOUT leaving select-mode (multi-level)
}

interface UseVibeEditResult {
  toggleButton: React.ReactNode;   // mount in a toolbar
  overlay: React.ReactNode;        // mount over the positioned (position:relative) canvas
  panel: React.ReactNode;          // mount once near the canvas
  selectMode: boolean;
  isSelected: (type: string, id: string) => boolean;
}

function isVibeEditAvailable(nodes: SelectableNode[]): boolean;  // nodes.length > 0. Presence of nodes = feature ON.
```

Call `useVibeEdit` unconditionally at the top of the component — it self-gates and returns all-null UI when `nodes` is empty (after all internal hook calls, so hook order stays stable).

## `SpatialContext` (what the agent ultimately receives — produced by the engine, not the plugin)

```ts
interface SpatialContext {
  elementType: string;                 // ← node.type
  apiName: string;                     // ← node.apiName
  parent?: string;                     // ← resolved parentId → parent.apiName
  attributes?: Record<string, unknown>;// ← node.attributes (if non-empty)
  fileName?: string;                   // ← node.filePath basename, else useVibeEdit({fileName}) fallback. "Always available."
  filePath?: string;                   // ← node.filePath
  sourceLocation?: { lineStart: number; lineEnd: number; xpath?: string };  // not populated by the POC
}
```

## Engine behaviors that constrain the projection

- `indexNodes` — `id → node`, **first-wins on duplicate ids** (later collisions dropped from selection).
- `buildContextsFromNodes` — inverts selected items to contexts by pure `Map.get(id)`; **unknown ids skipped**; order preserved. Owned by the hook — the plugin never calls it.
- `nodeToSpatialContext` — parentId→apiName resolution; filePath basename → fileName with file-level fallback.
