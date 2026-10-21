---
name: pr-description
description: Generate or update a PR description for the current branch following this repo's PULL_REQUEST_TEMPLATE.md. Analyzes the diff against the base branch, identifies which plugins/areas are affected, and fills in the template sections, grounded in the real diff.
---

# PR Description

Generate a complete, accurate PR description for the current branch by analyzing the actual diff, then fill in `.github/PULL_REQUEST_TEMPLATE.md`. The goal is a description a reviewer can read in 30 seconds and understand _what_ changed, _why_, and _how to verify it_ — grounded in the real diff, never invented.

`salesforce-metadata-plugins` is a **single-package** repo (no `packages/` directory), so the template has no "Packages Affected" section. Identify the affected plugins/areas (`flexipage`, `schema`, `bootstrap`, `uem`, `shared`) and describe them in the body and PR title scope instead.

## Arguments

- `$ARGUMENTS` — Optional. The base branch to diff against (e.g., `main`). If omitted, default to `main`.

## Workflow

### Step 1: Determine the Diff Range

1. Get the current branch: `git branch --show-current`
2. Determine the base branch: use `$ARGUMENTS` if provided, otherwise `main`.
3. Find the merge base so the diff reflects only this branch's changes:

   ```bash
   git merge-base HEAD <base>
   ```

4. Produce the change set:

   ```bash
   git diff --stat <merge-base>..HEAD     # file-level overview
   git log <merge-base>..HEAD --oneline   # commit messages for intent
   ```

If there are no commits beyond the base, tell the user there is nothing to describe and stop.

### Step 2: Read the Actual Changes

1. Read the full diff for substantive files: `git diff <merge-base>..HEAD`
2. For large diffs, prioritize source files over lock files, generated files, and snapshots. **Skip** `package-lock.json`, build output (`dist/`, `packages/*/dist/`), and `*.snap` for understanding intent — note them only if they signal a dependency bump worth mentioning.
3. Read changed source files in full when the diff alone is ambiguous. Do not guess at behavior — confirm it from the code.

### Step 3: Identify Affected Plugins and Areas

Map changed file paths to the plugin or shared area they touch. Use these to pick the PR title scope (Step 7) and to describe scope accurately in the body:

- `src/plugins/flexipage/` → `flexipage` (FlexiPage / Lightning Page visualizer)
- `src/plugins/schema/` → `schema` (Schema / Object ERD visualizer)
- `src/shared/bootstrap/` → `bootstrap` (plugin app lifecycle, real-time updates)
- `src/shared/uem/` → `uem` (Universal Element Model: types, transformer, registry)
- `src/shared/components/` or other `src/shared/` → `shared`
- `src/index.ts` → entry point (`getAllVisualizers`)
- Root config, `.github/`, `scripts/`, `packages/` prebuilt output → no source scope; treat as `chore`/`ci`/`build` and mention in the body only if relevant

There is no checklist of packages to tick — this repo ships a single package. If a change spans multiple plugins/areas, name them in the body and choose the dominant one for the title scope.

### Step 4: Extract the Work Item

The PR title and template require a GUS work item in the form `@W-XXXXXXXX@`.

1. Look for a `W-` work item in commit messages and the current branch name (e.g., `u/<user>/W-23044637/...`).
2. If found, use it in the `@<GUS WI>@` placeholder.
3. If not found, leave the placeholder as `@<GUS WI>@` and flag to the user that they must fill it in — do not invent a work item number.

### Step 5: Compose the Description

Fill in every section of `.github/PULL_REQUEST_TEMPLATE.md`:

- **What does this PR do?** — 1-3 sentences, concrete. Describe the actual change, not the goal. Group related edits into one coherent statement. Name the affected plugin(s)/area(s) from Step 3.
- **Why is this change needed?** — The motivation. Pull from commit messages and code context. If the "why" isn't evident from the diff or commits, ask the user rather than inventing a rationale.
- **What issues does this PR fix or reference?** — The `@W-XXXXXXXX@` work item from Step 4.
- **Functionality Before / After** — Describe observable behavior change in the visualizer UI or parsing output. If the change is internal-only (refactor, types, tests, build) with no user-visible effect, say so explicitly rather than leaving it blank or fabricating a UI change. Leave the `<gif and/or summary>` placeholders for the user to fill if a visual is warranted.
- **Testing** — Describe how the change was or should be verified. Reference this repo's commands where relevant (see below). If new tests were added, point to them by path (e.g., `src/plugins/schema/__tests__/SchemaParser.test.ts`).
- **Checklist** — Check "Tests pass locally" only if you have actually run and confirmed them this session; otherwise leave unchecked and note it. Check "No breaking changes (or documented in description)" only if the diff confirms it — a change to `IVisualizationPlugin` contracts, plugin IDs, or the UEM types is a likely breaking change worth calling out.

**This repo's verification commands** (reference the ones that fit the change):

- `npm test` — Jest unit tests with coverage
- `npm run typecheck` — TypeScript type check (`--noEmit`)
- `npm run lint` — ESLint on `src/`
- `npm run format:check` — Prettier format check
- `npm run build` — TypeScript compile + Vite React UI builds
- `npm run test:flexipage` / `npm run test:unit` / `npm run test:architecture` — scoped test runs
- `E2E_VSIX=<file.vsix> npm run test:e2e:vscode` — VS Code extension E2E tests (opens a real window locally; see `E2E_TESTING.md`)

**Writing rules:**

- Ground every statement in the diff or commits. Never describe a change you cannot point to in the code.
- Be concise. A reviewer skims — lead with the most important change.
- Match the conventional-commit type vocabulary already used in this repo (`feat`, `fix`, `chore`, `refactor`, `test`, `docs`, `ci`).
- Don't restate the template's HTML comments or instructional text in the output.

### Step 6: Output and Apply

1. Print the full rendered description to the user first so they can review it.
2. Then offer to apply it. Two paths — ask which the user wants if it's not obvious:
   - **Open a new PR:** if no PR exists for this branch yet, the user can create one with the generated body. If `gh` is available and the user confirms, you may run `gh pr create --title "<conventional title>" --body "<description>"` — confirm the title and base branch with the user before running it.
   - **Update an existing PR:** if a PR already exists, the user can update its body. With confirmation, `gh pr edit <number> --body "<description>"`.
3. **Never** create or edit a PR without explicit user confirmation. Default to just printing the description if the user hasn't asked you to push it.

### Step 7: Suggest a PR Title

Propose a conventional-commit PR title matching the repo format:

```
<type>(<scope>): <description> @W-XXXXXXXX@
```

- Types: `feat`, `fix`, `chore`, `refactor`, `test`, `docs`, `ci`
- Scopes: the affected plugin/area from Step 3 — `flexipage`, `schema`, `bootstrap`, `uem`, `shared` (or the dominant area changed). For release/chore work, omit the scope or use `release`.
- Example: `feat(schema): add crow's-foot notation to relationship edges @W-12345678@`
