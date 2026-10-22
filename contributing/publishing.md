# Publishing Guide

## Contents

- [Overview](#overview)
- [Version Numbering](#version-numbering)
- [Workflow Overview](#workflow-overview)
- [Releasing a Version](#releasing-a-version)
- [Upstream-Triggered Release](#upstream-triggered-release)
- [Coordinated Release with Visualizer](#coordinated-release-with-visualizer)
- [Post-Release](#post-release)
- [Special Cases](#special-cases)
- [Troubleshooting](#troubleshooting)

---

## Overview

`salesforce-metadata-plugins` is a **single package** following a **trunk-based development** model. The `main` branch is the only long-lived branch; all feature work merges into `main` via squash merge.

This package provides visualization plugins consumed by the Salesforce Metadata Visualizer ecosystem.

### Relationship to Visualizer Repo

This repo is part of a multi-repo release chain:

![Cross-repo release chain showing core-sdk dispatching to plugins, which dispatches to framework and vscode-ext](images/cross-repo-relationship.png)

- **Inbound**: When `core-sdk` releases in the visualizer repo, a `repository_dispatch` (`core-sdk-released`) auto-triggers `prepareRelease.yml` here, creating a PR that updates the `peerDependency` version.
- **Outbound**: After this repo releases, `releasePackage.yml` sends a `repository_dispatch` (`plugins-released`) to the visualizer repo, which auto-creates PRs for framework (if major) and vscode-ext (always).

---

## Version Numbering

This project follows [Semantic Versioning](https://semver.org/):

- **Major** (`X.0.0`) -- Breaking API changes to plugin contracts or exported types
- **Minor** (`0.X.0`) -- New plugins, new features, non-breaking additions
- **Patch** (`0.0.X`) -- Bug fixes, dependency updates, documentation

### Tag Format

Tags use the `v` prefix:

- Release: `v1.2.3`
- Beta: `v1.2.3-beta.1`

### Branch Format

- Release: `release/v1.2.3`
- Hotfix: `hotfix/v1.2.3`

---

## Workflow Overview

| Workflow            | File                                                            | Trigger                                                                     | Purpose                                                                     |
| ------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **Prepare Release** | [`prepareRelease.yml`](../.github/workflows/prepareRelease.yml) | `workflow_dispatch` (manual) or `repository_dispatch` (`core-sdk-released`) | Creates a release branch and PR from `main`                                 |
| **Release Package** | [`releasePackage.yml`](../.github/workflows/releasePackage.yml) | Auto on merged release/hotfix PR to `main`, or `workflow_dispatch`          | Full release pipeline: validate, build, test, tag, release, notify upstream |

---

## Releasing a Version

![Release pipeline sequence diagram showing prepare release, review, merge, build, test, tag, and upstream notification](images/workflow-architecture.png)

### Step 1: Prepare Release (~5 min)

1. Navigate to **Actions** > **Prepare Release** in GitHub.
2. Click **Run workflow**.
3. Select the **bump type** (`patch`, `minor`, or `major`). Alternatively, provide a **custom version** to override.
4. The workflow will:
   - Run `scripts/prepare-release.js` to bump the version and update the `peerDependency` range.
   - Update `CHANGELOG.md`.
   - Create a `release/v<version>` branch.
   - Open a PR targeting `main`.

### Step 2: Review PR

Verify the following in the auto-created PR:

- [ ] Version in `package.json` is correct
- [ ] `CHANGELOG.md` entry is accurate and complete
- [ ] `peerDependencies` range for `@salesforce/metadata-core-sdk` is correct (caret range, e.g., `^1.2.0`)
- [ ] No unintended file changes

See the full [Release Checklist](../.github/workflows/checklists/release.md).

### Step 3: Merge PR

Merge the release PR into `main`. This automatically triggers the `releasePackage.yml` workflow.

**Do not squash merge release PRs** -- use a standard merge commit to preserve the release branch history.

### Step 4: Monitor Pipeline

The `releasePackage.yml` pipeline runs through these phases:

1. **Detect** -- Determines version and release type from the merged PR
2. **Validate** -- Checks version consistency, tag availability, branch naming
3. **Build and Test** -- Performs a side-by-side checkout of the visualizer repo (for `file:` deps to core-sdk), then runs `npm run build` and `npm test`
4. **Integration Test** -- Builds a full VSIX to verify end-to-end compatibility
5. **Web E2E and VS Code E2E** -- Run in parallel with the integration test. Both gate the release: Tag and Release waits for them and does not run if either fails. (The VS Code e2e job is not a required check on PRs and runs unpinned there, but it blocks here, with VS Code, the core extension and the services extension pinned in `releasePackage.yml`. Bump the pins when an upstream release makes the PR job go red.) VS Code e2e runs under a virtual display (`xvfb-run`) in CI.
6. **Tag and Release** -- Creates the git tag and GitHub Release
7. **Notify Upstream** -- Sends `plugins-released` dispatch to the visualizer repo (Phase A)

### Step 5: Verify Release

After the pipeline completes:

- [ ] Git tag `v<version>` exists on the repository
- [ ] GitHub Release is published with correct release notes
- [ ] `plugins-released` dispatch was sent to the visualizer repo (check visualizer repo Actions for incoming workflow runs)

---

## Upstream-Triggered Release

When `core-sdk` releases in the visualizer repo, the following happens automatically:

![Upstream-triggered release flow showing core-sdk-released dispatch creating an auto-labeled PR](images/release-pipeline.png)

### What to verify on upstream-triggered PRs

1. The PR is labeled `upstream-update`.
2. The `peerDependencies` version for `@salesforce/metadata-core-sdk` has been updated to match the new core-sdk release.
3. The bump type is `patch` by default. If the core-sdk release includes breaking changes that affect this package, you may need to close the auto-PR and manually prepare a `minor` or `major` release instead.
4. All CI checks pass.

After reviewing and merging, the standard release pipeline runs automatically.

---

## Coordinated Release with Visualizer

Some changes require a coordinated release across the full visualizer ecosystem.

### When to coordinate

- Breaking changes in `core-sdk` that affect plugin contracts
- New plugin types that require framework or extension updates
- Major version bumps

### Coordination steps

1. **core-sdk** releases in the visualizer repo.
2. The `core-sdk-released` dispatch auto-creates a PR here. Review and merge it.
3. After this repo releases, the `plugins-released` dispatch auto-creates PRs in the visualizer repo:
   - **framework**: Only for major version bumps
   - **vscode-ext**: Always
4. Review and merge those PRs in the visualizer repo, then release them in order (framework first if applicable, then vscode-ext).

---

## Post-Release

1. **Verify upstream propagation** -- Check the visualizer repo for auto-created PRs triggered by the `plugins-released` dispatch.
2. **Monitor for issues** -- Watch for bug reports related to the new release.
3. **Update documentation** -- If the release includes new plugins or API changes, update relevant docs.
4. **Communicate** -- Notify the team of the release, especially if it requires downstream action in the visualizer repo.

---

## Special Cases

### Hotfixes

For critical bugs that need an expedited release (security vulnerabilities, data loss, crashes), see the [Hotfix Guide](./hotfixes.md).

### Beta Releases

Beta releases use the tag format `v1.2.3-beta.1`. Use a custom version in the Prepare Release workflow to create a beta.

---

## Troubleshooting

For common issues and their resolutions, see the [Troubleshooting Guide](./troubleshooting.md).
