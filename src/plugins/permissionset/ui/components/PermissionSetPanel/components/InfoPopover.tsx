/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Info } from './icons';
import { VSCODE_TOKENS as V } from '../vscode-tokens';
import { srOnly } from '../styles';

/**
 * A click-to-toggle info bubble. Preferred over a hover `title` for anything
 * more than a one-word gloss: it works on touch and keyboard, stays open so the
 * text can be read at leisure (and selected/copied), and closes on outside
 * click or Escape. `text` is the explanation shown in the popover.
 *
 * WCAG 1.4.13 (Content on Hover or Focus) requires hover-mode tooltips to be:
 * - **Hoverable**: the pointer can move onto the tooltip surface without it
 *   disappearing. We track hover on the whole wrapper (icon + surface) so
 *   entering the surface keeps `open` true.
 * - **Dismissable**: Escape closes it while focus is on the trigger.
 * - **Persistent**: it stays visible until dismissed / blurred / hover leaves.
 * The tooltip surface is ALWAYS rendered (visually hidden when closed) so
 * `aria-describedby` can be a static reference — screen readers announce the
 * description as soon as focus reaches the trigger, regardless of `open`.
 */
// Walk up the DOM tree looking for the nearest ancestor that actually clips
// horizontally (overflow-x: auto/scroll/hidden). That element — not the
// viewport — is the real boundary the popover must stay inside; the viewport
// only becomes the boundary when nothing above clips.
function findClippingAncestor(el: HTMLElement): HTMLElement | null {
  let node: HTMLElement | null = el.parentElement;
  while (node && node !== document.body) {
    const style = getComputedStyle(node);
    const ox = style.overflowX;
    if (ox === 'auto' || ox === 'scroll' || ox === 'hidden') return node;
    node = node.parentElement;
  }
  return null;
}

export function InfoPopover({
  text,
  label,
  openOnHover = false,
}: {
  text: string;
  label: string;
  openOnHover?: boolean;
}) {
  const [open, setOpen] = useState(false);
  // Anchor the surface to the trigger's right edge when there isn't enough
  // room to open it leftward without spilling past the viewport. The 320px
  // surface used to force horizontal page overflow whenever the trigger sat
  // near the right side of a narrow panel.
  const [anchorRight, setAnchorRight] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const tooltipId = useId();

  // Decide flip synchronously before paint so the surface never briefly renders
  // past the viewport edge (which would force horizontal page scroll). Measure
  // against the nearest scrolling/clipping ancestor rather than the viewport:
  // when the popover lives inside a horizontally-scrolling container (e.g. the
  // Object Settings table on a narrow panel) the viewport-width test overstates
  // the visible area and lets the popover overflow the clipped edge. Re-run on
  // container/window resize so a panel drag while the popover is still open
  // flips the anchor rather than leaving it stuck at its initial side.
  useLayoutEffect(() => {
    if (!open || !ref.current) return;
    const el = ref.current;
    const clipper = findClippingAncestor(el);

    const recompute = () => {
      const rect = el.getBoundingClientRect();
      const clipRect = clipper ? clipper.getBoundingClientRect() : null;
      const rightEdge = clipRect ? clipRect.right : window.innerWidth;
      const leftEdge = clipRect ? clipRect.left : 0;
      const available = rightEdge - leftEdge;
      const surfaceWidth = Math.min(320, available * 0.8);
      setAnchorRight(rect.left + surfaceWidth > rightEdge - 8);
    };
    recompute();

    const ro = new ResizeObserver(recompute);
    ro.observe(document.documentElement);
    if (clipper) ro.observe(clipper);
    window.addEventListener('resize', recompute);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', recompute);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // Outside-pointer dismissal applies to both click and hover modes: on
    // hover, if the pointer leaves without hitting the surface (mouseleave on
    // wrapper covers this) we'll close via onMouseLeave; the mousedown listener
    // catches taps that skip mouseleave (touch → click on iOS).
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Hover mode: enter/leave listeners on the wrapper (which contains both the
  // trigger and the surface) so the tooltip stays open while the pointer moves
  // onto its own body. Focus/blur mirror hover for keyboard users.
  const hoverHandlers = openOnHover
    ? {
        onMouseEnter: () => setOpen(true),
        onMouseLeave: () => setOpen(false),
        onFocus: () => setOpen(true),
        onBlur: () => setOpen(false),
      }
    : {};

  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex' }} {...hoverHandlers}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={openOnHover ? undefined : open}
        // Always reference the tooltip id — the surface is in the DOM even when
        // hidden, so AT announces the description with the trigger's name
        // regardless of `open`. Avoids the WCAG failure where a hover-only
        // tooltip's description becomes unreachable between hovers.
        aria-describedby={tooltipId}
        // The click-toggle branch behaves like a disclosure/dialog (stays open
        // until dismissed) so it advertises that popup relationship. The hover
        // branch renders `role="tooltip"`, where `aria-haspopup` is not
        // appropriate — a tooltip isn't a popup surface.
        aria-haspopup={openOnHover ? undefined : 'dialog'}
        onClick={() => !openOnHover && setOpen((o) => !o)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          padding: 0,
          border: 'none',
          background: 'transparent',
          color: V.statusWarning,
          cursor: 'pointer',
        }}
      >
        <Info size={14} strokeWidth={2.5} aria-hidden="true" />
      </button>
      {/* Surface always mounted so `aria-describedby` above resolves. When
          closed we route it off-screen via `srOnly` (still in the a11y tree,
          so SR gets the description with the trigger) rather than unmounting. */}
      <div
        id={tooltipId}
        role="tooltip"
        style={
          open
            ? {
                position: 'absolute',
                top: 'calc(100% + 6px)',
                ...(anchorRight ? { right: 0 } : { left: 0 }),
                zIndex: 10,
                width: 320,
                maxWidth: '80vw',
                padding: `${V.spacingSm}px ${V.spacingMd}px`,
                backgroundColor: V.bgElevated,
                border: `1px solid ${V.borderDefault}`,
                borderRadius: V.radiusMd,
                boxShadow: V.shadowMd,
                fontSize: V.fontSizeSm,
                fontWeight: 400,
                color: V.textSecondary,
                lineHeight: 1.5,
                whiteSpace: 'normal',
                textTransform: 'none',
                letterSpacing: 0,
              }
            : srOnly
        }
      >
        {text}
      </div>
    </span>
  );
}
