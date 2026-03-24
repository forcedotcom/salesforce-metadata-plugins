# Hotfix Guide

## Contents

- [When to Hotfix](#when-to-hotfix)
- [Steps](#steps)
- [Hotfix Checklist](#hotfix-checklist)
- [Cross-Repo Considerations](#cross-repo-considerations)

---

## When to Hotfix

Use a hotfix when a **critical bug** in a released version requires an expedited fix outside the normal release cycle. Examples:

- **Security vulnerabilities** -- Exploitable issues that expose user data or allow unauthorized access
- **Data loss** -- Bugs that cause metadata corruption, incorrect parsing, or lost user work
- **Crashes** -- Unhandled exceptions that break the visualizer entirely
- **Blocking regressions** -- Issues that prevent core functionality from working

For non-critical bugs, prefer the standard release flow: fix on a feature branch, merge to `main`, and include in the next scheduled release.

---

## Steps

### 1. Create hotfix branch from the release tag

Branch from the **tag** of the version you are fixing, not from `main`:

```bash
git fetch --tags
git checkout -b hotfix/v1.2.1 v1.2.0
```

The branch name **must** follow the pattern `hotfix/v<version>` for the release pipeline to recognize it.

### 2. Apply the fix

- Keep the fix **minimal**. Only include the changes necessary to resolve the critical issue.
- Use `prepare-release.js` to bump the version (never edit `package.json` manually):
  ```bash
  node scripts/prepare-release.js --bump patch
  ```
- Update `CHANGELOG.md` with a hotfix entry.

```bash
# Make your fix, then commit everything
git add .
git commit -m "fix: <description of critical fix>"
```

### 3. Create PR to main

Push the hotfix branch and create a PR targeting `main`:

```bash
git push origin hotfix/v1.2.1
```

Open a PR from `hotfix/v1.2.1` to `main` in GitHub.

### 4. Review and merge

- Review the PR with the same rigor as a release PR.
- Ensure CI checks pass.
- Merge the PR (do not squash -- use a standard merge commit).

### 5. Monitor the release pipeline

Merging a `hotfix/*` PR to `main` automatically triggers `releasePackage.yml`. The pipeline follows the same phases as a standard release:

1. Detect (identifies hotfix from branch name)
2. Validate
3. Build and test (side-by-side checkout of visualizer repo)
4. Integration test
5. Tag and GitHub Release
6. Notify upstream (sends `plugins-released` dispatch)

### 6. Verify

- [ ] Tag `v<version>` exists
- [ ] GitHub Release is published
- [ ] Upstream dispatch sent to visualizer repo

---

## Hotfix Checklist

### Before starting

- [ ] Confirmed the issue is critical (security, data loss, crash, or blocking regression)
- [ ] Identified the release tag to branch from
- [ ] Normal release cycle is too slow for this fix

### During hotfix

- [ ] Branch created from the correct release tag (not from `main`)
- [ ] Branch name follows `hotfix/v<version>` pattern
- [ ] Fix is minimal -- no unrelated changes
- [ ] Version bumped via `prepare-release.js --bump patch`
- [ ] `CHANGELOG.md` updated with hotfix entry
- [ ] `peerDependency` range still correct
- [ ] CI checks pass

### After merge

- [ ] Release pipeline triggered automatically
- [ ] Tag and GitHub Release created
- [ ] Upstream dispatch sent to visualizer repo
- [ ] Downstream teams notified if applicable

---

## Cross-Repo Considerations

### When the hotfix affects the plugin API

If the hotfix changes any exported types, interfaces, or behavior that downstream consumers depend on:

1. **Coordinate with the visualizer repo team** before merging. The framework and/or vscode-ext packages may need corresponding fixes.
2. After the hotfix releases here, the `plugins-released` dispatch will auto-create PRs in the visualizer repo. Those PRs may need additional changes beyond a simple version bump.
3. If the visualizer repo also needs a hotfix, plan the release order:
   - Hotfix this repo first (plugins)
   - Then hotfix framework (if affected)
   - Then hotfix vscode-ext

### When core-sdk needs a hotfix too

If the bug originates in `core-sdk`:

1. The core-sdk hotfix must release first in the visualizer repo.
2. The `core-sdk-released` dispatch will auto-create a PR here.
3. If your plugin hotfix depends on the core-sdk fix, wait for the upstream PR, then either:
   - Merge the upstream PR and apply your fix on top, or
   - Close the upstream PR and create a combined hotfix branch that includes both the peerDep update and your fix.
