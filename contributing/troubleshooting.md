# Troubleshooting Guide

## Contents

- [Naming Conventions](#naming-conventions)
- [Undo a Release](#undo-a-release)
- [Version Mismatch Error](#version-mismatch-error)
- [Tag Already Exists](#tag-already-exists)
- [Cross-Repo Dispatch Failed](#cross-repo-dispatch-failed)
- [Build Failures with file: deps](#build-failures-with-file-deps)
- [Expired svc-idee-bot SSO](#expired-svc-idee-bot-sso)
- [Manual Tag and Release Deletion](#manual-tag-and-release-deletion)

---

## Naming Conventions

The release workflows depend on specific branch and tag naming patterns. If these patterns are not followed, workflows will fail to trigger or will reject the input.

| Type           | Pattern                             | Example          |
| -------------- | ----------------------------------- | ---------------- |
| Release branch | `release/v<major>.<minor>.<patch>`  | `release/v1.2.3` |
| Hotfix branch  | `hotfix/v<major>.<minor>.<patch>`   | `hotfix/v1.2.1`  |
| Release tag    | `v<major>.<minor>.<patch>`          | `v1.2.3`         |
| Beta tag       | `v<major>.<minor>.<patch>-beta.<n>` | `v1.2.3-beta.1`  |

**Common mistakes:**

- Missing the `v` prefix (e.g., `release/1.2.3` instead of `release/v1.2.3`)
- Using a slash in the version (e.g., `v1/2/3`)
- Using `release-` instead of `release/` as the prefix

---

## Undo a Release

If a release was published in error or contains a critical flaw that cannot be hotfixed:

### If the tag and GitHub Release were created

1. **Delete the GitHub Release** (see [Manual Tag and Release Deletion](#manual-tag-and-release-deletion)).
2. **Delete the git tag** both locally and remotely.
3. **Revert the merge commit** on `main` if the release introduced bad code:
   ```bash
   git revert -m 1 <merge-commit-sha>
   git push origin main
   ```
4. **Notify downstream** -- If the `plugins-released` dispatch was already sent, alert the visualizer repo team to ignore or close any auto-created PRs.

### If only the PR was merged (pipeline still running)

1. **Cancel the running workflow** in GitHub Actions.
2. Revert the merge commit on `main`.
3. The pipeline will not create a tag or release if cancelled before the tag step.

### Phase B (npm): If the package was published

npm packages cannot be deleted after 72 hours. If within the window:

```bash
npm unpublish @salesforce/metadata-plugins@<version>
```

Otherwise, publish a new patch version with the fix or revert.

---

## Version Mismatch Error

**Symptom:** The validate phase of `releasePackage.yml` fails with a version mismatch error.

**Cause:** The version in `package.json` does not match the version derived from the branch name or tag.

**Resolution:**

1. Check that `scripts/prepare-release.js` ran correctly during the Prepare Release workflow.
2. Verify that `package.json` version matches the branch name (e.g., `release/v1.2.3` should have version `1.2.3` in `package.json`).
3. If the version is wrong, close the release PR, fix the version manually or re-run the Prepare Release workflow with the correct inputs.

---

## Tag Already Exists

**Symptom:** The release pipeline fails at the tagging step with "tag already exists."

**Cause:** A tag with the target version already exists, usually from a previous failed or cancelled release attempt.

**Resolution:**

1. Determine if the existing tag points to a valid release:
   ```bash
   git log --oneline -1 v1.2.3
   ```
2. If the tag is from a failed attempt, delete it (see [Manual Tag and Release Deletion](#manual-tag-and-release-deletion)).
3. Re-run the release pipeline.

If the tag is from a legitimate release, you need to bump to a new version instead.

---

## Cross-Repo Dispatch Failed

### Outbound: plugins-released dispatch not received by visualizer repo

**Symptom:** After a successful release, no auto-created PRs appear in the visualizer repo.

**Checks:**

1. **Workflow logs**: Check the "notify upstream" step in `releasePackage.yml` for errors.
2. **Token validity**: The dispatch uses `IDEE_GH_TOKEN`. Verify the token has `repo` scope and has not expired.
3. **Repository target**: Confirm the dispatch targets the correct visualizer repository.
4. **Visualizer repo workflows**: Check that the visualizer repo has a workflow listening for `plugins-released` events.

**Manual workaround:**

```bash
# Trigger the dispatch manually via GitHub API
curl -X POST \
  -H "Authorization: token $IDEE_GH_TOKEN" \
  -H "Accept: application/vnd.github.v3+json" \
  https://api.github.com/repos/<org>/<visualizer-repo>/dispatches \
  -d '{"event_type":"plugins-released","client_payload":{"version":"1.2.3"}}'
```

### Inbound: core-sdk-released dispatch not triggering prepareRelease.yml

**Symptom:** A core-sdk release happened in the visualizer repo but no PR was auto-created here.

**Checks:**

1. **Visualizer repo logs**: Verify the "notify downstream" step in the core-sdk release workflow sent the dispatch.
2. **This repo's workflows**: Confirm `prepareRelease.yml` has a `repository_dispatch` trigger for `core-sdk-released`.
3. **Token**: The visualizer repo uses `IDEE_GH_TOKEN` to dispatch. Verify it has access to this repo.

**Manual workaround:** Run the Prepare Release workflow manually via `workflow_dispatch`, providing the new core-sdk version.

---

## Build Failures with file: deps

**Symptom:** The build-and-test phase fails with errors related to `file:` dependencies, such as missing modules from `@salesforce/metadata-core-sdk`.

**Cause:** The CI pipeline requires a side-by-side checkout of the visualizer repo so that `file:` references in `devDependencies` resolve correctly.

**Checks:**

1. **Side-by-side checkout**: Verify the workflow checks out the visualizer repo adjacent to this repo. The expected directory structure is:
   ```
   parent/
     salesforce-metadata-plugins/    # this repo
     salesforce-metadata-visualizer/  # visualizer repo (or similar name)
   ```
2. **Visualizer repo access**: The checkout uses `IDEE_GH_TOKEN`. Verify the token has read access to the visualizer repo.
3. **Branch alignment**: If the visualizer repo recently changed its default branch or directory structure, the checkout path may be wrong.
4. **core-sdk build**: The `file:` dep points to a built artifact in the visualizer repo. Ensure core-sdk has been built (e.g., `npm run build` in the core-sdk package).

**Local debugging:**

```bash
# Replicate the CI layout locally
cd ~/repos
git clone <visualizer-repo-url>
cd salesforce-metadata-plugins
npm install
npm run build
```

---

## Expired svc-idee-bot SSO

**Symptom:** Workflow steps that authenticate as `svc-idee-bot` fail with SSO or authentication errors.

**Details:**

- Bot account: `svc-idee-bot` / `svc_idee_bot@salesforce.com`
- Used for: Git operations (commits, tags) and cross-repo dispatches via `IDEE_GH_TOKEN`

**Resolution:**

1. **Re-authenticate SSO**: The bot's SSO session may need renewal. Contact your org admin or the team managing the `svc-idee-bot` account.
2. **Token rotation**: If `IDEE_GH_TOKEN` has expired, generate a new token with `repo` scope and update the repository secret in GitHub Settings > Secrets and variables > Actions.
3. **Verify token scopes**: Ensure the token has at minimum:
   - `repo` (full control of private repositories)
   - This is needed for both reading the visualizer repo (side-by-side checkout) and sending `repository_dispatch` events.

---

## Manual Tag and Release Deletion

Use this procedure to clean up tags and releases from failed or erroneous release attempts.

### Delete a GitHub Release

1. Navigate to the repository's **Releases** page.
2. Find the release to delete.
3. Click the release title to open it.
4. Click **Delete** (top right).
5. Confirm deletion.

Or via CLI:

```bash
# List releases to find the ID
gh release list

# Delete a release
gh release delete v1.2.3 --yes
```

### Delete a git tag

```bash
# Delete remote tag
git push origin --delete v1.2.3

# Delete local tag
git tag -d v1.2.3
```

### Important notes

- Deleting a tag does **not** delete the associated GitHub Release (and vice versa). You must delete both separately.
- If the `plugins-released` dispatch was already sent, downstream PRs in the visualizer repo may need to be closed manually.
- After cleanup, you can re-run the release with the same version number.
