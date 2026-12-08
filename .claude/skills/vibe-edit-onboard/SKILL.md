---
name: vibe-edit-onboard
description: Onboard a visualizer plugin to the vibe-edit (SelectionGraph) feature — emit SelectableNodes from the parser, stamp data-mv-id on the UI, and mount useVibeEdit. Invoke with a plugin name (e.g. flexipage) to onboard that plugin; without arguments, lists candidates and asks which. Plugin-agnostic: reads the plugin's own data shape and UI and generates the wiring.
---

# Vibe-Edit Onboarding Skill

Onboard any plugin under `src/plugins/` to **vibe-edit** (the SelectionGraph feature) so a user can marquee-select elements in the visualization and hand them to a coding agent for editing.

The whole feature reduces to **three edits the plugin owns**, plus a one-line bootstrap threading that most plugins already have from a prior onboarding:

1. **Emit** — the parser implements `getSelectableNodes(data): SelectableNode[]`, projecting the plugin's bespoke parsed shape into a flat, normalized node list.
2. **Stamp** — each selectable React element renders `data-mv-id={<same deterministic id>}`.
3. **Mount** — the canvas component calls `useVibeEdit({ nodes, fileName?, options? })` and mounts the returned `toggleButton` / `overlay` / `panel`.

Everything else — DOM hit-testing, tagging, the `id → SpatialContext` inversion, chips, the `SUBMIT_EDIT` handoff, and the host wire transport — is owned by `core-sdk` and the framework. **The plugin never inverts nodes and never touches the wire.**

The crux (**C4 determinism**): the id the parser emits and the `data-mv-id` the UI renders must be **byte-identical**, because the engine resolves a selected DOM element back to its node by pure `Map.get(id)`. This skill enforces that by generating a single `<pluginId>SelectionGraph.ts` module with shared id helpers used by BOTH the parser and the components.

## Two invariants that govern every run

These are non-negotiable and are the difference between a clean, mergeable PR and a churny, breakage-prone one. Both reference plugins (`schema`, `agent`) satisfy them; a new onboarding MUST too.

1. **Onboarding is ADDITIVE.** You are adding vibe-edit _on top of_ a working plugin. The plugin's existing parser, types, UI components, and — above all — its **render/derivation logic stays exactly where it is**. A correct onboarding is almost entirely **insertions**: the new `SelectionGraph.ts` module, a thin parser delegate, `data-mv-id` attributes on existing elements, one bootstrap thread, and a test. If your diff is _deleting_ or _relocating_ existing plugin logic (moving files out of `ui/`, gutting a component into a re-export shell, "extracting" a shared helper), **stop — you've taken the wrong path.** The benchmark: the `schema`/`flexipage` onboardings were near-pure-additive edits. Deletions in the double digits are a red flag; hundreds mean you reused UI code you should have re-derived (see invariant 2).

2. **The SelectionGraph's value-import closure stays out of `ui/` and `react`.** `<id>SelectionGraph.ts` projects **directly off the raw parsed data type**. The hard, build-forced rule is that nothing reachable from the parser's static import graph (the SG and everything it value-imports, transitively) may **value-import from the plugin's `ui/` tree** (or `react`). The default way to honor that is to keep the SG **self-contained** — importing only `./types/*` + `@salesforce/metadata-core-sdk`, like `schema`/`agent`. A **pure, non-`ui/`, non-`react` shared helper** at the plugin root (e.g. `objectGrouping.ts`, `sectionKeys.ts`) that BOTH the SG and the panel import is also fine — and is the better choice for **parity-critical** logic (see the trap below), because it makes the parser ids and the stamped `data-mv-id`s share one definition instead of two hand-kept-in-sync copies. What is NEVER fine is reaching into `ui/`. Enforce the boundary with the transitive packaging-guard test (Step 7 / `__tests__/<id>SelectionGraphModuleGraph.test.ts`), which walks the real import closure from the parser and fails on any `ui/` or `react` hop. This is not a style preference — it's forced by the build:
   - The parser _statically imports_ the SelectionGraph, so the SG's entire value-import closure ends up in the host/parser module graph.
   - Vite builds each plugin UI with `emptyOutDir` on `dist/plugins/<id>/ui/`, so **every `ui/` module is wiped from the published package** after `tsc` emits it. A value import of a `ui/` module therefore `ERR_MODULE_NOT_FOUND`s at load and **breaks `getAllVisualizers()` for _every_ plugin** — and `npm run build` still exits 0, so only a dist-load smoke (Step 7) catches it.
   - `react` is a devDependency (bundled into the UI, not a runtime dep), so pulling it into the parser graph fails in a pure-Node host too.

   The trap that violates both invariants at once: reusing the panel's own derivation helper (e.g. `deriveObjectRows`, `toXView`) to "match the DOM 1:1." It feels DRY, but it drags `ui/` into the parser graph — and the only ways to then satisfy invariant 2 are to _relocate_ that helper out of `ui/` (gutting the UI files → the deletions) or leave the build broken. **The right move is to re-derive the projection independently against the raw type inside the SG** (a small, self-contained walk), leaving the UI's copy untouched. Two independent derivations from the same raw input yield the same node set; the acceptance test (Step 7) proves they agree. `schema` and `agent` are self-contained this way — copy that, not the reuse.

