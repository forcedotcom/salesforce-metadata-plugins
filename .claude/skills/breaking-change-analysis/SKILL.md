---
name: breaking-change-analysis
description: Locally-invoked, read-only detector for breaking changes to this repo's consumer contract — the exported surface of @salesforce/metadata-plugins (getAllVisualizers, exported Visualizer/Parser classes and data types), each plugin's identity (id / filePatterns / payloadOnly), the webview data payload each parser emits, the vibe-edit SelectionGraph ids, and the @salesforce/metadata-core-sdk peerDependency range. Diffs the current branch's exported surface + plugin identity + documented behavior against the last published npm release, and statically checks that the branch still satisfies the pinned core-sdk contract and that each plugin UI still fits its parser's payload at HEAD. Static only — never builds, never typechecks, never runs branch scripts; the only npm calls are a data-only fetch of the published baseline. Classifies each finding as "sure breaking change", "suspected breaking change", or "low risk". Analysis-only and fast — it never edits docs, never edits code, never creates or pushes a PR, never runs other skills. When an open PR exists for the branch and its head matches local HEAD (all commits pushed), it posts findings as inline review comments after a one-time confirm; otherwise (no PR, or unpushed commits) it prints the full report in chat. It surfaces update-documentation and pr-description as optional follow-ups the developer can run separately, but never invokes them.
---

# Breaking-Change Analysis

Find changes on the current branch that could **break a downstream consumer** of `@salesforce/metadata-plugins`, classify each by risk, and flag them as inline comments on the branch's PR.

This repo ships `@salesforce/metadata-plugins` to a **host** (the visualizer framework / VS Code extension / web adapter / viz-service in `forcedotcom/salesforce-metadata-visualizer`) that loads our plugins and renders them. The host depends on us; we never depend on it — we only _consume_ `@salesforce/metadata-core-sdk`. A change to our plugins must not silently break the host at the seam where our output meets its input.

**Read-only, analysis-only.** This skill emits a verdict and (when a PR exists) PR comments. It never edits source, never edits docs, never resolves its own finding, never creates a PR, never pushes, never runs other skills, never un-drafts a PR, never marks a PR ready.

**Static only — never execute branch code.** The branch's `package.json` scripts, shell scripts, and hooks are controlled by whoever wrote the branch. Running them runs their code under your account. So this skill **never** runs `npm run` (no `build`, no `typecheck`), `npm install`, `node`, `npx`, `tsc`, `jest`, any script from the repo, or anything that triggers git hooks. The only npm calls allowed are the Step 3 baseline fetch (`npm view` + `npm pack --ignore-scripts` of a **published registry release** only — never local code, a path, or a git/GitHub source, even if merged to `main` — run in a temp dir outside the repo) — that downloads data and runs nothing from the branch. Everything else is read-only `git` (`diff`, `show`, `merge-base`, `rev-parse`, `status`), `ls-remote` (Step 0 staleness check — reads only, changes no refs), `rg`, and file reads. Report "no static break detected", never "typecheck passes" or "build verified".

**Analysis and nothing else — no subagents (except the optional readback in Step 2).** The analysis (Steps 2–8) is the whole job. This skill does **not** run `update-documentation`, does **not** create a PR, does **not** run `pr-description`. Those are separate skills; where they'd help, Step 9 names them as follow-ups the developer can run — it never invokes them. Dropping that orchestration is what keeps a run fast.

**Two modes, auto-selected by whether a PR exists and is up to date** (decided in Step 1):

- **No open PR, or local commits not yet pushed to it → local mode.** Print the Step 9 report in chat. Create nothing, edit nothing.
- **Open PR whose head = local `HEAD` → PR mode.** Print the Step 9 report, then **ask once** before Step 10 posts inline review comments + the breaking-change body region. Posting is public and runs under your `gh` identity. If the developer declines, stop after the chat report.

**Read the contract map first — don't explore to rediscover the repo.** [`references/repo-contract-map.md`](references/repo-contract-map.md) is the knowledge base: how the repo functions, where each piece of the exported/consumer surface lives, where every watch-list symbol is defined, and how each host seam uses us. Read it once at the start and go **straight** to the named files. Do NOT grep/roam the tree to figure out structure, where a symbol lives, or how a consumer uses it — that's what makes runs slow. Only fall back to searching when the diff touches a path the map doesn't cover, and when it does, **don't edit the map** — this skill never modifies tracked files. Note the unmapped path and report it as a Step 9 follow-up so someone updates the map by hand.

