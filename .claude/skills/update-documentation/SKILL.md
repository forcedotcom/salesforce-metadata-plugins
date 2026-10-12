---
name: update-documentation
description: Detect and fix documentation drift for the current branch — compare the branch's code changes against this repo's docs of record (README.md, CLAUDE.md, DEVELOPERS_GUIDE.md, E2E_TESTING.md, and the breaking-change-analysis repo-contract-map.md) and update the prose so it matches what the code now does. Flags stale descriptions (renamed plugin ids, changed filePatterns, changed exports, changed signatures), undocumented new plugins / public exports / behavior, and resolved limitations. Edits the docs in the working tree and leaves them UNSTAGED for the developer to review and commit. Invoke it directly (e.g. /update-documentation) whenever you want to check or refresh the docs after making changes. Never touches source code, never commits.
---

# update-documentation

Keep this repo's **docs of record** honest with the code on the current branch. When a change alters a documented fact — an exported symbol, a plugin's id or file pattern, a parser's output shape, the `getAllVisualizers` signature, an architectural rule, a build/test command — the prose that describes it goes stale. This skill finds that drift and rewrites the affected prose to match, grounded in the actual diff.

**Docs of record** (the only files this skill may edit):

- `README.md` — consumer-facing package docs: `## Supported Metadata Types`, `## Usage`, `## API`, `## Package Exports`, `## Creating a New Plugin`.
- `CLAUDE.md` — architecture / conventions of record: `## Current Plugins`, `## Plugin Contract`, `## UEM`, `## Shared Bootstrap`, `## Build & Test`, `## Conventions`, `## Release Pipeline`.
- `DEVELOPERS_GUIDE.md` — developer workflow + commands.
- `E2E_TESTING.md` / `DEBUGGING_E2E_TESTS.md` — E2E design and workflow.
- `contributing/*.md` — hotfix / publishing / troubleshooting process docs.
- `.claude/skills/breaking-change-analysis/references/repo-contract-map.md` — the breaking-change skill's navigation map (plugin ids + filePatterns, exported surface, parser output types, SelectionGraph files, core-sdk peerDependency). `breaking-change-analysis` is read-only and never edits it; this skill is where the map gets kept current.

**It never edits source code, tests, or config. It never commits or stages.** All edits land in the working tree **unstaged**; the developer reviews and commits them. Run it on demand — after finishing a change, before opening a PR, or any time you want to confirm the docs still match the code.

**Scope discipline.** Docs are high-level, long-lived. Do **not** mirror implementation detail into them — no type dumps, directory listings beyond the existing structure block, private helpers, or exhaustive config values. The question is always: does a documented _promise, behavior, or architectural rule_ now contradict the code? Only that drift gets fixed. If the code changed but no documented fact is now wrong, do nothing.

## What is drift

Three classes:

| Class        | Definition                                                                                                                                                                                                                                          | Fix                                                          |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| **Stale**    | A doc describes behavior/shape/rule the code no longer matches (renamed export, changed `getAllVisualizers` signature, renamed plugin `id`, changed `filePatterns`, changed parser output shape, changed build/test command, changed release step). | Rewrite the prose to the current reality.                    |
| **Missing**  | The branch adds a new public/consumer-facing export, a new **plugin**, a new data type, a new message/bootstrap behavior, or an architectural rule that no doc mentions.                                                                            | Add a concise entry in the right doc, at the right altitude. |
| **Resolved** | A doc states a limitation / gotcha / "not currently used" / "currently disabled" that this branch has since fixed or changed.                                                                                                                       | Remove or update the now-false caveat.                       |

Not drift (leave alone): internal refactors with unchanged public shape; new private helpers; test-only changes; UI styling that changes no documented behavior; anything the docs never promised.

## The high-signal tripwires in this repo

A **new plugin** is the single most common drift here — adding a plugin under `src/plugins/<id>/` and wiring it into `src/index.ts` almost always leaves `README.md` (`## Supported Metadata Types`, `## Package Exports`) and `CLAUDE.md` (`## Current Plugins`) stale. Check these first when the diff adds/removes/renames a plugin. Current plugins: `agent`, `flexipage`, `flow`, `schema`, `permissionset`, `flowintent` — if `CLAUDE.md`'s "Current Plugins" or the README's "Supported Metadata Types" list doesn't match the plugins actually wired in `src/index.ts`, that's drift (e.g. `permissionset` and `flowintent` exist in code but may be absent from the docs).

Other tripwires:

