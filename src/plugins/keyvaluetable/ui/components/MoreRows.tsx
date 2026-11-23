/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useEffect, useRef, useState } from 'react';
import { VSCODE_TOKENS as V } from './tokens';

/** Rows mounted at first, and added each time the end of the table scrolls into view. */
export const PAGE_SIZE = 100;

/** How many of `total` rows to render now, and a way to render another page. */
export function usePagedCount(total: number): { shown: number; more: () => void } {
  // Without IntersectionObserver nothing would ever load the next page, so show everything.
  const [count, setCount] = useState(
    typeof IntersectionObserver === 'undefined' ? Infinity : PAGE_SIZE
  );
  return {
    shown: Math.min(count, total),
    more: () => setCount((c) => c + PAGE_SIZE),
  };
}

/**
 * Invisible last table row while rows remain. Scrolling it into view loads the next page
 * (infinite scroll); with no `IntersectionObserver` every row is rendered up front instead.
 */
export function MoreRows({
  shown,
  total,
  colSpan,
  onMore,
}: {
  shown: number;
  total: number;
  colSpan: number;
  onMore: () => void;
}) {
  const ref = useRef<HTMLTableCellElement>(null);
  const onMoreRef = useRef(onMore);
  onMoreRef.current = onMore;

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }
    // No explicit root: intersection is clipped by the section's scroll region.
    const observer = new IntersectionObserver((hits) => {
      if (hits.some((h) => h.isIntersecting)) {
        onMoreRef.current();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
    // Re-observe after each page, or when more rows appear, so a still-visible sentinel keeps loading.
  }, [shown, total]);

  if (shown >= total) {
    return null;
  }
  return (
    <tr aria-hidden="true">
      <td ref={ref} colSpan={colSpan} style={{ padding: 0, height: V.spacingMd }} />
    </tr>
  );
}