**Breaking changes only — this is NOT a PR-review skill.** Comment on exactly one thing: a change that can break a downstream consumer through a documented seam. Never post anything else — no style, naming, correctness, performance, test-coverage, "consider…", or nit comments, even if you spot a real problem. If it can't break a consumer, it does not belong in this skill's output. If nothing breaks the contract, say so and stop. Do not manufacture findings to fill space. (`plugin-review` and `pr-review` own general review; do not do their job here.)

## Risk levels

Every finding gets exactly one label. These are the only three:

| Label                         | Emoji | Meaning                                                                                                                                                                                            |
| ----------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sure breaking change**      | 🔴    | A documented consumer WILL break. Confirmed against the real baseline vs. head surface (or an in-repo reader/implementer that clearly no longer fits, or a plugin-id/filePattern identity change). |
| **Suspected breaking change** | 🟡    | Might break depending on how the consumer uses it; or a behavior/semantic drift (e.g. a SelectionGraph id change) you cannot fully confirm. Surfaced for review.                                   |
| **Low risk**                  | 🟢    | Additive/internal change with unchanged public shape + identity, or a change whose break is only theoretical. Note only if worth mentioning.                                                       |

Prefer false negatives to false positives — an advisory that cries wolf gets ignored. If you cannot confirm a "sure breaking change", downgrade it to "suspected breaking change" with the open question stated.

## What counts as the consumer contract

The scope — "exported surface, plugin identity, webview payloads, vibe-edit ids, peerDependency" — maps to the seams below. A change is only breaking if it is reachable through one of them. See the contract map for exact files.

### The consumer seams

- **Host loader — typed.** The host imports `getAllVisualizers()` and the exported Visualizer/Parser classes + data types from `dist/index.d.ts`. Breaks = a removed/renamed export, a changed `getAllVisualizers` signature/return type, or a narrowed exported data type a host reads. TS-visible.
- **Plugin registry / config — identity (untyped, string-keyed).** The host keys `pluginSettings` on each plugin's `id`, routes files by `filePatterns`, and relies on `id` matching the folder name. Breaks = renaming an `id` (silently disables its feature flag + breaks the id↔folder rule), narrowing/removing a `filePattern` (files stop routing), or flipping `payloadOnly`. These are string literals in `getMetadataPluginInfo()` — **NOT in the `.d.ts`**; recover the baseline from the tarball's compiled `dist/**/*.js` or `git show "$MB:…"`.
- **Webview data payload — typed round-trip.** Each parser's output type (`SchemaERDData`, `AgentScriptData`, `FlowModel`, `PermissionSetData`, `IntentFlow`, `UemMetadata`) is serialized to that plugin's UI via the core-sdk envelope. A removed/renamed/narrowed field breaks the UI render (in-repo, Step 6) and any external payload consumer. `flowintent` is `payloadOnly: true` — its `IntentFlow` payload is consumed directly by the host, so its shape is a pure contract.
- **vibe-edit SelectionGraph — typed + id-stability.** Parsers opting into vibe-edit implement `getSelectableNodes(data): SelectableNode[]` with **byte-stable deterministic ids** and matching `data-mv-id` UI stamps. Changing an id-derivation function breaks the selection→source mapping even with the type unchanged — a semantic break (Step 5).
- **core-sdk peerDependency — install constraint.** Raising the floor or narrowing the caret range on `@salesforce/metadata-core-sdk` forces hosts on an older core-sdk to upgrade.

### The published surface and its documented promise