- A plugin `id` or `filePatterns` literal in a `*Visualizer.ts` changed, but `CLAUDE.md` / `README.md` still shows the old value → stale.
- `getAllVisualizers` signature or filtering behavior changed → stale in `README.md` `## API` / `## Usage` and `CLAUDE.md` `## Entry Point`.
- A new/renamed/removed export in `src/index.ts` (Visualizer, Parser, or data type) → `README.md` `## Package Exports` is now wrong.
- A `package.json` script added/renamed/removed → `CLAUDE.md` `## Build & Test` or `DEVELOPERS_GUIDE.md` command list is stale.
- The core-sdk `peerDependency` range changed → `README.md` `## Installation` / `CLAUDE.md` `## Key Dependencies` / `## peerDependency Management`.
- A bootstrap / UEM / plugin-contract behavior described in `CLAUDE.md` changed → the matching architecture section.
- `CLAUDE.md` says a workflow/feature is "currently disabled" and the branch enabled it → resolved.
- A plugin added/removed/renamed, an `id` / `filePatterns` / `payloadOnly` literal changed, a new export or parser output type, a new or renamed `*SelectionGraph.ts` / id helper, or a new consumer-facing path → `repo-contract-map.md` (`## Seam symbols → file`, `## The exported surface`) is stale or missing it. Also fix any `contract map missing: <path>` follow-up a `breaking-change-analysis` run reported.

## Workflow

### Step 1 — Gather the change set

```bash
BASE=main
MB="$(git merge-base HEAD "$BASE")"
git --no-pager diff "$MB"..HEAD --stat          # committed on this branch
git --no-pager diff --stat                       # unstaged
git --no-pager diff --cached --stat              # staged
git --no-pager diff "$MB"..HEAD                  # full committed diff
git --no-pager diff --cached                     # full staged diff
git --no-pager diff                              # full unstaged diff
```

The change set is the **union** of all three full diffs (committed + staged + unstaged). Analyze every one — never rely on `--stat` alone for drift detection.

If nothing in that union under `src/`, `package.json`, or the docs of record changed, there is no documented surface to drift — report "docs in sync" and stop.

### Step 2 — Map each changed source file to its doc(s) of record

- `src/index.ts` (exports, `getAllVisualizers`) → `README.md` (`## API`, `## Package Exports`, `## Usage`) + `CLAUDE.md` (`## Entry Point`).
- `src/plugins/<id>/**` (new/renamed/removed plugin, id, filePatterns, parser output type) → `README.md` (`## Supported Metadata Types`) + `CLAUDE.md` (`## Current Plugins`).
- `src/shared/uem/**` → `CLAUDE.md` (`## UEM`).
- `src/shared/bootstrap/**` → `CLAUDE.md` (`## Shared Bootstrap`).
- `package.json` scripts → `CLAUDE.md` (`## Build & Test`) + `DEVELOPERS_GUIDE.md`.
- `package.json` `peerDependencies` / release config → `README.md` (`## Installation`) + `CLAUDE.md` (`## Key Dependencies`, `## Release Pipeline`).
- E2E specs / `platforms/e2e/**` / E2E scripts → `E2E_TESTING.md` + `DEBUGGING_E2E_TESTS.md` + `CLAUDE.md` (`### E2E Testing Design`).
- `src/index.ts`, `src/plugins/<id>/*Visualizer.ts` (identity literals), `src/plugins/<id>/types/**`, `src/plugins/<id>/*SelectionGraph.ts`, `src/shared/uem/**`, `src/shared/bootstrap/**`, `package.json` `peerDependencies` → also `repo-contract-map.md`. Update the map's file paths and current-identity list to match `HEAD`; keep its existing table/bullet structure.

On a large diff, dispatch one `Explore` subagent to read the candidate docs and return the exact passages that mention the changed symbols/plugins/behavior — keep the full doc text out of the main context; edit from the returned passages + line anchors.

### Step 3 — Detect drift, doc by doc

For each candidate doc, walk its content against the full change set (all three diffs) and classify every mismatch as **stale / missing / resolved** (table above). Ground each finding in a specific diff hunk and a specific doc passage. Read the changed source in full when the diff alone is ambiguous — never guess at behavior. Pay special attention to the plugin lists (Step: tripwires) since they drift most.

### Step 4 — Apply the edits (unstaged)

For every confirmed drift, edit the doc **in place** with the Edit tool:

- Fix **only** the drifted passage. Preserve document structure, heading order, and voice. Match the surrounding altitude — architecture prose in `CLAUDE.md`, consumer-facing API notes in `README.md`.
- Keep it high-level. Don't paste full type signatures or file listings. Describe the promise/behavior.
- When adding a new plugin, mirror the exact shape of the existing entries (same bullet structure in `README.md` "Supported Metadata Types"; same subsection format in `CLAUDE.md` "Current Plugins" with id, class names, file pattern, UI note).
- Never invent. If you cannot ground an edit in the diff, don't make it — surface it as an open question instead.
- Do not stage or commit. Leave every edit unstaged.

### Step 5 — Report

Print a table of what you changed and why:

```
update-documentation report  (base: main · head: <branch>)

Doc                   Class     Change
──────────────────────────────────────────────────────────────────────────
CLAUDE.md             missing   added permissionset + flowintent to "Current Plugins"
README.md             missing   added PermissionSet / FlowIntent to Supported Metadata Types + Package Exports
CLAUDE.md             stale     flow filePatterns updated to match FlowVisualizer
README.md             stale     getAllVisualizers filtering note matched to src/index.ts
```

Then tell the developer the docs were edited **unstaged** and to review + commit them (`git diff -- <docs>`). If there was **no** drift, say "docs in sync" and edit nothing.

ARGUMENTS: $ARGUMENTS
