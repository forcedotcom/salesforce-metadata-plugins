#!/usr/bin/env node

/**
 * label-pr.mjs — Apply path-based PR labels.
 *
 * Reads label definitions from ../labels.mjs, lists the files changed in the
 * current pull request, and for every label that declares `paths`:
 *   - applies the label if any changed file matches one of its glob patterns
 *   - removes the label otherwise
 *
 * Labels are created/updated from the definition (color, description) before
 * being applied, so labels.mjs stays the source of truth.
 *
 * When any label matches, a single sticky PR comment lists the matched labels
 * and the files behind them (deleted again once nothing matches). Labels marked
 * `fail: true` also @-mention + request review from their `owners`, and make the
 * job exit 1 — the check is not required, so this flags the PR without blocking
 * it; CODEOWNERS approval is the merge gate.
 *
 * Environment (provided automatically by GitHub Actions):
 *   GITHUB_TOKEN       — token with pull-requests: write
 *   GITHUB_REPOSITORY  — "owner/repo"
 *   GITHUB_EVENT_PATH  — path to the event payload JSON
 */

import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { labels } from '../labels.mjs';

const MARKER = '<!-- e2e-contract-labeler -->';

/** Convert a glob (supporting * and **) into an anchored RegExp. */
export function globToRegExp(glob) {
  const escaped = glob.replace(/[.+?^${}()|[\]\\]/g, '\\$&'); // escape regex specials, keep * and /
  const withGlobs = escaped
    .replace(/\*\*/g, '\u0000') // ** -> placeholder
    .replace(/\*/g, '[^/]*') // * -> anything but a slash
    .replace(/\u0000/g, '.*'); // placeholder -> anything
  return new RegExp(`^${withGlobs}$`);
}

/** Map each path-driven label to the changed files it matches (empty = no match). */
export function classify(changed, defs = labels) {
  return defs
    .filter((label) => label.paths?.length) // manual labels are not path-driven
    .map((label) => {
      const matchers = label.paths.map(globToRegExp);
      return { label, files: changed.filter((file) => matchers.some((re) => re.test(file))) };
    });
}

/** Owners to request review from: union over matched `fail` labels. */
export function ownersToTag(matches) {
  const owners = matches
    .filter((m) => m.files.length && m.label.fail)
    .flatMap((m) => m.label.owners ?? []);
  return [...new Set(owners)];
}

/** Split `@user` / `@org/team` handles into the requested_reviewers payload. */
export function reviewerPayload(owners, author) {
  const reviewers = [];
  const team_reviewers = [];
  for (const o of owners) {
    const handle = o.replace(/^@/, '');
    if (handle.includes('/')) team_reviewers.push(handle.split('/')[1]);
    else if (handle !== author) reviewers.push(handle);
  }
  return { reviewers, team_reviewers };
}

