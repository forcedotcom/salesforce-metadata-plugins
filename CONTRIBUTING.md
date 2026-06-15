# Contributing Guide

Thank you for your interest in contributing to `@salesforce/metadata-plugins`. This project is open to anyone, and the workflow below explains exactly how to submit changes using a fork and a pull request.

## 1. Fork the Repository

To contribute, create your own copy:

1. Open this repository on github.com.
2. Click the **Fork** button in the top-right corner.
3. Select your GitHub account as the destination.
4. GitHub will create your personal fork at:
   `https://github.com/<your-username>/salesforce-metadata-plugins`.

## 2. Clone Your Fork

Clone your personal fork:

```sh
git clone https://github.com/<your-username>/salesforce-metadata-plugins.git
cd salesforce-metadata-plugins
```

Add the original repository as the upstream remote:

```sh
git remote add upstream https://github.com/forcedotcom/salesforce-metadata-plugins.git
```

## 3. Create a Branch

Create a new branch for your work:

```sh
git checkout -b my-feature-name
```

Use a short, descriptive name.

## 4. Make Your Changes

1. Familiarize yourself with the codebase by reading the [README](README.md).
2. Edit the code in your fork.
3. Ensure your changes compile and pass linting (Husky runs hooks on commit).
4. When ready:

```sh
git add .
git commit -m "type: describe your change clearly"
```

### Commit Message Format

The commit message format is: `type: commit message`. Valid types are: `feat`, `fix`, `improvement`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, and `revert`.

## 5. Push Your Branch

```sh
git push origin my-feature-name
```

GitHub will display a **Compare & pull request** button.

## 6. Open a Pull Request

Once your branch is pushed to your fork, open a Pull Request (PR) to propose merging your changes.

### 6.1 Start the Pull Request

**Option A — From the GitHub banner (easiest)**

After pushing your branch, GitHub shows a banner:

> "Compare & pull request"

Click it.

**Option B — Manually**

1. Go to your fork on GitHub: `https://github.com/<your-username>/salesforce-metadata-plugins`
2. Switch to your feature branch.
3. Click the **Pull requests** tab.
4. Click **New pull request**.
5. Click **compare across forks**.

---

### 6.2 Select the Correct Base and Compare Settings

Make sure GitHub is targeting the correct repositories and branches:

- **Base repository:** `forcedotcom/salesforce-metadata-plugins`
- **Base branch:** `main`
- **Head repository:** `<your-username>/salesforce-metadata-plugins`
- **Head branch:** your feature branch (`my-feature-name`)

Correct configuration:

```
base: forcedotcom/salesforce-metadata-plugins → main
compare: <your-username>/salesforce-metadata-plugins → my-feature-name
```

---

### 6.3 PR Title Format

The PR title **must** start with a work item ID followed by a colon and description:

```
W-<workItemId>: <description>
```

Examples:

- `W-12345678: Add flow visualizer plugin`
- `W-87654321: Fix object parser for custom fields`

Avoid generic titles like "Update" or "Fix."

---

### 6.4 PR Body Format

The PR body **must** contain the work item reference in the following format:

```
@W-<workItemId>@
```

This links the PR to the work item for tracking purposes.

Suggested PR body template:

```
## Summary
Brief explanation of what this change adds or improves.

## Work Item
@W-<workItemId>@

## Changes
- List key changes
- Mention new files or docs

## Testing
- Describe how you tested your changes
- Include unit test additions
```

---

### 6.5 Submit the Pull Request

Click **Create pull request**.

---

### 6.6 Automatic Checks

If the repository has CI or linting tools, GitHub will run checks. Fix any failures by updating your branch and pushing again.

---

### 6.7 Discussion & Review

Maintainers may comment, request changes, or ask questions. When we review your pull request, we will create a feature branch from your code to trigger the required checks.

To update your PR:

```sh
git add .
git commit -m "type: address review feedback"
git push
```

Your PR updates automatically.

## 7. Address Review Feedback

If maintainers request changes:

```sh
git add .
git commit -m "type: update after review"
git push
```

Your PR updates automatically.

## 8. Keep Your Fork Updated

Sync your fork with the upstream repo before starting new work:

```sh
git checkout main
git pull upstream main
git push origin main
```

## 9. Merge

A maintainer will merge your PR after approval. Pull request merging is restricted to **squash & merge only**.

## CLA

External contributors will be required to sign a Contributor's License Agreement. You can do so by going to https://cla.salesforce.com/sign-cla.

## Summary

- Fork the repo.
- Clone your fork.
- Create a branch.
- Make changes (follow commit message format).
- Push the branch.
- Open a PR (with W-ID in title and body).
- Sign the CLA.
- Respond to feedback.
- Keep your fork updated.
