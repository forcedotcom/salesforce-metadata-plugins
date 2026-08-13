/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import * as fs from 'fs';
import * as path from 'path';
import { MAX_EDGE_LABEL_CODE_POINTS, truncateEdgeLabel } from '../ui/components/Edge';

/**
 * Edge line-STYLE contract asserted against the shipped stylesheet (PR#45
 * [6542617]). The dash pattern lives only in CSS — the `.edge-path--<kind>`
 * class is always applied by `Edge.tsx` regardless — so the fault-vs-loop-back
 * distinction can only be verified by reading `styles.css`. Reads the file with
 * `fs` like the layout determinism test reads its sample fixture.
 *
 * Scheme (Session 14): fault = DASHED (the only dashed kind); loop-back = SOLID
 * (distinguished instead by its curved bezier routing); sequence = SOLID.
 */
const STYLES_PATH = path.join(__dirname, '..', 'ui', 'styles.css');

/** Extract the declaration body of a single CSS rule by exact selector. */
function ruleBody(css: string, selector: string): string | null {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // `(?![\w-])` prevents `.edge-path` from matching the `.edge-path--*` variants.
  const match = css.match(new RegExp(`${esc}(?![\\w-])\\s*\\{([^}]*)\\}`));
  return match ? match[1] : null;
}

describe('edge styles ([6542617] fault dashed, loop-back solid)', () => {
  const css = fs.readFileSync(STYLES_PATH, 'utf-8');

  it('fault edges carry a dash pattern', () => {
    const fault = ruleBody(css, '.edge-path--fault');
    expect(fault).not.toBeNull();
    expect(fault as string).toMatch(/stroke-dasharray/);
  });

  it('loop-back edges are solid (no dash) — distinct via curved routing only', () => {
    const loopBack = ruleBody(css, '.edge-path--loop-back');
    // Either the now-redundant rule is removed, or it defines no dash.
    const hasDash = loopBack !== null && /stroke-dasharray/.test(loopBack);
    expect(hasDash).toBe(false);
  });
});

describe('edge labels', () => {
  it('keeps short labels and truncates long labels by Unicode code point', () => {
    expect(truncateEdgeLabel('Approved')).toBe('Approved');

    const long = '😀'.repeat(MAX_EDGE_LABEL_CODE_POINTS + 5);
    const truncated = truncateEdgeLabel(long);
    expect(Array.from(truncated)).toHaveLength(MAX_EDGE_LABEL_CODE_POINTS);
    expect(truncated.endsWith('…')).toBe(true);
    expect(truncated).not.toContain('\ud83d…');
  });
});