The contract = the package's README + `CLAUDE.md` (the written promise) + its exported surface + the plugin identity literals. Baseline side = the published tarball's `dist/index.d.ts` (+ compiled JS for identity); head side = `src/index.ts` and what it re-exports at `HEAD` (never a local build, never local `dist/`). A symbol or plugin id documented in `README.md` / `CLAUDE.md` is a promise; changing it is a candidate break. Purely internal changes (private members, non-exported helpers, tests, build config, UI styling that doesn't change payload or `data-mv-id`) are out of scope even if they look risky.

### E2E / payload fixtures (in scope when present)

Treat a **shared fixture that encodes the expected consumer payload/contract** (a golden parser output, a canonical `IntentFlow` payload, a recorded postMessage round-trip, a `SelectableNode` snapshot) as part of the contract surface. A fixture edit that changes the **shape or values a consumer would receive** (renamed/removed field, narrowed type, changed id) is a candidate break — classify it on the same scale, anchored to the fixture file. A fixture edit that only adds coverage or renames a test is not a break. Playwright E2E lives under `platforms/e2e/playwright/`; include changed contract fixtures in the Step 0 change set.

## Workflow

### Step 0 — Establish inputs and the change set

- Base branch: `main` (or a value the developer supplied).
- Head: current branch `HEAD`.
- **Check whether local `main` is current — never update it.** Read each remote's `main` SHA without fetching (`ls-remote` changes no refs) and test whether local `main` already contains it:
  ```bash
  BASE=main
  STALE_BASE=""
  for R in origin upstream; do
    git remote get-url "$R" >/dev/null 2>&1 || continue
    RSHA="$(git ls-remote "$R" "refs/heads/$BASE" 2>/dev/null | cut -f1)"
    [ -z "$RSHA" ] && continue   # offline / no such branch — can't tell, don't guess
    git merge-base --is-ancestor "$RSHA" "$BASE" 2>/dev/null || STALE_BASE="$STALE_BASE $R/$BASE"
  done
  ```
  Never `fetch`, `pull`, merge, rebase, or reset `main`. Always compare against local `main` as-is. If `STALE_BASE` is non-empty, say so at the top of the report and in the Step 9 follow-ups.
- Change set:

  ```bash
  MB="$(git merge-base HEAD "$BASE")"
  git --no-pager diff "$MB"..HEAD --stat
  git --no-pager diff "$MB"..HEAD
  git status --porcelain=v1                     # only to detect uncommitted work — never analyzed
  ```

  **Committed changes only, in both modes.** Staged and unstaged edits are never analyzed. If `git status` shows any, say so at the top of the report: "Uncommitted changes not analyzed — commit them and re-run." Never report "no breaking changes" without that note when the tree is dirty.

- Map each changed path to a seam. If **nothing** under `src/`, `package.json` (`peerDependencies`), or a contract fixture changed — only tests, build scripts, CI, or docs moved — there is no consumer-facing surface to break; report **no breaking changes** and stop (still handle the "no PR" case in Step 1).
- **Do NOT run `update-documentation`.** This skill reads `README.md` / `CLAUDE.md` **as-is** as the written contract (Step 2); it never edits docs and never dispatches a doc-fixing subagent. If a doc looks out of sync with the branch's code, don't fix it here — a stale documented promise is itself worth flagging, and refreshing docs is a Step 9 follow-up (`update-documentation`).

### Step 1 — Detect the mode (no PR creation)

Find an **open** PR whose head is the current branch, and check whether it points at the same commit as local `HEAD`:

```bash
BRANCH="$(git rev-parse --abbrev-ref HEAD)"
PR_NUMBER="$(gh pr list --head "$BRANCH" --state open --json number --jq '.[0].number // empty')"
LOCAL_SHA="$(git rev-parse HEAD)"
PR_SHA=""
[ -n "$PR_NUMBER" ] && PR_SHA="$(gh pr view "$PR_NUMBER" --json headRefOid --jq .headRefOid)"
```

- **PR exists and `PR_SHA` = `LOCAL_SHA`** (every local commit is pushed) → **PR mode.** Record `PR_NUMBER` and go to Step 2. Findings post to the PR in Step 10, after a one-time confirm.
- **PR exists but `PR_SHA` ≠ `LOCAL_SHA`** (local commits not pushed, or the PR has commits you haven't pulled) → **local mode.** Analyze local `HEAD` and print the report in chat only. Say at the top: "PR #<n> exists but its head (`<PR_SHA short>`) ≠ local HEAD (`<LOCAL_SHA short>`) — ran in local mode, nothing posted." Never push, and never post findings computed on commits the PR doesn't have. Pushing is a Step 9 follow-up for the developer.
- **No PR** → **local mode.** Go to Step 2 and print the Step 9 report in chat. Do **not** ask about, create, or push a PR; do **not** run `pr-description`. Raising a PR is a developer follow-up — name it in Step 9, don't do it here.

Never create a PR and never change an existing PR's review state.

### Step 2 — Read the written contract

Read the surfaces for each changed seam, using the [contract map](references/repo-contract-map.md) to jump straight to the file — don't search:

- `src/index.ts` — the exported surface (entry fn, classes, types).
- `README.md` (`## Supported Metadata Types`, `## API`, `## Package Exports`) + `CLAUDE.md` (`## Current Plugins`, `## Plugin Contract`) — the documented promises.
- For each changed plugin, its `<Name>Visualizer.ts` `getMetadataPluginInfo()` (id / filePatterns / payloadOnly) and `types/` output shape.

Build the list of documented, exported symbols + plugin identities — the promises a consumer relies on.

**On a large diff, offload this readback to one `Explore` (or `general-purpose`) subagent** whose sole job is to return a compact list of the documented exported symbols, plugin identities, and parser output types touched by the diff (name, kind, one-line promise) — nothing else. Analyze the returned list; keep the full doc/source text out of the main context. Skip the subagent for a small, single-plugin diff where reading inline is cheaper.

### Step 3 — Fetch the published npm baseline (immutable)

The baseline is the last published release on npm, fetched ephemerally — never a repo file a PR author could overwrite.

**`npm pack` only ever fetches a published release from the public npm registry.** Never point it at local code or a git source — not the working tree, not `.` or any path, not `file:`, `git+…`, `github:…`, or a tarball URL, not a commit on `main`. Merged-but-unpublished code is not a baseline. Enforce it:

- `PKG` is exactly `@salesforce/metadata-plugins` — nothing else.
- The version must come from `npm view` and be a plain semver string (`1.2.3` or `1.2.3-beta.1`). Anything else → SKIP.
- Pin `--registry https://registry.npmjs.org/` on both calls.
- Run from a temp dir **outside the repo** so no repo `.npmrc`, `package.json`, script, or hook is picked up.

```bash
REGISTRY="https://registry.npmjs.org/"
PKG="@salesforce/metadata-plugins"
BASELINE_DIR="$(mktemp -d)"
STRUCTURAL=1
LATEST="$( cd "$BASELINE_DIR" && npm view "$PKG" version --registry "$REGISTRY" 2>/dev/null || true )"
if ! printf '%s' "$LATEST" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$'; then
  echo "no published baseline for $PKG — SKIP structural diff"
  STRUCTURAL=0
elif ! ( cd "$BASELINE_DIR" && npm pack "$PKG@$LATEST" --registry "$REGISTRY" --ignore-scripts >/dev/null 2>&1 && tar -xzf ./*.tgz ) \
     || [ ! -d "$BASELINE_DIR/package/dist" ]; then
  echo "baseline fetch failed for $PKG@$LATEST — SKIP structural diff"
  STRUCTURAL=0
fi
# STRUCTURAL=1 only:
#   Types:   $BASELINE_DIR/package/dist/index.d.ts
#   peerDep: $BASELINE_DIR/package/package.json  (.peerDependencies["@salesforce/metadata-core-sdk"])
#   Identity (not in .d.ts): compiled $BASELINE_DIR/package/dist/**/*.js
```

- No published `@latest` (first release, or npm offline), or the fetch/extract fails → **SKIP the structural diff** (`STRUCTURAL=0` — never pack with an empty version), report it as skipped, don't fail, don't guess. For identity/semantic analysis you can still diff against `git show "$MB:…"`. Absence of an npm baseline is not a break.
- **Head surface = source, not a build.** Never build. Don't trust local `dist/` either — it may be stale or built from another branch. Read the exported surface from `HEAD` source: `src/index.ts` (+ what it re-exports), each Visualizer's `getMetadataPluginInfo()`, and `package.json` `peerDependencies` — see the [contract map](references/repo-contract-map.md). Compare that against the baseline `.d.ts` / tarball.

### Step 4 — Classify structural changes (type-visible) and identity changes

**4a. Exported surface** — compare baseline `dist/index.d.ts` vs. head source surface, symbol by symbol, restricted to the exported surface. Reason about assignability both directions at the seam: **forward** = old consumer value still valid under the new type (input position); **reverse** = new value still valid under the old type (output/payload position).

- **Sure breaking change** — an exported symbol removed/renamed; `getAllVisualizers` loses/renames a param or changes its return type; a required field/param added to a consumed (input) type; a payload/output type gains a required field or narrows a field; a parser class loses a public method.
- **Suspected breaking change** — reverse-only fail / widening in payload position (a parser output union widened — a consumer's exhaustive `switch` may miss a case), a new **optional** payload field, a changed default.
- **Low risk** — additive new export; internal/private change with unchanged public shape; doc-only; identical surface.

**4b. Plugin identity** (not in `.d.ts` — compare literals vs `git show "$MB:…"` or the tarball JS):

- **Sure breaking change** — a plugin `id` renamed/removed (breaks `pluginSettings['<id>']` feature flags + the id↔folder rule); a `filePattern` removed or narrowed so files that used to route stop routing; `payloadOnly` flipped true→false (or vice-versa) in a way that changes host handling.
- **Suspected breaking change** — a `filePattern` broadened (may now claim files another plugin handled — host routing collision), a new plugin added with a pattern overlapping an existing one.
- **Low risk** — a new plugin with a non-overlapping pattern; a `name`/`description` change (display-only, not keyed on).

Don't false-positive on structurally-identical classes: compare **public instance shape + statics + constructor params**, nominal brands aside. A refactor that keeps public shape and identity is low risk.

### Step 5 — Classify semantic drift (type-invisible)

Types can pass while behavior breaks. Reason over the diff for behavior changes that never appear in a `.d.ts`. A drift finding is valid only if a README/JSDoc/`CLAUDE.md` promise or a cross-boundary contract the change contradicts; if the behavior is undocumented, mark it **suspected** with an explicit "promise undocumented" caveat. Look for:

- **vibe-edit SelectionGraph id drift** — a change to an id-derivation function (`flowRowId`, `flowStepId`, `structuralId`, `flattenToSelectableNodes`, the agent/schema node-id builders) or to a `data-mv-id` stamp in the UI. Ids must stay **byte-identical** across versions or the vibe-edit write path maps the wrong selection → wrong source edit. The type is unchanged, so only diff-reasoning catches it. Default to 🟡 (hard to fully confirm) unless a fixture/snapshot proves the id changed → then 🔴.
- **Payload population** — a parser output field still typed the same but now populated differently or no longer populated (the UI or host reads a field that is now empty/absent).
- **Routing semantics** — `canHandle()` logic changing which files a plugin claims beyond what the `filePatterns` literal implies.
- **Lifecycle/order** — `initialize()` before use, `dispose()` contracts, the bootstrap `getPluginData()` / `onDataUpdate` / `validateData` single-flight and validation contract.
- **Default/config behavior** a doc documents (e.g. a plugin's default-enabled state, UEM transformer registration pattern).

### Step 6 — Evaluate the in-repo consumer: does the branch still satisfy core-sdk, and does the UI still consume the payload?

This repo is itself the first consumer of its parsers (the plugin UIs) and a consumer of core-sdk's contracts. A change that breaks either is shipped in the **same PR**.

1. **Check in-repo readers and implementers statically** — no compile, no typecheck. For each changed export, payload field, or SelectionGraph id helper, find every in-repo use:
   ```bash
   rg -n "<changedSymbolOrField>" src/plugins/<id>/ui src/shared src/plugins/<id>
   ```
   Read each hit against the new shape. A reader that clearly no longer fits (uses a removed/renamed field or symbol, misses a new required field, passes a now-narrowed type) ⇒ **sure breaking change**. For the core-sdk side, read the changed Visualizer/Parser against the installed contract in `node_modules/@salesforce/metadata-core-sdk/dist/*.d.ts` (`IVisualizationPlugin` / `IMetadataParser` / `ITransformer`) — reading only, never building. Capture the file:line — that's exactly where the fix goes. If fit depends on inference you can't resolve by reading, mark it **suspected**.
2. **Reason over the diff** for the type-invisible cases (Step 5 applied internally): a parser output field the UI reads that's now populated differently; a SelectionGraph id change the UI's `data-mv-id` no longer matches; a lifecycle/order change.
3. **Confirm the branch didn't already adapt** — only flag if the diff shows the contract/payload change **without** the matching UI/call-site edit. If the same PR already updates the usage, it's not a finding.

For in-repo findings, name the **stale/broken site** (the stale reader or implementer) as `path:line`. Anchor the inline comment there only if that line is in the PR diff; otherwise anchor on the change that caused it (Step 10 anchoring rules). Note the fix belongs in the **same PR**.

### Step 7 — Evaluate the peerDependency constraint

- **Sure breaking change** if `peerDependencies["@salesforce/metadata-core-sdk"]` **raises its floor** (e.g. `^1.7.0` → `^1.9.0`) or otherwise narrows the accepted range — hosts resolving an older core-sdk can no longer install this package without upgrading. State the old → new range and that hosts must bump core-sdk.
- **Suspected** if the range changes in a way whose impact depends on what the new code actually uses (e.g. a bump with no new API consumed — possibly over-tightened).
- **Not a break** — widening the range, or no change.

### Step 8 — Verify before reporting

For every candidate, confirm it against the real baseline vs. head surface — read the baseline `.d.ts`/tarball JS and the head source/literal, not just the diff hunk. If you can't confirm a break is real, downgrade or drop it.

### Step 9 — Report

Group by risk, most severe first. Every finding cites the symbol/plugin, seam, and concrete consumer consequence. Omit empty sections. Zero sure + zero suspected → emit only the clean summary.

```markdown
## 🔍 Breaking-Change Analysis

**Baseline:** @salesforce/metadata-plugins@<version> (npm @latest) · **Head:** <branch>@<short-sha>
**Seams analyzed:** <list> · **Structural diff:** <done | skipped (no npm baseline)>
**Uncommitted changes:** <none | ⚠️ not analyzed — commit them and re-run>
**Local `main`:** <current | ⚠️ behind <remote>/main — see Follow-ups | unknown (remote unreachable)>
**In-repo consumer check (static, core-sdk contract + UI payloads):** <✅ no static break detected | 🔴 stale readers — see findings | n/a>

**Verdict:** <🔴 Sure breaking change found | 🟡 Suspected breaking changes — review | ✅ No breaking changes>

**At-a-glance** (omit rows with no findings):

| Risk | Symbol / Plugin               | Seam                     | What broke             |
| ---- | ----------------------------- | ------------------------ | ---------------------- |
| 🔴   | `SchemaERDData.relationships` | webview payload          | required field removed |
| 🟡   | `flow` › `flowRowId`          | vibe-edit SelectionGraph | id derivation changed  |

The details below expand each row; the table is the scannable index, the sections carry the reasoning + consumer impact.

### 🔴 Sure breaking change

- **`<symbol / plugin>`** (<host loader | plugin identity | webview payload | vibe-edit | peerDependency | in-repo> seam) — <what changed>. Baseline: `<old>` → Head: `<new>`. Consumer impact: <who breaks and how>. <For in-repo: name the stale file:line; fix belongs in THIS PR.>

### 🟡 Suspected breaking change (review)

- **`<symbol / plugin>`** — <widening / optional-add / id drift / routing drift>. Why it might break: <condition>. <If undocumented: "Behavior is undocumented — confirm the promise before relying on it.">

### 🟢 Low risk (only if worth noting)

- **`<symbol / plugin>`** — additive / internal refactor with unchanged public shape + identity.

---

🤖 Claude Code generated
```

Rules:

- Breaking changes only. No correctness/style/test comments.
- No baseline ⇒ SKIP the structural diff, never fail, never invent (identity/semantic analysis vs `$MB` still runs).
- One root cause stated once, with all affected symbols listed — don't repeat it per call site.
- Advisory, not a gate.

**Follow-ups (suggest, never run).** End with a short "Follow-ups" line naming only the steps that actually apply — the developer runs them, this skill never does:

- **No open PR** and they'd want these findings on a PR → open one, then re-run this skill to post inline.
- **A README / CLAUDE.md looked stale** while reading the contract (Step 2) → run **`update-documentation`** to refresh the docs of record.
- **`STALE_BASE` non-empty** (Step 0) → "Local `main` is behind <`origin/main` / `upstream/main`>; compared against local `main`, so already-merged commits may show as branch changes. Update local `main` yourself and re-run."
- **PR exists but local HEAD isn't pushed** and they'd want these findings on the PR → push the local commits to PR #<n>, then re-run this skill to post the findings inline.
- **The diff touched a path the contract map doesn't cover** → list each one as `contract map missing: <path> (<what it holds>)` so the developer can add it to [`references/repo-contract-map.md`](references/repo-contract-map.md) — by hand, or by running **`update-documentation`**, which owns the map.

Omit the line entirely if none applies. Don't nag.

### Step 10 — Post findings as inline PR comments (PR mode only)

PR mode only — requires a `PR_NUMBER` from Step 1. In local mode, stop after printing the Step 9 report in chat.

**Confirm first.** Before any `gh` write, ask once: "Post these findings to PR #<n>?" Comments post under the `gh` identity of whoever runs the skill. Post only on a yes; otherwise stop after the chat report.

The summary goes in the **PR description's breaking-change region**; individual findings go as **inline (line-anchored) review comments**. No top-level summary comment.

1. **Update the description's breaking-change region.** Read the current body (`gh pr view "$PR_NUMBER" --json body --jq .body`), replace the content between `<!-- breaking-change:start -->` … `<!-- breaking-change:end -->` with the Step 9 report (verdict + grouped list + `🤖 Claude Code generated`), and apply with `gh pr edit "$PR_NUMBER" --body-file "$BODY_FILE"`. Preserve everything outside those markers — the region owned by `pr-description` is not yours; never touch it. If the markers are absent, append an empty pair at the end first.

   **Scratch files stay out of the repo.** Stage every body/comment file with `mktemp` (absolute path under `$TMPDIR`, e.g. `BODY_FILE="$(mktemp)"`); `rm -f` it right after the edit succeeds. Never write a scratch file into the working tree; leave no new untracked files.

2. **Post one inline review comment per finding** — sure + suspected only, never low risk. Anchor each to the file:line the change is on in the HEAD diff:

   ```bash
   HEAD_SHA="$(git rev-parse HEAD)"
   REPO="$(gh repo view --json nameWithOwner --jq .nameWithOwner)"
   CMT_FILE="$(mktemp)"
   # …write the per-finding comment body to "$CMT_FILE"…
   gh api "repos/$REPO/pulls/$PR_NUMBER/comments" \
     -f body="$(cat "$CMT_FILE")" -f commit_id="$HEAD_SHA" \
     -f path="<file>" -F line=<n> -f side=RIGHT
   rm -f "$CMT_FILE"
   ```

   - **Only anchor on a line inside the PR diff's hunks.** GitHub rejects review comments on any other line with a 422. Take the valid lines from `gh pr diff "$PR_NUMBER"`: RIGHT = added/context lines in a hunk, LEFT = removed/context lines in a hunk. A stale reader in a file the PR didn't touch, or an unchanged README/CLAUDE.md line, is **not** anchorable.
   - **Pick the anchor in this order:** (1) the changed line itself (RIGHT); (2) for a **removed** export/field, its removed line with `-f side=LEFT`; (3) the nearest changed line that caused the break (e.g. the type field, the `src/index.ts` export, the id helper). Name any out-of-diff site (stale reader, README line) **in the comment body** as `path:line`, never as the anchor.
   - For an **identity** change, anchor on the `id:` / `filePatterns:` literal line in the Visualizer. For a **peerDependency** change, anchor on the `package.json` line.
   - **Fallback — no valid anchor, or the API still returns 422:** don't retry with a guessed line. List the finding under `**Unanchored findings**` inside the description's breaking-change region (same format, with its `path:line`), and tell the developer in chat which findings landed there.
   - Each inline comment uses the format below and ends with `🤖 Claude Code generated`.

3. **Idempotent re-runs.** List existing inline comments (`gh api "repos/$REPO/pulls/$PR_NUMBER/comments" --paginate`), identified by the `🤖 Claude Code generated` footer and the stable finding key `<!-- bc:<seam>:<symbol> -->`. Skip findings whose comment is unchanged; `PATCH .../pulls/comments/<id>` ones whose risk/detail changed; `DELETE .../pulls/comments/<id>` stale ones. Don't stack duplicates.

4. Verdict **✅ No breaking changes** → update the description region only, post no inline comments, delete any stale ones from prior runs.

5. Post **no other comments** — no top-level summary, no code-review nits. Inline breaking-change comments + the description region are the only annotations.

**Per-finding inline comment format:**

```markdown
<!-- bc:<seam>:<symbol> -->

**🔴 Sure breaking change — `<symbol>`** (<host loader | plugin identity | webview payload | vibe-edit | peerDependency | in-repo> seam)

<what changed>. Baseline `@salesforce/metadata-plugins@<version>`: `<old>` → Head: `<new>`.
Consumer impact: <who breaks and how>.

🤖 Claude Code generated
```

**Attribution is mandatory.** Every annotation this skill emits — each inline comment AND the description region — MUST end with `🤖 Claude Code generated`. Never omit it.
