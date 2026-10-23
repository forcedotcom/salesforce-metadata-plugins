# Release PR Checklist

Use this checklist when reviewing a release PR created by the **Prepare Release** workflow.

For full publishing instructions, see the [Publishing Guide](../../../contributing/publishing.md).

---

## Before Starting

- [ ] All intended changes for this release have been merged to `main`
- [ ] No release-blocking issues are open
- [ ] CI is green on `main`

---

## Already Completed by Workflow

The Prepare Release workflow has already performed these steps:

- [x] Created `release/v<version>` branch from `main`
- [x] Bumped version in `package.json` via `scripts/prepare-release.js`
- [x] Updated `peerDependency` range for `@salesforce/metadata-core-sdk`
- [x] Generated `CHANGELOG.md` entry
- [x] Created this PR targeting `main`

---

## Review

- [ ] **Version**: `package.json` version matches the intended release version
- [ ] **CHANGELOG**: Entry is accurate, complete, and references the correct PRs/issues
- [ ] **peerDependency**: `@salesforce/metadata-core-sdk` range is correct (caret range, e.g., `^1.2.0`)
- [ ] **No unintended changes**: Only version bump, changelog, and dependency range files are modified
- [ ] **CI checks pass**: All status checks are green

---

## Upstream Update (if triggered by core-sdk release)

If this PR was auto-created by a `core-sdk-released` dispatch:

- [ ] PR is labeled `upstream-update`
- [ ] `peerDependency` version for `@salesforce/metadata-core-sdk` reflects the new core-sdk version
- [ ] Bump type is appropriate (default is `patch`; if core-sdk had breaking changes affecting this package, close and re-create with `minor` or `major`)
- [ ] Existing plugin tests pass against the new core-sdk version

---

## After Merge

After merging this PR to `main`, the `releasePackage.yml` pipeline triggers automatically.

- [ ] **Monitor pipeline**: Navigate to Actions and watch the release workflow progress through: detect > validate > build+test > integration test + web e2e + VS Code e2e > tag+release > notify upstream
- [ ] **Do not cancel**: If a phase fails, let it complete and investigate; do not cancel mid-run

---

## Verify

After the pipeline completes successfully:

- [ ] **Tag**: `v<version>` tag exists on the repository
- [ ] **GitHub Release**: Published with correct version and release notes
- [ ] **Upstream dispatch**: `plugins-released` event was sent to the visualizer repo (check visualizer repo Actions for a triggered workflow run)
- [ ] **Downstream PRs**: If applicable, verify auto-created PRs appear in the visualizer repo (framework for major bumps, vscode-ext always)
