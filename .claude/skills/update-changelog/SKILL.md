---
name: update-changelog
description: Rewrite auto-generated CHANGELOG.md to user-friendly format after prepare-release runs. Detects single-package vs monorepo layout automatically.
---

# Update Changelog

Rewrite the latest auto-generated CHANGELOG section into a user-friendly format. The `prepareRelease.yml` workflow uses `TriPSs/conventional-changelog-action` which produces commit-level entries with hashes and CI noise. This skill curates that output into clean, user-facing release notes.

## Arguments

- `$ARGUMENTS` — Optional. For monorepo (visualizer), pass the package name (e.g., `core-sdk`, `framework`, `visualizer-vscode-ext`). Ignored for single-package repos.

## Workflow

### Step 1: Detect Repo Type

Check if this is a monorepo or single-package repo:

- If `packages/` directory exists AND contains subdirectories with their own `CHANGELOG.md` files → **monorepo** (salesforce-metadata-visualizer)
- Otherwise → **single-package** repo (salesforce-metadata-plugins)

### Step 2: Locate the CHANGELOG

**Single-package repo:**

- CHANGELOG path: `./CHANGELOG.md`
- Tag format: `v<version>` (e.g., `v1.0.1`)

**Monorepo:**

- If `$ARGUMENTS` is provided, use that as the package name
- If `$ARGUMENTS` is empty, ask the user which package to update. List available packages by checking which `packages/*/CHANGELOG.md` files exist.
- Map package name to directory:
  - `core-sdk` → `packages/core-sdk/`
  - `framework` → `packages/framework/`
  - `visualizer-vscode-ext` → `packages/visualizer-vscode-ext/`
  - `previewer-vscode-ext` → `packages/previewer-vscode-ext/`
- CHANGELOG path: `packages/<dir>/CHANGELOG.md`
- Tag format: `<package>@<version>` (e.g., `core-sdk@1.0.0`)

### Step 3: Read the CHANGELOG and Identify the Latest Section

1. Read the full CHANGELOG.md file
2. The latest version is the **first** `# X.Y.Z` header in the file
3. Everything from that header until the next `# X.Y.Z` header (or end of file) is the **latest section** — this is what we rewrite
4. Everything after the latest section is **candidate prior history** — but do NOT assume it is curated. See Step 3.5.

### Step 3.5: Recover Previous Version History (Always Verify)

The `conventional-changelog-action` regenerates the **entire** CHANGELOG on each release, so prior curated sections can be silently replaced with raw commit-level output (commit hashes, "addressing review comments", "update package.lock", etc.) — even when prior `# X.Y.Z` headers appear to be present. Always verify against the last curated state before proceeding.

1. Find the previous release tag:

   ```bash
   git tag --sort=-v:refname | grep "^v" | head -5
   ```

2. Read the CHANGELOG as it existed at that tag:

   ```bash
   git show v<previous-version>:CHANGELOG.md
   ```

3. Compare the prior-version sections in the **current** CHANGELOG against the **tagged** CHANGELOG:
   - If the current file's prior sections contain commit hashes, `### Bug Fixes` / `### Features` (conventional-changelog headings), or GitHub compare-URL headers like `# [1.0.0](https://github.com/.../compare/...)` → they were regenerated and must be restored.
   - If the current file's prior sections match the tagged version (curated `# X.Y.Z` headers, `## Added` / `## Fixed` / `## Changed` subsections, "We ..." bullets) → they are intact; leave them as-is.
   - If the CHANGELOG contains only the latest version section with no prior headers → prior history was dropped; restore it.

4. For each regenerated or missing prior section, replace it with the corresponding section from the tagged CHANGELOG. Also restore any top-matter (e.g., `# Changelog` title and intro paragraph) if it was stripped.

5. If `git show` fails (no previous tag, or previous tag has no CHANGELOG), skip this step — this is the first release.

### Step 4: Read the Git Log for Context

Get the commit history for the version range to understand the actual changes:

**Single-package:**

```bash
# Find the previous version tag
git tag --sort=-v:refname | grep "^v" | head -5

# Get commits between previous tag and HEAD
git log v<previous-version>..HEAD --oneline
```

**Monorepo:**

```bash
# Find previous version tag for this package
git tag --sort=-v:refname | grep "^<package>@" | head -5

# Get commits scoped to this package's directory
git log <package>@<previous-version>..HEAD --oneline -- packages/<dir>/
```

Also read any changed source files if commit messages are unclear — use `git diff --stat` between tags to understand scope.

### Step 5: Classify Changes

For each commit, classify as one of:

**Include (user-facing):**

- **Added** — New features, new capabilities (`feat:` commits)
- **Fixed** — Bug fixes, error handling improvements (`fix:` commits)
- **Changed** — Modified behavior, updated dependencies with user impact, refactors that change UX

**Exclude (not user-facing):**

- CI/CD pipeline changes (workflow files, GitHub Actions)
- Lock file updates (`package-lock.json`)
- Config file changes (`.npmrc`, `.gitignore`, `.eslintrc`)
- Internal refactors with no user-visible change
- Documentation-only changes
- Test-only changes
- Build tooling changes

### Step 6: Verify Version Number

Check `package.json` (root for single-package, `packages/<dir>/package.json` for monorepo) to confirm the actual version number matches the CHANGELOG header. The conventional-changelog action sometimes auto-bumps incorrectly (e.g., generates `1.1.0` when it should be `1.0.1`). Fix the header if it doesn't match.

### Step 7: Write the Updated Section

Rewrite the latest section using this format:

```markdown
# <version>

## Added

- We added <concise description of what was added and why it matters>.

## Fixed

- We fixed <concise description of what was broken and how it's now resolved>.

## Changed

- We updated <concise description of what changed and the impact>.
```

**Writing rules:**

- Use "We" perspective: "We added...", "We fixed...", "We updated..."
- One bullet per logical change (group related commits into a single bullet)
- Concise but descriptive — 1 sentence per bullet, focus on user impact
- No commit hashes, no work item IDs, no PR numbers
- Omit empty sections entirely (if no fixes, skip `## Fixed`)
- Bold key terms where helpful for scannability (e.g., **FlexiPage Visualizer**)

### Step 8: Apply the Edit

Use the Edit tool (or Write, if Step 3.5 required restoring multiple prior sections and top-matter) to produce the final CHANGELOG:

1. The rewritten latest version section at the top.
2. Any prior-version sections restored in Step 3.5, in reverse-chronological order.
3. Any already-curated prior-version sections left untouched.

Do NOT commit the change.

### Step 9: Summary

Show the user:

1. Which CHANGELOG was updated and the version
2. The rewritten section content
3. A reminder to review before committing: "Please review the updated CHANGELOG.md. No changes have been committed."
