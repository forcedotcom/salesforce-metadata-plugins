/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { memo } from 'react';
import { VSCODE_TOKENS as V } from '../vscode-tokens';

/**
 * Renders `text`, wrapping any case-insensitive occurrences of `term` in a
 * subtle highlight so a search result reads at a glance which substring matched
 * — the same affordance as find-in-page / VS Code search. No term (or no match)
 * → the text renders untouched.
 *
 * Cosmetic-only: the match wrapper is a `<span>`, not a `<mark>`. Semantic
 * `<mark>` causes VoiceOver/JAWS to announce "highlighted … end highlighted"
 * around every match, which on a search hitting 200 rows becomes hostile
 * verbosity. The visual affordance is the goal, not semantic emphasis, so a
 * styled span carries the sighted highlight without the SR bracketing.
 *
 * Memoized: every row renders at least one `Highlight` for its name; a parent
 * re-render (scroll, unrelated state) would otherwise re-run the whole
 * `indexOf` loop and rebuild the parts array for each row. Props are strings
 * so shallow-equal is exact.
 */
function HighlightImpl({ text, term }: { text: string; term: string }) {
  const q = term.trim();
  if (!q) return <>{text}</>;
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const parts: React.ReactNode[] = [];
  let i = 0;
  let hit = lower.indexOf(needle);
  if (hit < 0) return <>{text}</>;
  let k = 0;
  while (hit >= 0) {
    if (hit > i) parts.push(text.slice(i, hit));
    parts.push(
      <span
        key={k++}
        style={{
          backgroundColor: `color-mix(in srgb, ${V.statusPositive} 28%, transparent)`,
          color: 'inherit',
          borderRadius: 2,
          padding: '0 1px',
        }}
      >
        {text.slice(hit, hit + needle.length)}
      </span>
    );
    i = hit + needle.length;
    hit = lower.indexOf(needle, i);
  }
  if (i < text.length) parts.push(text.slice(i));
  return <>{parts}</>;
}

export const Highlight = memo(HighlightImpl);
