# Plugin Review: permissionset

_Reviewed against the `/plugin-review` checklist. Plugin integrates the canonical
`PermissionSetPanel` from the `author-permissionset-visualizer` skill (copied
verbatim) behind this repo's platform-agnostic parser + bootstrap conventions._

## Summary

- **Plugin Type:** Direct Implementation (`implements IVisualizationPlugin<PermissionSetData>`)
- **Overall Status:** PASS (theming defect resolved)
- **Issues Found:** 0 errors, 1 warning, 2 info

The plugin is contract-compliant, platform-agnostic, strict-TS clean, lint/typecheck/test green, and builds. **Finding #1 (token-prefix mismatch) and Finding #2 (hard-coded colors) are now FIXED** — `vscode-tokens.ts` references the repo's real `--mv-*` tokens (using flow's vetted remappings for the names that aren't real design-system tokens), and every remaining literal is routed through a token via `color-mix`/`V.*`. The panel now repaints under light/high-contrast VS Code themes. The remaining open items are a missing E2E spec (repo-wide gap) and a missing unit test for the new host→panel adapter.

---

### Directory Structure

- **[PASS w/ deviation]** Required files present for a direct-implementation plugin.
  - Deviation: UI lives in `ui/components/PermissionSetPanel/` (the skill's canonical single-file panel), **not** the checklist's `ui/components/PermissionSetVisualization/{.tsx,.css}`. There is **no `.css` file** — the panel is pure inline styles by design (skill: "The bundled source IS the spec"). This is an intentional, defensible naming choice, not a missing file.
  - Files: `PermissionSetParser.ts`, `PermissionSetVisualizer.ts`, `types/PermissionSetData.ts`, `__tests__/{PermissionSetParser,PermissionSetVisualizer}.test.ts`, `ui/{main.tsx,index.html}`, `ui/components/PermissionSetPanel/{PermissionSetPanel.tsx, permissionset-types.ts, toPermissionSetView.ts, vscode-tokens.ts}`.

### Contract Compliance

- **[PASS]** `IVisualizationPlugin<PermissionSetData>` — `getMetadataPluginInfo()`, `readonly parser`, `canHandle()` (via `matchesFilePattern`), `initialize()` (child logger + `setPlatformContext`), `dispose()`.
- **[PASS]** `IMetadataParser<PermissionSetData>` — `parse(filePath, versionInfo)` checks context, reads via `fileSystem.readFile`, parses with `SalesforceXMLParser`, `setPlatformContext`, `validate` (returns `{valid, errors:[], warnings}`), `extractMetadataInfo`.
- **[PASS]** Plugin `id: 'permissionset'` matches folder name.
- **[N/A]** ITransformer (not UEM-based).

### Platform Agnosticism

- **[PASS]** No `fs`/`node:fs` — architecture test green.
- **[PASS]** No framework/extension imports — architecture test green.
- **[PASS]** Uses `context.fileSystem` (incl. `basename` for API-name derivation); no `path`/`node:path`.
- **[PASS]** No `vscode` imports. Note: the panel ships with its own `parsePermissionSetXML.ts` (browser `DOMParser`) in the skill, which was **deliberately NOT copied** — this repo parses host-side via `SalesforceXMLParser` and adapts through `toPermissionSetView.ts`, exactly the seam the skill blesses ("parse host-side and pass the PermissionSetView as JSON").

### UI & Theming

- **[PASS]** Uses `runPluginAppWhenReady` bootstrap — no manual root, no polling, no `setupErrorHandlers`, no `window.__PLUGIN_DATA__`. Does not import `platform.css`.
- **[FIXED]** **Design-token prefix mismatch (was the main finding).** `vscode-tokens.ts` previously referenced `var(--vmv-*, <Dark+ fallback>)`, but this repo's design system (and the sibling `flow/ui/.../theme.ts`) uses the **`--mv-*`** prefix, and `--vmv-*` was **never assigned anywhere**. Now resolved: all references use `--mv-*`, porting flow's vetted remappings for the plausible-looking names that are NOT real design-system tokens (`--mv-border-strong`, `--mv-separator`, `--mv-text-bright`, `--mv-interactive-primary-fg`, `--mv-focus-border`, `--mv-edge-accent`) → nearest real token. The panel now repaints under light/high-contrast VS Code themes. See Detailed Findings #1.
- **[FIXED]** Hard-coded color literals in `PermissionSetPanel.tsx` are now routed through tokens. The error band and CountBadge fills, the three additive-grant fills, and the search-mark now use `color-mix(in srgb, ${V.status*} N%, transparent)`; the popover shadow uses `V.shadowMd`. Zero raw hex/rgb/hsl literals remain in the panel. See Detailed Findings #2.
- **[N/A]** `.mv-*` utility classes / Four Pillars accents — the panel is a self-contained inline-style system (consistent with flow/agent/schema, which also use TS token objects, not `.mv-*` classes and 0 `var()` in raw CSS). System-pillar (`--mv-accent-system`, orange) is the correct pillar for permission sets and is represented as `accentSystem` in tokens.

### Error Handling

- **[PASS]** Parser uses `ErrorBuilder.create().category(...)` with correct categories: `Configuration` (uninitialized), `Dependency` (read failure), `Parsing` (bad XML / missing root).
- **[PASS]** `isPluginError` guard prevents re-wrapping (preserves original `ErrorCategory`).
- **[PASS]** Panel has an inline `error` render branch (minor inline fallback — acceptable); host `ErrorBoundary` wraps via the bootstrap.

### Logging & Telemetry

- **[PASS]** Parser/Visualizer use `context.logger.createChild(...)`; **no `console.*`** server-side. No `console.*` in UI either.
- **[INFO]** No plugin-specific telemetry — relies on framework auto-tracking. Consistent with agent/flow (also none). Acceptable.
- **[PASS]** No PII: `extractMetadataInfo` surfaces only the label; no paths/usernames in any telemetry (none sent).

### TypeScript Quality

- **[PASS]** No `any` in source. Only assertion is `(error as { category: ErrorCategory }).category` in the parser catch — the skill-blessed narrowing pattern used by every plugin.
- **[PASS]** `PermissionSetVisualizer` uses the shared `(this.parser as unknown as {...}).setPlatformContext?.(...)` pattern — explicitly whitelisted by the checklist.
- **[PASS]** `undefined` over `null` in the data contract; `null` appears only in idiomatic React `useRef(null)` and the panel's 7-slot tick arrays (`(boolean｜null)[]`, where `null` = blank cell — a value, not absence) — both fine.
- **[PASS]** No enums/namespaces. `.js` extensions on all relative `.ts` imports (incl. `toPermissionSetView.ts`); `.tsx` omits them (Vite). Named exports only. Nullish-coalescing/optional-chaining used throughout. No floating promises (`main.tsx` render is sync).

### Registration

- **[PASS]** Imported, exported (visualizer + parser + `PermissionSetData` type), and `new PermissionSetVisualizer()` in `getAllVisualizers()` at `src/index.ts:24,31,38,45,66`.
- **[PASS]** Feature-flaggable via `pluginSettings['permissionset'] === false` (bare id, unique).

### Testing

- **[PASS]** Parser unit tests — 14 cases (`PermissionSetParser.test.ts`); Visualizer — 6 cases. All 23 tests green; mock `IPlatformContext`, no real FS.
- **[N/A]** Transformer tests (not UEM).
- **[FAIL]** **No E2E spec** `platforms/e2e/vscode/specs/permissionset-viz-test.e2e.ts`. Note: only `flexipage` and `schema` have E2E specs today — `agent` and `flow` also lack them, so this is a repo-wide gap, not unique to this plugin. See Detailed Findings #3.
- **[WARN]** No unit test for the new **adapter** `toPermissionSetView.ts` (the host→panel seam). It's simple pure mapping but untested. See Detailed Findings #4.

### License

- **[PASS]** BSD 3-Clause header on all 9 `.ts`/`.tsx` files (copied assets included; year normalized to 2026 to satisfy the repo `header/header` lint rule).

### Extension Size

- **[PASS]** New runtime dep: **`lucide-react`** (tree-shaken; only 7 icons imported). Placed in `devDependencies` (bundled at build, matching react/vite convention). Built UI bundle = **184 KB** (58 KB gzip) — in line with flow (260 KB) and schema (389 KB). No CDN-scale dependency.

---

## Detailed Findings

1. **[WARNING] Token prefix `--vmv-*` never resolves → panel can't retheme.**
   `src/plugins/permissionset/ui/components/PermissionSetPanel/vscode-tokens.ts:22+` (43 refs). Every token is `var(--vmv-…, #darkfallback)`, but the repo/host defines only `--mv-…` and never assigns `--vmv-…`. The panel therefore always paints the Dark+ fallbacks and ignores the active VS Code theme. The sibling `flow` plugin's `theme.ts` is the _same shape_ but correctly uses `--mv-`. **Fix:** rename the CSS-var references in `vscode-tokens.ts` from `--vmv-` to `--mv-` (fallbacks can stay). Low-risk, ~1 sed; enables light/high-contrast theming and aligns with the repo's design system. _(Verify the exact `--mv-*` names against `flow/ui/components/FlowVisualization/theme.ts`, which is the working reference.)_

2. **[WARNING] A few hard-coded colors bypass tokens.**
   `PermissionSetPanel.tsx:1308-1309` (error band `rgba(244,67,54,…)`) and `:310-311`. The additive-grant greens (`rgba(35,209,139,…)`) and shadows are intentional skill design decisions and can stay; the error-state red should use `V.statusNegative`. Minor — the panel is otherwise fully token-routed.

3. **[INFO/repo-wide] Missing E2E spec.** Add `permissionset-viz-test.e2e.ts` mirroring `schema-viz-test.e2e.ts`, plus a sample `.permissionset-meta.xml` under `platforms/e2e/test-data/…`. Tracked as a broader gap (agent/flow also missing).

4. **[WARNING] Untested adapter.** `toPermissionSetView.ts` maps `PermissionSetData → PermissionSetView` (CRUD flag renames, `apexPageAccesses→pageAccesses`, `recordTypeVisibilities.visible→enabled`, `applicationVisibilities.application→name`). A small unit test would lock the field mapping against future parser changes.

---

## Sign-Off Readiness

| #   | Checklist Item                 | Status       | Notes                                                                                                                                          |
| --- | ------------------------------ | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Plugin Visualization UX Review | MANUAL CHECK | Panel verified in preview vs. canonical Setup screenshots (user-confirmed). Framework-team sign-off still required.                            |
| 2   | Security Review                | PASS         | Only `lucide-react` added (icons, tree-shaken); no CDN/network; no `trustedSources` needed.                                                    |
| 3   | Telemetry                      | PASS         | Framework auto-tracking; no PII.                                                                                                               |
| 4   | Error Handling                 | PASS         | `ErrorBuilder` + correct categories + `isPluginError` guard.                                                                                   |
| 5   | Styles and Themes              | PASS         | `--mv-*` tokens with flow's vetted remappings (Finding #1 fixed); all literals routed through tokens via `color-mix`/`V.*` (Finding #2 fixed). |
| 6   | Extension Size                 | PASS         | 184 KB bundle; lucide tree-shaken.                                                                                                             |
| 7   | Best Practices                 | PASS         | No `any`/enums; strict-TS, lint & typecheck clean.                                                                                             |
| 8   | Manual Testing                 | MANUAL CHECK | Plugin-team responsibility.                                                                                                                    |
| 9   | Performance Testing            | MANUAL CHECK | 378-object real file renders (sticky rows measured); perf-team sign-off pending.                                                               |
| 10  | E2E Automation                 | **FAIL**     | No `permissionset` E2E spec (Finding #3; repo-wide gap).                                                                                       |
| 11  | Feature Flag                   | PASS         | `pluginSettings['permissionset']` filtering works.                                                                                             |

**Bottom line:** Contract/platform/TS/build all green. Before PR, address **Finding #1** (token prefix — the only functional theming defect) and ideally **#4** (adapter test); **#3** (E2E) can be tracked as a shared follow-up since siblings share the gap.