## Arguments

- `$ARGUMENTS` — Optional plugin folder name under `src/plugins/` (e.g. `flexipage`, `flow`). If omitted, list all plugins, report which are already onboarded, and ask the user which to onboard.

## Reference implementations (read these first, every run)

Two plugins are already onboarded and are the source of truth for the patterns below. **Always open and read them before generating code** — they may have drifted from this doc, and the live code wins:

- **`schema`** — the canonical **flat, 2-level** reference (object → fields). Files: `src/plugins/schema/schemaSelectionGraph.ts`, `SchemaParser.getSelectableNodes`, `ObjectCard.tsx` / `FieldRow.tsx` (data-mv-id), `ERDCanvas.tsx` (mount), `SchemaVisualization.tsx` + `ui/main.tsx` (threading), `ui/__tests__/schemaSelectionGraph.test.ts`.
- **`agent`** — the **deep multi-level** reference (agent → subagent → action → param), demonstrating nested `parentId` chains, distinct ids for the same name in two places, pure-label "heading" selectables, and the `onActivate` drill-in. Files: `src/plugins/agent/agentSelectionGraph.ts`, `AgentParser.ts`, the `ui/components/*` cards, `ui/main.tsx`.

If neither exists in the current checkout (a fresh branch off an older `main`), fall back to the contract in [references/contract.md](references/contract.md), which pins the exact `core-sdk` API surface.

## Workflow

### Step 0: Preconditions

Confirm the repo can consume vibe-edit at all before editing:

```bash
# core-sdk must be >= 1.5.0 (ships the ./vibe-edit subpath) and react present
node -e "const p=require('./package.json'); console.log('core-sdk:', (p.devDependencies||{})['@salesforce/metadata-core-sdk'] || (p.peerDependencies||{})['@salesforce/metadata-core-sdk']); console.log('react:', (p.devDependencies||{}).react)"

# Confirm the two subpaths resolve from node_modules
node -e "require.resolve('@salesforce/metadata-core-sdk/vibe-edit'); require.resolve('@salesforce/metadata-core-sdk/constants'); console.log('subpaths OK')" 2>&1 || echo "SUBPATH MISSING — bump @salesforce/metadata-core-sdk to >=1.5.0 and npm i"
```

If `@salesforce/metadata-core-sdk/vibe-edit` doesn't resolve, stop and tell the user to bump core-sdk to `^1.5.0` and reinstall — the rest of the skill can't work without it.

### Step 1: Select the plugin and detect its archetype

```bash
# validate / list
[ -n "$ARGUMENTS" ] && ls src/plugins/$ARGUMENTS 2>/dev/null || ls src/plugins/
# is it already onboarded? (idempotency guard)
grep -rl "getSelectableNodes\|useVibeEdit\|data-mv-id" src/plugins/$ARGUMENTS 2>/dev/null
```

If already onboarded, report what's present and switch to **verify/repair** mode (Step 7) instead of regenerating.

Detect the archetype — it changes where the mount goes:

- **Direct React plugin** (e.g. `schema`, `agent`) — has its own `ui/components/` and a canvas component. The mount goes in that canvas. This is the straightforward case.
- **UEM-based plugin** (e.g. `flexipage`) — its `ui/main.tsx` delegates to the **shared** `UEMVisualization` component in `src/shared/uem/ui/`. See **Step 6 (UEM plugins)** — the mount and data-mv-id live in shared UEM components, and the projection walks the `UEMFragment` tree, not a bespoke shape. Confirm with the user before editing shared UEM code, since it affects every UEM plugin.

- **Document / table plugin** (e.g. `keyvaluetable`, `permissionset`) — a **scrolling page** of collapsible sections and tables, not a canvas. Same Emit/Stamp/Mount, but four extra rules apply (see "Document-style plugins" below): the overlay needs a NEW non-scrolling wrapper, row ids must be content-addressed (rows are filtered / paged / lazily mounted), the id-affecting grouping logic must move into a shared PURE module, and nested rows recurse.

**Pre-flight inventory (write this down BEFORE coding — it is the whole design):** a table with one line per selectable kind: `kind | apiName source | parent kind | id formula | React element that gets data-mv-id | is it conditionally/lazily rendered? | can it repeat (needs content key)?`. Every later step is mechanical once this table exists. Rules of thumb for picking kinds: the file/root (1 node), each titled section/card/region, each addressable row/field/param, and nested rows under expandable details. Do NOT emit nodes for pure chrome (headers, chips, search boxes, pagers).

