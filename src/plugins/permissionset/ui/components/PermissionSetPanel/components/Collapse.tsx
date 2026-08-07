/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { REVEAL_TRANSITION } from '../constants';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

/**
 * A CSS-grid `0fr → 1fr` height collapse — the one technique that tweens height
 * reliably without measuring the DOM. Children stay mounted so BOTH expand and
 * collapse ease smoothly; the inner wrapper hides the overflow while it slides.
 * Honors `prefers-reduced-motion` by snapping instantly instead of tweening.
 */
export function Collapse({
  open,
  children,
  id,
  labelledBy,
}: {
  open: boolean;
  children: React.ReactNode;
  id?: string;
  labelledBy?: string;
}) {
  const reducedMotion = usePrefersReducedMotion();
  return (
    <div
      id={id}
      // role="group" + aria-labelledby ties the animated body back to the
      // disclosure trigger whose aria-controls points here, so AT users hear
      // the trigger's label as they enter the revealed content.
      role={labelledBy ? 'group' : undefined}
      aria-labelledby={labelledBy}
      // `inert` when closed removes the collapsed content from the a11y tree
      // and tab order — the CSS grid tween hides it visually but doesn't stop
      // focus/SR navigation on its own. Attribute-spread pattern works around
      // React 18 not knowing about `inert` in its typing.
      {...(!open ? { inert: '' } : {})}
      style={{
        display: 'grid',
        gridTemplateRows: open ? '1fr' : '0fr',
        opacity: open ? 1 : 0,
        transition: reducedMotion ? 'none' : REVEAL_TRANSITION,
      }}
    >
      <div style={{ overflow: 'hidden', minHeight: 0 }}>{children}</div>
    </div>
  );
}