/** Sticky comment body for the matched labels, or null when nothing matched. */
export function renderComment(matches) {
  const hits = matches.filter((m) => m.files.length);
  if (!hits.length) return null;
  const md = [MARKER, '### Contract / e2e change labels', ''];
  for (const { label, files } of hits) {
    md.push(`**\`${label.name}\`** — ${label.description}`);
    if (label.fail) {
      const cc = label.owners?.length ? ` cc ${label.owners.join(' ')}` : '';
      md.push(`> Needs CODEOWNER approval before merge.${cc}`);
    }
    for (const f of files) md.push(`- \`${f}\``);
    md.push('');
  }
  return md.join('\n');
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  const repository = process.env.GITHUB_REPOSITORY;
  const eventPath = process.env.GITHUB_EVENT_PATH;

  if (!token || !repository || !eventPath) {
    console.error('Missing GITHUB_TOKEN, GITHUB_REPOSITORY, or GITHUB_EVENT_PATH.');
    process.exit(1);
  }

  const [owner, repo] = repository.split('/');
  const event = JSON.parse(readFileSync(eventPath, 'utf8'));
  const prNumber = event.pull_request?.number;
  const author = event.pull_request?.user?.login;

  if (!prNumber) {
    console.log('Not a pull_request event — nothing to do.');
    return;
  }

  const API = 'https://api.github.com';
  const baseHeaders = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  /** Call the GitHub REST API. Returns the Response; 404 is not treated as fatal. */
  async function gh(path, options = {}) {
    const res = await fetch(`${API}${path}`, {
      ...options,
      headers: { ...baseHeaders, ...(options.headers ?? {}) },
    });
    if (!res.ok && res.status !== 404) {
      throw new Error(`${options.method ?? 'GET'} ${path} -> ${res.status}: ${await res.text()}`);
    }
    return res;
  }

  /** Fetch every page of a list endpoint. */
  async function list(path) {
    const items = [];
    for (let page = 1; ; page++) {
      const res = await gh(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
      const batch = await res.json();
      items.push(...batch);
      if (batch.length < 100) break;
    }
    return items;
  }

  /** Create or update a label from its definition so color/description match. */
  async function ensureLabel(label) {
    const body = JSON.stringify({ color: label.color, description: label.description ?? '' });
    const update = await gh(`/repos/${owner}/${repo}/labels/${encodeURIComponent(label.name)}`, {
      method: 'PATCH',
      body,
    });
    if (update.status === 404) {
      await gh(`/repos/${owner}/${repo}/labels`, {
        method: 'POST',
        body: JSON.stringify({
          name: label.name,
          color: label.color,
          description: label.description ?? '',
        }),
      });
    }
  }

  const changed = (await list(`/repos/${owner}/${repo}/pulls/${prNumber}/files`)).map(
    (f) => f.filename
  );
  console.log(`Changed files (${changed.length}):`);
  for (const f of changed) console.log(`  ${f}`);

  const matches = classify(changed);

  for (const { label, files } of matches) {
    if (files.length) {
      await ensureLabel(label);
      await gh(`/repos/${owner}/${repo}/issues/${prNumber}/labels`, {
        method: 'POST',
        body: JSON.stringify({ labels: [label.name] }),
      });
      console.log(`Applied: "${label.name}"`);
    } else {
      await gh(
        `/repos/${owner}/${repo}/issues/${prNumber}/labels/${encodeURIComponent(label.name)}`,
        {
          method: 'DELETE',
        }
      );
      console.log(`Removed (if present): "${label.name}"`);
    }
  }

  // Sticky comment — one per PR, found by MARKER; removed when nothing matches.
  const body = renderComment(matches);
  const existing = (await list(`/repos/${owner}/${repo}/issues/${prNumber}/comments`)).find((c) =>
    c.body?.includes(MARKER)
  );
  if (body && existing) {
    await gh(`/repos/${owner}/${repo}/issues/comments/${existing.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ body }),
    });
  } else if (body) {
    await gh(`/repos/${owner}/${repo}/issues/${prNumber}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    });
  } else if (existing) {
    await gh(`/repos/${owner}/${repo}/issues/comments/${existing.id}`, { method: 'DELETE' });
  }

  // Request review from owners of matched `fail` labels. Best-effort: an unknown
  // team or the author being an owner returns 422 — warn, don't mask the result.
  const owners = ownersToTag(matches);
  if (owners.length) {
    try {
      await gh(`/repos/${owner}/${repo}/pulls/${prNumber}/requested_reviewers`, {
        method: 'POST',
        body: JSON.stringify(reviewerPayload(owners, author)),
      });
      console.log(`Requested review from: ${owners.join(', ')}`);
    } catch (error) {
      console.warn(
        `::warning::Could not request review from ${owners.join(', ')}: ${error.message}`
      );
    }
  }

  const failing = matches.filter((m) => m.files.length && m.label.fail);
  if (failing.length) {
    for (const { label, files } of failing) {
      console.error(
        `::error::"${label.name}" — needs CODEOWNER approval:\n  ${files.join('\n  ')}`
      );
    }
    process.exitCode = 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