### Document-style plugins (scrolling sections/tables) — extra rules

1. **Shared pure module for parity.** Anything that decides *which* nodes exist or *what scopes them* (visible-entry filter, section keys, grouping order, row identity keys, nested-group splitting) must have ONE copy. Create `src/plugins/<id>/panelModel.ts` (pure: no `react`, no `ui/`), move those helpers there, and have the panel import them back. This is the sanctioned non-additive edit — delete the local copies in the panel and import (a few dozen moved lines, no behavior change). Jest is `node`-env with no DOM tests, so this shared module + the packaging-guard test is how parity is enforced.
2. **Content-addressed row ids, never positional.** Search filters and paging change row indices, and lazily-mounted nested rows may not exist. Key rows by their cell/field signature plus a duplicate counter (`<sig>#<n>`), computed from the **unfiltered** data, and have the panel compute keys on the full array then look up by item (not by filtered index). For filtered lists compute keys once on the full list and map row→key by identity/signature, never `slice` index.
3. **Stamp scope props down.** Row components need the parent scope id (section id / parent row id) to compute their own id. Thread `scopeId` (and `apiName` of the root) as props; for recursive components pass the parent row's id as the child table's scope.
4. **Sections:** add an optional `mvId?: string` prop to the shared `Section` (or equivalent) component that renders `data-mv-id` on its outer element. Stamp the rows' `<tr>`/row root, not cells.
5. **Overlay + scroller:** the page root usually has `overflow:auto` and IS the scroller. The overlay must NOT live inside it (it would scroll away / hit-test the content box). Wrap: `<div style={{position:'relative',height:'100%',overflow:'hidden'}}> {overlay} <div style={{position:'absolute',top:12,right:24,zIndex:25}}>{toggleButton}</div> <main scroller/> {panel} </div>`. Keep `right` ≥ scrollbar width + gutter so the toggle never hides under the scrollbar or a header status chip; verify visually.
6. **Large lists:** unbounded row counts all ride every data push — note the scale in the PR; if the panel pages rows (`usePagedCount`), nodes for not-yet-shown rows are still emitted (the engine ignores nodes with no DOM element).

Then **read the plugin's parsed-data type** (`src/plugins/<id>/types/*.ts`) and its **UI element-rendering components** in full. You cannot write a correct projection without knowing the real field names and the tree shape. Identify:

- What are the user-meaningful, selectable elements? (objects, fields, regions, components, nodes, params…)
- What is each element's stable, human identity (`apiName`)? Prefer an existing unique key; never a random or index-only id.
- What is the parent/child containment? (drives `parentId`)
- Which elements map to a real `.xml` file on disk? (drives `filePath` via `sfdxPath`, else leave unset)
- Which React component renders each element type, and what's its root element to stamp?

### Step 2: Generate `src/plugins/<id>/<id>SelectionGraph.ts`

This one module is the plugin's entire vibe-edit _logic_ contribution: the id helpers + the projection. Both the parser and the UI import from here so ids agree by construction.

Model it on `schemaSelectionGraph.ts`. Rules:

