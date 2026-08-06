/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useEffect, useRef, useState } from 'react';
import { VSCODE_TOKENS as V } from '../vscode-tokens';

/**
 * The scrollable section body with a bottom edge-fade affordance: a soft
 * gradient at the bottom while more rows exist below the fold, cueing that the
 * list scrolls. It tracks scroll position (and content/size changes) so it only
 * shows when content is actually hidden below — a short or fully-scrolled
 * section shows none. Only the bottom edge fades (not the top) because the
 * section tables pin a sticky header at the top that a fade would dim. The
 * overlay is pointer-events:none so it never blocks clicks on the rows beneath.
 */
export function ScrollBody({
  children,
  maxHeight = 320,
}: {
  children: React.ReactNode;
  maxHeight?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const { scrollTop, scrollHeight, clientHeight } = el;
      setHasMoreBelow(scrollTop + clientHeight < scrollHeight - 1);
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, []);

  return (
    <div style={{ position: 'relative' }}>
      <div ref={ref} style={{ maxHeight, overflow: 'auto' }}>
        {children}
      </div>
      {hasMoreBelow && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: 32,
            pointerEvents: 'none',
            zIndex: 3,
            background: `linear-gradient(to top, ${V.bgSurface}, transparent)`,
          }}
        />
      )}
    </div>
  );
}
