/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useId } from 'react';
import { ChevronRight } from './icons';
import { VSCODE_TOKENS as V } from '../vscode-tokens';
import { FONT } from '../constants';
import { CountBadge } from './CountBadge';
import { ScrollBody } from './ScrollBody';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

/**
 * A section shell: a collapsible header (chevron + title + count badge) on the
 * left, then a body that scrolls independently up to a max height so long
 * sections don't push the rest of the page away. The whole header row toggles
 * collapse. Finding rows across (or within) sections is handled by the single
 * global search up top, so a section carries no filter box of its own.
 *
 * `sectionRef` is attached to the outer wrapper so the overview's "Contains"
 * chips can scroll a section into view.
 */
export function Section({
  title,
  count,
  open,
  onToggle,
  sectionRef,
  highlighted,
  maxBodyHeight,
  children,
}: {
  title: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  sectionRef?: (el: HTMLDivElement | null) => void;
  highlighted?: boolean;
  maxBodyHeight?: number;
  children: React.ReactNode;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const bodyId = useId();
  const headingId = useId();
  return (
    <div
      ref={sectionRef}
      role="region"
      aria-labelledby={headingId}
      style={{
        // Transient jump-to highlight: a faint blue ring + tint (same language
        // as a selected data-model card) that fades out via the CSS transition
        // once `highlighted` flips back to false ~1.5s after the chip click.
        border: `1px solid ${highlighted ? V.interactivePrimary : V.borderDefault}`,
        borderRadius: V.radiusLg,
        backgroundColor: V.bgSurface,
        overflow: 'hidden',
        scrollMarginTop: V.spacingLg,
        boxShadow: highlighted
          ? `0 0 0 3px color-mix(in srgb, ${V.interactivePrimary} 30%, transparent)`
          : '0 0 0 0 transparent',
        transition: reducedMotion ? 'none' : 'box-shadow 700ms ease, border-color 700ms ease',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: V.spacingMd,
          flexWrap: 'wrap',
        }}
      >
        {/* Heading wraps the button (rather than the reverse) so the button's
            content model stays valid HTML — `<h3>` is not phrasing content and
            can't legally sit inside a `<button>`. This also gives the region's
            `aria-labelledby` a real heading id to point at. */}
        <h3
          id={headingId}
          // tabIndex={-1} lets jump-to-section (from a "Contains" chip) call
          // .focus() on the heading after scroll, so the next Tab starts from
          // the destination rather than wherever the trigger left focus.
          tabIndex={-1}
          style={{ margin: 0, flex: 1, outline: 'none' }}
        >
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={bodyId}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: V.spacingSm,
              padding: `${V.spacingMd}px ${V.spacingLg}px`,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              textAlign: 'left',
              fontFamily: FONT,
              fontSize: V.fontSizeLg,
              fontWeight: 700,
              color: V.textBright,
            }}
          >
            <span aria-hidden="true" style={{ display: 'inline-flex', color: V.textSecondary }}>
              <ChevronRight
                size={16}
                style={{
                  transition: reducedMotion ? 'none' : 'transform 240ms cubic-bezier(0.4, 0, 0.2, 1)',
                  transform: open ? 'rotate(90deg)' : 'rotate(0deg)',
                }}
              />
            </span>
            {title}
            <CountBadge count={count} />
          </button>
        </h3>
      </div>
      {/* Body reveal uses the same CSS-grid 0fr→1fr collapse as the nested
          field rows, so a section eases open/closed rather than snapping. The
          body stays mounted (not gated on `open`) so the transition plays in
          BOTH directions — unmounting on collapse would make closing snap.

          When collapsed we mark the body `inert`: opacity/height alone don't
          remove content from the accessibility tree, so without this a
          keyboard user could tab INTO invisible rows and a screen reader could
          navigate them via headings. `inert` removes focusability AND SR
          navigation without disturbing the CSS-grid tween. The outer `region`
          already carries `aria-labelledby`, so a duplicate `role="group"` on
          this body was double-labelling — removed. */}
      <div
        id={bodyId}
        // `inert` isn't in React 18's HTML attribute types, but the DOM honors
        // it as a plain attribute. Spread only when closed so the attribute
        // isn't present in the open state.
        {...(!open ? { inert: '' } : {})}
        style={{
          display: 'grid',
          gridTemplateRows: open ? '1fr' : '0fr',
          opacity: open ? 1 : 0,
          transition: reducedMotion
            ? 'none'
            : 'grid-template-rows 300ms cubic-bezier(0.4, 0, 0.2, 1), opacity 220ms ease',
        }}
      >
        <div style={{ overflow: 'hidden', minHeight: 0 }}>
          <ScrollBody maxHeight={maxBodyHeight}>{children}</ScrollBody>
        </div>
      </div>
    </div>
  );
}