- **BSD 3-Clause header** (copy from any existing source file) and a doc comment explaining it's the plugin's SelectionGraph projection and that it is **self-contained** (invariant 2).
- **Imports ONLY the raw types + core-sdk.** From the plugin: `import type { <DataType>, ... } from './types/<DataType>.js';`. From core-sdk (react-free, `.ts`-safe) — never from `./vibe-edit`:
  ```ts
  import { structuralId, sfdxPath, type SelectableNode } from '@salesforce/metadata-core-sdk';
  ```
  **Do NOT import anything from `../ui/…` as a value** (types are fine — they're erased). If you find yourself wanting to call a `ui/` derivation helper to build the projection, re-implement that walk here against the raw type instead (invariant 2). It's usually 30–60 lines and keeps the plugin additive.
- **One exported id helper per element type**, deterministic via `structuralId(parentId, type, apiName, index?)`:

  ```ts
  export function objectNodeId(apiName: string): string {
    return structuralId('', 'object', apiName); // root: parentId = ''
  }
  export function fieldNodeId(objectApiName: string, fieldApiName: string): string {
    return structuralId(objectNodeId(objectApiName), 'field', fieldApiName); // child: parent id
  }
  ```

  - If the plugin's host graph ALREADY assigns stable unique ids (like `agent`'s `subagent-<name>`), **reuse that id verbatim** as `SelectableNode.id` instead of calling `structuralId` — the determinism requirement is satisfied either way, and reuse is simpler. (See `agent/agentSelectionGraph.ts`.)
  - Use the `index` arg only to disambiguate genuine duplicate siblings sharing the same `(type, apiName)`.
  - The SAME name appearing in two different places needs two DISTINCT ids (see `agent`'s `actionNodeId` vs `reasoningActionNodeId`) — otherwise two DOM elements share a `data-mv-id` and selection is ambiguous.

- **A projection function** `<id>SelectableNodes(data): SelectableNode[]` that walks the parsed data ONCE and returns a flat array. For each node set the fields per the contract:

  | Field        | Required | Source                                                                                                                                                                                                   |
  | ------------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `id`         | ✅       | the id helper above (same fn the UI uses)                                                                                                                                                                |
  | `type`       | ✅       | plugin-defined kind string (`'object'`, `'field'`, `'region'`, `'heading'`, …); also becomes `SpatialContext.elementType` and `data-mv-type`                                                             |
  | `apiName`    | ✅       | the human name the agent sees (`SpatialContext.apiName`)                                                                                                                                                 |
  | `parentId`   | optional | the containing node's `id` (via the parent's id helper); resolved to the parent's `apiName` for the agent                                                                                                |
  | `attributes` | optional | salient extras for the agent (`{ dataType, label, isRelationship, … }`); copied only when non-empty                                                                                                      |
  | `filePath`   | optional | `sfdxPath({ type, apiName, parentApiName?, decomposed?, objectsRoot? })` for objects/fields; leave **unset** for regions/components/headings (`sfdxPath` returns `undefined` for non-object/field kinds) |

  Include any **synthetic** rows the UI renders that aren't in the raw data (e.g. schema's standard `Name` field, or a permission-set object referenced only by a field/tab/record-type) — the node set must match the DOM 1:1. Achieve this by **re-deriving the same grouping rules against the raw type** (mirror the UI's logic in a small self-contained walk), **not** by importing the UI's derivation function — see invariant 2. The acceptance test (Step 7) is what proves the two independent derivations agree.

### Step 3: Wire the parser — `getSelectableNodes`

In `src/plugins/<id>/<Id>Parser.ts`:

- Add `type SelectableNode` to the existing `@salesforce/metadata-core-sdk` import.
- Import the projection: `import { <id>SelectableNodes } from './<id>SelectionGraph.js';` (**`.js` extension** — this is a `.ts` file).
- Add the hook (it's optional on the interface — declare it as a plain method):
  ```ts
  getSelectableNodes(data: <DataType>): SelectableNode[] {
    return <id>SelectableNodes(data);
  }
  ```
  Keep it a thin delegate; all logic lives in the SelectionGraph module so it's unit-testable without the parser. The framework calls this once per visualize, error-isolates it (a throw downgrades to a plain diagram), and forwards the array on `PLUGIN_DATA_RESPONSE` / `PLUGIN_DATA_UPDATE`. **You do not touch the wire or the framework.**

### Step 4: Stamp `data-mv-id` in the UI components

For each selectable element's React component (`.tsx` — omit the `.js` extension on imports here; Vite resolves them):

- Import the matching id helper: `import { fieldNodeId } from '../../../<id>SelectionGraph';`
- Compute and render it on the element's **root** DOM node:
  ```tsx
  const mvId = fieldNodeId(objectApiName, field.apiName);
  return (
    <div className={rowClass} data-mv-id={mvId} /* …existing props… */>
      …
    </div>
  );
  ```
- Render **only** `data-mv-id`. Do NOT add `data-mv-selectable` / `data-mv-type` — core-sdk stamps those generically at select-mode time.
- The component must have whatever inputs it needs to compute the id (e.g. `FieldRow` needed `objectApiName` promoted from optional to required). Thread those props if missing.
- **CSS feedback — do NOT add your own by default.** core-sdk's `useVibeEdit.css` (auto-bundled by the `/vibe-edit` import in Step 5) already ships **global** `[data-mv-hover]` (dashed outline + tint) and `[data-mv-selected]` (solid outline + fill) rules that apply to any element core-sdk stamps. So a correctly-wired plugin gets visible hover/selection **for free** — the onboarded `schema`/`agent` plugins add no per-element hover CSS. If hover looks invisible, the cause is almost always the wiring/empty-`selectableNodes` failure in Step 7's checklist, **not** missing CSS — chase that first.
  - Only add plugin CSS to _override_ the default accent (e.g. a card whose own border already clashes). If you do, use the **real** design tokens, not the nonexistent `--mv-accent`:
    ```css
    /* accent tokens by domain: --mv-accent-logic (Flow/Apex), --mv-accent-data
       (SObjects), --mv-accent-ui (Flexipage/LWC), --mv-accent-system;
       selection outline: --mv-interactive-primary */
    .your-element[data-mv-selected] {
      outline: 2px solid var(--mv-interactive-primary);
    }
    ```

### Step 5: Mount `useVibeEdit` in the canvas

In the plugin's canvas/root visualization component (`.tsx`):

- Imports (note the **two different subpaths** — this split is load-bearing):
  ```tsx
  import { useVibeEdit } from '@salesforce/metadata-core-sdk/vibe-edit'; // React UI — browser/bundler only
  import { type SelectableNode } from '@salesforce/metadata-core-sdk'; // type — main barrel
  ```
- Accept `selectableNodes?: SelectableNode[]` as a prop and thread it down from `main.tsx` (see Step 5a). Do **not** recompute nodes client-side — pass the host-forwarded array straight through, so a host-side feature gate can actually close the toggle.
- Mount the hook and place the three pieces:
  ```tsx
  const { toggleButton, overlay, panel } = useVibeEdit({
    nodes: selectableNodes ?? [],
    // fileName: context.fileName,   // pass when nodes may lack per-node filePath (regions/components)
    options: {
      selectLabel: 'Select to Edit',
      selectingLabel: 'Selecting…',
      placeholder: 'Describe your changes…',
      // onActivate: (nodeId) => …   // multi-level plugins: double-click drill-in without leaving select-mode
      // chipFor: (ctx) => …         // default chip styles variant:'primary' ONLY for elementType==='field';
      //                             // supply chipFor if your salient type is e.g. 'region'/'action' and you
      //                             // want it visually emphasized.
    },
  });
  ```
- **Placement matters:**
  - `overlay` — mount inside the canvas wrapper that has `position: relative` and fills the canvas; the overlay is `position:absolute; inset:0; z-index:15` and hit-tests against this positioned parent. If the wrapper isn't positioned, **add `position: relative`** (see the ERDCanvas diff — this was a required change).
  - `toggleButton` — in a toolbar, but it **MUST render ABOVE the marquee overlay (z-index > 15) or it goes dead the moment select-mode turns on.** The overlay covers the _entire_ positioned wrapper (`inset:0`) with `z-index:15` while selecting, so any toggle sharing that stacking context at a lower/auto z-index sits _beneath_ it — the second click lands on the overlay (swallowed as a drag gesture) and never reaches the button, so **select-mode gets stuck ON and the toggle never resets** (the exact bug that bit `permissionset`). Lift the toggle above the overlay:
    - `@xyflow/react` canvases get this for free — an xyflow `<Panel position="top-right">` renders in its own stacking layer above the pane (this is why `schema` never hit it).
    - **A plain-DOM toolbar does NOT** — wrap the toggle in a positioned, elevated container: `<div style={{ position: 'relative', zIndex: 25 }}>{toggleButton}</div>` (matches `agent`'s `.agent-app__vibe-toggle { z-index: 25 }` and `flow`'s `zIndex: 25` wrapper). Any toolbar rendered as a normal child of the `position:relative` overlay parent needs this — a bare `{toggleButton}` inline in that subtree is the trap.
  - `panel` — once, near the canvas (typically a sibling after the canvas element).
- Graceful degradation is automatic: when `nodes` is empty, `useVibeEdit` returns all-null UI (`isVibeEditAvailable` gate) and the diagram renders plain. The null-return happens after all internal hook calls, so React hook order stays stable — don't wrap the hook call in a conditional.

#### Step 5a: Thread `selectableNodes` from the bootstrap

The bootstrap `PluginAppContext` (in `src/shared/bootstrap/createPluginApp.tsx`) exposes `context.selectableNodes` (forwarded verbatim from `PLUGIN_DATA_RESPONSE`). **Check whether it's already there** — a prior onboarding (schema/agent) likely added it:

```bash
grep -n "selectableNodes" src/shared/bootstrap/createPluginApp.tsx
```

- **If present:** just consume `context.selectableNodes` in your `ui/main.tsx` `render(data, context)` and pass it down through the visualization component to the canvas.
- **If absent:** add it to `PluginAppContext` and copy it in `handleData` (both initial and live-update paths — model the createPluginApp diff so a gate flip on a later push is honored). This is shared code; note in the PR that it benefits all plugins.

Then in `ui/main.tsx`:

```tsx
render: (data, context) => (
  <YourVisualization data={data} /* … */ selectableNodes={context.selectableNodes} />
),
```

### Step 6: UEM-based plugins (flexipage and any future UEM plugin)

UEM plugins don't have a bespoke data shape or their own element components — they delegate to the shared `UEMVisualization` in `src/shared/uem/ui/`. **Before following any of the below, open `src/shared/uem/ui/components/UEMVisualization/UEMVisualization.tsx` and read the real UI** — the direct-React canvas/marquee model from Step 5 does NOT map cleanly, so adapt:

- **⚠️ It is a tree view, not a spatial canvas.** `UEMVisualization` today is a three-pane layout (`OverviewPanel` + `StructureTree` with `role="tree"` + `DetailsPanel`), not an `@xyflow` diagram. Its rows are rendered by `TreeNodeComponent`, which **already stamps `data-node-id={node.id}`** — that is the plugin's own tree-navigation attribute, NOT `data-mv-id`, and it is a different id space from the SelectionGraph. Don't assume the Step 5 "`position: relative` canvas wrapper + marquee overlay hit-test" applies; a marquee drag over a scrolling tree list is a different interaction. Decide with the user whether marquee selection even makes sense here, or whether tree-row click-selection is the right affordance — this may need product input before code. **This archetype is not yet proven onboarded; treat it as design work, not mechanical wiring.**
- **Shared-component prop threading is required.** `UEMVisualization` currently receives `data` + `context` (see flexipage `ui/main.tsx` passing `context={context}`); its props type has no `selectableNodes`. You'd add `selectableNodes` to the shared component's props and thread it from `main.tsx` — a shared-code change affecting every UEM plugin.
- **Projection** walks the `UEMFragment` tree (root `Block` → `Block | Region | Field` children) from `src/shared/uem/types/`. Derive `apiName` from each node's stable identity (its `name`/`masterLabel`/key), `type` from the UEM node kind (`'region'`, `'component'`, `'field'`), and `parentId` from tree containment. Most UEM nodes have **no per-node file** → leave `filePath` unset and rely on the file-level `fileName` fallback (Step 5, pass `fileName`). Reuse the existing `data-node-id` value as the `SelectableNode.id` so the emitted id and the rendered attribute match (or add a parallel `data-mv-id` keyed by the same value).
- The projection can live in the plugin (`flexipageSelectionGraph.ts`) taking `UemMetadata`, OR — if you want it reusable across all UEM plugins — as a shared `uemSelectableNodes(fragment)` in `src/shared/uem/`. **Prefer plugin-local first** unless the user asks for the shared version; shared UEM edits affect every UEM plugin and need broader review.
- **data-mv-id** goes on the shared UEM element components (`src/shared/uem/ui/`), keyed by the same tree-derived id. **Confirm with the user** before editing shared components, and re-run all UEM plugins' builds/tests (Step 7), since flexipage and any sibling UEM plugin share them.
- **Mount** goes in the shared `UEMVisualization` component, gated on `selectableNodes?.length` so non-onboarded UEM plugins are unaffected — but see the tree-vs-canvas caveat above for WHERE and HOW the overlay attaches.

### Step 7: Test, build, verify

Generate a unit test for the projection, modeled on `schemaSelectionGraph.test.ts`. Place it where the plugin keeps its tests — the schema reference lives at `src/plugins/schema/ui/__tests__/schemaSelectionGraph.test.ts` and imports the module at plugin root via `../../schemaSelectionGraph.js`; match the target plugin's existing `__tests__/` location and import depth. Cover:

- The full node set for representative data (count, order, types) — objects/parents before children.
- `filePath` attribution (SFDX path for objects/fields; unset for regions/components/headings).
- `parentId` linkage (children point at the parent's id).
- `attributes` carry-through for a representative node.
- **The acceptance test** (the crux): the emitted ids equal the ids the components render, i.e. `nodes.find(...).id === fieldNodeId(obj, field)`. This is the guard against C4 drift.
- Edge cases relevant to the plugin: duplicate sibling names (index disambiguation), same name in two places (distinct ids), empty data → empty array.

**Also required (every onboarding — the repo gates fail without them):**

- **Packaging-guard test** `src/plugins/<id>/__tests__/selectionGraphModuleGraph.test.ts`: copy `permissionset/__tests__/selectionGraphModuleGraph.test.ts`, set ROOTS to the parser file; it walks the value-import closure and asserts no `ui/` path and no `react`. Add the shared `panelModel.ts` to the allowed set automatically (it is in the closure and must pass the same check).
- **Parity unit tests** against the shared id helpers: for every kind, `nodes` contains exactly the ids the panel will stamp (build ids via the same exported helpers and the shared `panelModel` keys); cover search-filtered/duplicate rows (same content twice → distinct ids), empty sections, titles repeated across list+tree, nested tree depth ≥ 2, and `truncated` nodes.
- **Web e2e**: add `vibeEditSuite(cfg, { idle, active, placeholder, redrawsOnUpdate? })` to `platforms/e2e/playwright/specs/<id>.e2e.ts` (next to `guardSuite/bootstrapSuite/liveUpdateSuite`); `npm run test:e2e:web:coverage` fails a plugin with `getSelectableNodes` but no `@vibe-edit` test.
- **Docs**: add the plugin's vibe-edit note to the worktree `CLAUDE.md` plugin section.
- **Formatting**: run `npm run format:check` (Prettier) and fix with `npx prettier --write <changed files>`.

Then run the gates:

```bash
npm run lint -- src/plugins/$ARGUMENTS 2>/dev/null || npm run lint
npm run typecheck
npm test -- $ARGUMENTS 2>/dev/null || npm test
npm run build            # includes the Vite react-app build — catches the CSS/subpath landmine below

# DIST-LOAD SMOKE (REQUIRED) — the ONLY automated gate that catches an
# accidental ui/ (or react) value-import in the SelectionGraph. build exits 0
# even when Vite has wiped the ui/ module the parser depends on, and jest imports
# from src/ (never dist/), so nothing else notices. This loads the BUILT package
# the way a host does and exercises the projection through the parser delegate:
node --input-type=module -e "
import { getAllVisualizers } from './dist/index.js';
const viz = getAllVisualizers();
const ids = viz.map(v => v.getMetadataPluginInfo?.().id);
console.log('loaded plugins:', ids);
const p = viz.find(v => v.getMetadataPluginInfo?.().id === '$ARGUMENTS');
if (!p) { console.error('FAIL: $ARGUMENTS did not load from dist'); process.exit(1); }
if (typeof p.parser.getSelectableNodes !== 'function') { console.error('FAIL: no getSelectableNodes'); process.exit(1); }
console.log('DIST-LOAD SMOKE: PASS');
"
```

If the smoke errors with `ERR_MODULE_NOT_FOUND` pointing at a `dist/plugins/<id>/ui/...` path, the SelectionGraph (or something it imports) value-imported a `ui/` module that Vite wiped — fix by making the SG self-contained (invariant 2), NOT by relocating the `ui/` module out of `ui/`.

**Manual acceptance (REQUIRED — the automated gates cannot prove hover works).** A plugin can lint/typecheck/test/build 100% green and still show **no hover in the browser**, because hover depends on data that only exists at runtime: the host must actually _forward_ a non-empty `selectableNodes`, and the framework version serving it must be new enough to call `getSelectableNodes()`. The unit test proves id-determinism; only a live check proves the end-to-end path. So before declaring the plugin onboarded, build its UI and confirm in a browser (or a live e2e stack — see the `vibe-edit-e2e-local` skill):

1. **Toggle appears.** The "Select to Edit" toggle is rendered. If it's missing → `selectableNodes` arrived empty (see triage below).
2. **Hover is VISIBLE.** In select-mode, moving the pointer over an element draws the dashed `[data-mv-hover]` outline (the core-sdk global CSS from Step 4). **This is the check that catches the whole class of "renders but no hover" bugs** — do not skip it or treat a rendered diagram as sufficient.
3. **Marquee + click both select.** Drag → rubber-band marquee highlights covered elements; a sub-5px click point-selects one. Both are core-sdk behavior and should work with zero plugin code.
4. **Chips carry the right `apiName`**, and with `selectableNodes` withheld the diagram degrades to plain (no toggle/overlay).
5. **The toggle RESETS.** Click "Select to Edit" ON, then click it a **second** time — select-mode must turn OFF (button loses its `--active` blue, overlay/hover clears). If the second click does nothing and select-mode is stuck ON, the toggle is rendered _beneath_ the `z-index:15` marquee overlay and the click is being swallowed by the overlay — lift the toggle above it per Step 5's placement rule (this is the `permissionset` bug; plain-DOM toolbars need the `zIndex:25` wrapper, xyflow `<Panel>` gets it for free). Do not skip this — a toggle that turns on but not off looks "half-working" and passes a shallow glance.

**If the toggle/hover is missing, triage in this order (this is the failure that bit `flow`):**

- **Empty `selectableNodes` at runtime.** In the browser console, inspect the data the host forwarded — an empty/`null` array means the hook self-gated to all-null UI. Root causes: (a) you're running the plugin on a **branch that lacks this adoption** (no `getSelectableNodes`/`useVibeEdit`); (b) a **stale framework** build that doesn't call `getSelectableNodes()` (forwards `selectableNodes: null` even though the parser implements it — rebuild framework, see `appstudio-hotswap-worktrees`); (c) the host **feature gate is closed** (`localStorage.setItem('codeystudio.gate.vibeEdit','open'); location.reload()`).
- **Only after `selectableNodes` is confirmed non-empty** should you suspect the plugin's own wiring (missing `data-mv-id`, unpositioned overlay parent, id mismatch — but the acceptance test already guards the last one).

### Step 8: Summarize

Report: files created/modified, the node types emitted, how ids are derived, whether bootstrap threading was already present, any shared-code edits (UEM), and the test/build results. List anything deferred (e.g. `sourceLocation`, `onActivate` for multi-level drill-in) so the reviewer sees the scope.

## Edge cases & gotchas (checklist)

- **Additive & self-contained (the two invariants — see the top of this doc):** onboarding adds, it does not delete/relocate existing plugin logic; the SelectionGraph re-derives off the raw type and never value-imports `ui/` or `react`. A diff with heavy deletions, or a "move this helper out of `ui/` so the parser can import it" step, means you reused UI code you should have re-derived. Caught by the dist-load smoke (Step 7).
- **The two-subpath rule (build-breaking if wrong):**
  - UI/React (`useVibeEdit`, `isVibeEditAvailable`, `VibeEditPanel`, `MarqueeSelection`) → `@salesforce/metadata-core-sdk/vibe-edit` (browser/bundler only; transitively imports `.css`).
  - Pure logic/types (`SelectableNode`, `SfdxPathInput`, `sfdxPath`, `structuralId`, `hashString`) → `@salesforce/metadata-core-sdk` (main barrel, Node-safe).
  - **Never** import from `./vibe-edit` in code Node evaluates directly (parser, `vite.config.ts`, any `.ts` run under Node ESM) — it throws `Unknown file extension ".css"`. If `vite.config.ts` imports `PLUGINS_DIR`/`REACT_UI_DIR_NAME`/`PLUGINS_DIST_DIR` from the barrel, switch it to `@salesforce/metadata-core-sdk/constants` (see the schema-sg vite.config diff).
- **Determinism (C4):** parser id and rendered `data-mv-id` must match byte-for-byte. Enforced by the shared id helpers + the acceptance test. Never derive ids from DOM, layout, `Math.random()`, or array index-only.
- **Duplicate ids:** the engine's `indexNodes` is first-wins — a later node with a colliding id is silently dropped from selection. Ensure ids are unique across the whole node set; use the `index` arg or a place-scoped prefix for genuine collisions.
- **`parentId` resolution:** points at another node's `id`; the engine resolves it to that node's `apiName` for the agent. Build/emit parent nodes so their ids exist in the same array. A `parentId` pointing at an unknown node just omits `parent` — no error.
- **`fileName` fallback:** nodes without a `filePath` (regions/components/headings) still need a file name for the agent. Pass `context.fileName` into `useVibeEdit({ fileName })` so `SpatialContext.fileName` (documented always-available) is populated.
- **No client-side recompute:** pass `selectableNodes ?? []` straight through. Recomputing in the UI defeats the host's feature gate (the host withholds nodes to turn the feature off).
- **Overlay positioning:** the marquee overlay hit-tests its positioned parent. The canvas wrapper needs `position: relative`; forgetting this makes selection silently target the wrong box or the whole viewport.
- **Toggle must sit ABOVE the overlay (stuck-toggle bug):** the overlay is `position:absolute; inset:0; z-index:15` and, while select-mode is on, blankets the _whole_ positioned wrapper — including any toolbar rendered as a normal child of it. A `toggleButton` at auto/lower z-index is then physically under the overlay, so the second (turn-off) click hits the overlay, not the button: select-mode never resets and the toggle looks stuck ON. Fix by rendering the toggle in its own elevated layer — xyflow `<Panel>` (free), or wrap `{toggleButton}` in `<div style={{ position:'relative', zIndex:25 }}>` for plain-DOM toolbars (`agent`/`flow` do exactly this; `permissionset` missed it). Verify with acceptance check #5 (second click turns it off).
- **Hook order:** call `useVibeEdit` unconditionally at the top of the component; it self-gates internally. Don't `if (nodes.length) useVibeEdit(...)`.
- **Scale:** there's no cap on the forwarded node array — every node rides every data push and gets DOM-tagged. For a plugin that can emit thousands of nodes (huge schema), note it in the PR; a future cap belongs in the framework, not the plugin.
- **Multi-level plugins:** for nested selectables (agent), chain `parentId` up the levels, give same-named-different-place elements distinct ids, model pure-label headings as their own `type: 'heading'` nodes, and use `options.onActivate(nodeId)` for double-click drill-in that stays in select-mode.
- **"Renders but no hover" is almost never a CSS bug.** core-sdk ships global `[data-mv-hover]`/`[data-mv-selected]` visuals (Step 4), so a wired plugin has hover for free. Invisible hover = the toggle never engaged = **empty `selectableNodes`** (wrong branch / stale framework / closed gate — Step 7 triage), or a missing `data-mv-id`. Chase the data path, not the stylesheet. (This is the exact gap that made `flow` look broken while `schema`/`agent`/`flexipage` worked.)
- **Filtered / paged / lazy rows (document plugins):** ids must not depend on the rendered index. Use content-addressed keys from the shared `panelModel` computed on the unfiltered data (see "Document-style plugins"). Positional ids silently retarget the wrong row after a search or page-more.
- **Duplicate-content rows:** identical rows get a `#n` counter in their key so they remain distinct (first-wins `indexNodes` would otherwise drop them).
- **Same title in two section kinds** (list vs tree): section keys need the `#n` de-dupe from the shared `sectionKeys`; never key a section by bare title.
- **Conditional header rows:** entries the panel hides because the header card already shows them (title/description/status/license) must be excluded from the node set by the SAME shared filter, or a selectable node exists with no DOM element.
- **Recursion:** recursive row components pass their own id as the child scope; the SG recurses with the same grouping helper. Test depth ≥ 2.
- **`context.fileName`:** `PluginAppContext` carries it; pass to `useVibeEdit({ fileName })` when nodes lack `filePath`.
- **Idempotency:** re-running on an already-onboarded plugin should verify/repair, not duplicate. Detect via the `grep` in Step 1.
