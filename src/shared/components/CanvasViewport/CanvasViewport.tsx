/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  VIEWPORT_TOKENS as V,
  clampZoom,
  clampPan as clampPanPure,
  fitZoom as fitZoomPure,
  resolveKeyAction,
  wheelDeltaToPixels,
  type ViewportSize,
  type PanOffset,
} from './viewportTheme.js';

/**
 * Shared interactive canvas viewport. The content is supplied via a render prop
 * and positioned/scaled by the host with
 * `transform: translate(pan) scale(zoom); transformOrigin: 0 0`.
 * Plugin-agnostic — used by the flow and flow-intent canvases.
 *
 * Interaction:
 * - Drag (mouse, touch or pen — Pointer Events) pans. Panning is bounded so the
 *   content can never be dragged fully off-screen (see {@link clampPanPure}).
 * - An unmodified wheel / trackpad scroll over the viewport also pans (and is
 *   `preventDefault`ed, so the page itself never scrolls behind it). This suits
 *   a full-height canvas; a modifier-wheel (⌘/alt) or pinch zooms instead.
 * - Keyboard: the viewport is focusable. Arrow keys pan, `+`/`=` and `-` zoom,
 *   and `0` fits the whole flow to view (WCAG 2.1.1 — every pointer interaction
 *   has a keyboard equivalent). The key map is the pure {@link resolveKeyAction}.
 * - Fits the whole content to view on load, and re-fits when `resetKey` changes
 *   UNTIL the user first pans or zooms. After any manual interaction the user's
 *   view is preserved across updates (so a live edit can't yank the view), until
 *   they press `0` / the reset button, which fits and resumes auto-fit.
 */

/**
 * Inline chrome icons (no third-party icon dependency). Each is a small
 * stroke-based glyph following the lucide geometry the reference used, sized by
 * the `size` prop and inheriting `currentColor` from the button.
 */
interface IconProps {
  size?: number;
}
const svgBase = (size: number): React.SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
});

function IconList({ size = 17 }: IconProps) {
  return (
    <svg {...svgBase(size)}>
      <line x1="8" y1="6" x2="21" y2="6" />
      <line x1="8" y1="12" x2="21" y2="12" />
      <line x1="8" y1="18" x2="21" y2="18" />
      <line x1="3" y1="6" x2="3.01" y2="6" />
      <line x1="3" y1="12" x2="3.01" y2="12" />
      <line x1="3" y1="18" x2="3.01" y2="18" />
    </svg>
  );
}

function IconZoomOut({ size = 17 }: IconProps) {
  return (
    <svg {...svgBase(size)}>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
      <line x1="8" y1="11" x2="14" y2="11" />
    </svg>
  );
}

function IconZoomIn({ size = 17 }: IconProps) {
  return (
    <svg {...svgBase(size)}>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
      <line x1="11" y1="8" x2="11" y2="14" />
      <line x1="8" y1="11" x2="14" y2="11" />
    </svg>
  );
}

function IconPlus({ size = 14 }: IconProps) {
  return (
    <svg {...svgBase(size)}>
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function IconMinus({ size = 14 }: IconProps) {
  return (
    <svg {...svgBase(size)}>
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function IconMaximize({ size = 14 }: IconProps) {
  return (
    <svg {...svgBase(size)}>
      <path d="M15 3h6v6" />
      <path d="M9 21H3v-6" />
      <path d="M21 3l-7 7" />
      <path d="M3 21l7-7" />
    </svg>
  );
}

export interface CanvasViewportProps {
  contentWidth?: number;
  /**
   * Full content height (raw layout coords). Used together with contentWidth
   * to compute a fit-to-view zoom on initial load so wide/tall flows are
   * visible without manual zoom-out.
   */
  contentHeight?: number;
  /**
   * X (in content coordinates) that should sit at the horizontal center of the
   * viewport. When provided, centering aligns THIS axis on screen instead of
   * centering the full content box — useful when the meaningful axis of the
   * content is offset from the geometric centre of its bounding box (e.g. a
   * diagram whose branches extend asymmetrically to one side). Omit it to centre
   * the full content box.
   */
  contentCenterX?: number;
  children: (state: { zoom: number; pan: { x: number; y: number } }) => React.ReactNode;
  overlayTopRight?: React.ReactNode;
  resetKey?: string | number | null;
  /**
   * Zoom-control chrome style. `default` is the vertical +/−/fit stack at
   * bottom-left. `pill` is a horizontal bottom-right bar (list • − 100% +)
   * matching the Flow designer.
   */
  zoomControlsVariant?: 'default' | 'pill';
  /**
   * Legend overlay. Hidden by default; the pill's leading "list" button toggles
   * it. Rendered inside the viewport's positioning context so a corner-pinned
   * legend stays fixed while the canvas pans/zooms.
   */
  legend?: React.ReactNode;
  /**
   * Free-form overlay always rendered above the canvas (unlike `legend`, this
   * is not gated by the list-button toggle).
   */
  overlay?: React.ReactNode;
  /**
   * Fired when the user presses on the bare canvas (not a node/button/control).
   * Lets the host clear its own selection state so clicking empty space
   * deselects, mirroring the text-selection clear.
   */
  onBackgroundClick?: () => void;
  /**
   * Short accessible name for the focusable viewport region (e.g. "Flow
   * diagram"). The pan/zoom key hints are exposed separately via
   * `aria-describedby`, so this stays a concise name rather than an instruction
   * sentence. Defaults to a generic name.
   */
  ariaLabel?: string;
}

/**
 * Focus ring for the viewport region and the zoom-control buttons. :focus-visible
 * shows the ring for keyboard focus only, so mouse clicks don't flash an outline.
 */
const FOCUS_RING_CSS = `
.mv-canvas-viewport:focus { outline: none; }
.mv-canvas-viewport:focus-visible {
  outline: 2px solid ${V.interactivePrimary};
  outline-offset: -2px;
}
.mv-zoom-bar button:focus { outline: none; }
.mv-zoom-bar button:focus-visible {
  outline: 2px solid ${V.interactivePrimary};
  outline-offset: -2px;
  border-radius: 4px;
}
/*
 * Discoverability (WCAG 3.3.2 / 2.1.1): a sighted keyboard user who focuses the
 * viewport sees the key hints, not just a ring. Shown only for keyboard focus
 * (:focus-visible), so a mouse pan never flashes it. The same text is exposed to
 * assistive tech via aria-describedby, so this visible copy is aria-hidden.
 */
.mv-canvas-viewport__keyhint {
  position: absolute;
  top: 12px;
  left: 12px;
  padding: 4px 8px;
  border-radius: 4px;
  border: 1px solid ${V.borderDefault};
  background: ${V.panelBg};
  color: ${V.textSecondary};
  font-family: ${V.fontFamily};
  font-size: 11px;
  line-height: 1.4;
  pointer-events: none;
  opacity: 0;
  transition: opacity 120ms ease;
}
.mv-canvas-viewport:focus-visible ~ .mv-canvas-viewport__keyhint {
  opacity: 1;
}
`;

// Standard visually-hidden style: present for assistive tech, off-screen for
// sighted users. Shared by the key-hint and zoom-level live regions.
const VISUALLY_HIDDEN: React.CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  border: 0,
  padding: 0,
  margin: -1,
};

// The focus-ring rules are identical for every viewport, so inject a single
// shared <style> into <head> once per document rather than one per instance.
// Idempotent and SSR-safe (no-op without a document, e.g. renderToStaticMarkup).
let focusStyleInjected = false;
function ensureFocusStyle(): void {
  if (focusStyleInjected || typeof document === 'undefined') return;
  focusStyleInjected = true;
  const style = document.createElement('style');
  style.dataset.mvCanvasViewport = 'focus-ring';
  style.textContent = FOCUS_RING_CSS;
  document.head.appendChild(style);
}

export function CanvasViewport({
  contentWidth,
  contentHeight,
  contentCenterX,
  children,
  overlayTopRight,
  resetKey,
  zoomControlsVariant = 'default',
  legend,
  overlay,
  onBackgroundClick,
  ariaLabel = 'Diagram canvas',
}: CanvasViewportProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  // Live-region text for the zoom level. Empty at mount and set ONLY from a
  // user-initiated zoom/fit (button, key, wheel or reset) — never from the
  // programmatic fit-on-load or a re-fit on a live update — so a screen-reader
  // user isn't told "Zoom 43%" for a change they didn't make (WCAG 4.1.3).
  const [zoomAnnouncement, setZoomAnnouncement] = useState('');
  // Legend is hidden until the user clicks the pill's list button.
  const [legendOpen, setLegendOpen] = useState(false);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  // Active drag, keyed by the captured pointer so only that pointer moves/ends
  // the pan. Covers mouse, touch and pen (Pointer Events).
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    panX: number;
    panY: number;
  } | null>(null);

  // Latest zoom / pan mirrored into refs so event handlers and the zoom maths
  // can read current values without being re-created on every change — and so
  // the zoom maths can run OUTSIDE React state updaters, which must stay pure.
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const panRef = useRef(pan);
  panRef.current = pan;

  // True once the user has manually panned or zoomed since the last fit. While
  // false, a resetKey change re-fits (so the view tracks live content). Once
  // true, the user's view is preserved across updates until they fit again.
  const userInteractedRef = useRef(false);

  // Id linking the viewport region to its visually-hidden key-hint text via
  // aria-describedby (the region's name stays a short label — WCAG 2.5.3).
  const hintsId = useId();

  // One shared <style> for the focus ring, injected once per document.
  useEffect(ensureFocusStyle, []);

  // Latest content dims / center axis, read inside the geometry helpers without
  // making them dependencies — so a layout change (e.g. expand/collapse) doesn't
  // recreate the helpers and retrigger the centering effect, which would snap
  // the view.
  const contentWidthRef = useRef(contentWidth);
  contentWidthRef.current = contentWidth;
  const contentHeightRef = useRef(contentHeight);
  contentHeightRef.current = contentHeight;
  const contentCenterXRef = useRef(contentCenterX);
  contentCenterXRef.current = contentCenterX;

  // The live viewport size, or null until it's known and non-empty.
  const measureViewport = useCallback((): ViewportSize | null => {
    const viewport = viewportRef.current;
    if (!viewport) return null;
    const rect = viewport.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return { width: rect.width, height: rect.height };
  }, []);

  /**
   * Clamp a pan against the live viewport + content measurements so the scaled
   * content can't be dragged fully off-screen. A no-op (returns the pan
   * unchanged) until both are known, so initial centering is free. The maths is
   * the pure {@link clampPanPure}; this wrapper just supplies the measurements.
   */
  const clampPan = useCallback(
    (p: PanOffset, z: number): PanOffset => {
      const viewport = measureViewport();
      const cw = contentWidthRef.current;
      const ch = contentHeightRef.current;
      if (!viewport || !cw || !ch) return p;
      return clampPanPure(p, viewport, { width: cw, height: ch }, z);
    },
    [measureViewport]
  );

  // Viewport centre (viewport coords) — the focal point for the zoom buttons so
  // they zoom around the middle of what's on screen, not the content's top-left
  // corner (transformOrigin 0 0), which the clamp would then pull back.
  const viewportCenter = useCallback((): PanOffset | undefined => {
    const viewport = measureViewport();
    return viewport ? { x: viewport.width / 2, y: viewport.height / 2 } : undefined;
  }, [measureViewport]);

  const adjustZoom = useCallback(
    (delta: number, focal?: PanOffset) => {
      // Computed OUTSIDE any setState updater: updaters must be pure, and React
      // Strict Mode invokes them twice. Read the current zoom/pan from refs.
      const currentZoom = zoomRef.current;
      const nextZoom = clampZoom(currentZoom + delta);
      if (nextZoom === currentZoom) return;
      // A manual zoom (button, key or focal wheel) pins the user's view against
      // auto-refit on the next content update, and is announced to screen readers.
      userInteractedRef.current = true;
      setZoomAnnouncement(`Zoom ${Math.round(nextZoom * 100)}%`);
      if (focal) {
        const scale = nextZoom / currentZoom;
        const currentPan = panRef.current;
        setPan(
          clampPan(
            {
              x: focal.x - (focal.x - currentPan.x) * scale,
              y: focal.y - (focal.y - currentPan.y) * scale,
            },
            nextZoom
          )
        );
      }
      setZoom(nextZoom);
    },
    [clampPan]
  );

  const centerView = useCallback(
    (atZoom = 1) => {
      const viewport = measureViewport();
      const width = contentWidthRef.current;
      if (!viewport || !width) {
        setPan({ x: 0, y: 0 });
        return;
      }
      // Prefer aligning the spine axis; fall back to centering the content box.
      // Content is rendered scaled by `atZoom`, so the axis lands at
      // pan.x + axis*zoom — solve for pan.x that puts it at the viewport midpoint.
      const axis = contentCenterXRef.current;
      const x =
        axis !== undefined
          ? viewport.width / 2 - axis * atZoom
          : Math.max(0, (viewport.width - width * atZoom) / 2);
      setPan({ x, y: 24 });
    },
    [measureViewport]
  );

  // Fit the whole content to view (delegates to the pure {@link fitZoomPure}).
  const fitZoom = useCallback((): number => {
    const viewport = measureViewport();
    const width = contentWidthRef.current;
    const height = contentHeightRef.current;
    if (!viewport || !width || !height) return 1;
    return fitZoomPure(viewport, { width, height });
  }, [measureViewport]);

  const resetView = useCallback(() => {
    // An explicit "fit" is the user asking to see the whole flow again, so it
    // clears the interaction flag — auto-fit resumes on the next update.
    userInteractedRef.current = false;
    const z = fitZoom();
    // The reset button / 0 key is user-initiated, so announce the fitted level.
    setZoomAnnouncement(`Zoom ${Math.round(z * 100)}%`);
    setZoom(z);
    centerView(z);
  }, [centerView, fitZoom]);

  // Re-center only when resetKey changes (new content) OR when contentWidth
  // transitions from undefined → defined (first layout has just completed), and
  // only while the user hasn't manually panned/zoomed since the last fit. Once
  // they have, their view is preserved across updates (the re-clamp effect still
  // keeps it in bounds). Expand/collapse keeps the user's pan and zoom too.
  const hasCenteredRef = useRef(false);
  useEffect(() => {
    hasCenteredRef.current = false;
  }, [resetKey]);
  // useLayoutEffect (not useEffect) so the fit-to-view runs BEFORE the browser
  // paints the first frame with the new layout. With plain useEffect, large
  // flows briefly flash at zoom=1/pan=(0,0) before snapping to the fitted view
  // one frame later.
  useLayoutEffect(() => {
    if (hasCenteredRef.current) return;
    if (!contentWidth) return;
    // Mark handled either way, so we don't retry; but only re-fit if the user
    // hasn't taken over the view.
    hasCenteredRef.current = true;
    if (userInteractedRef.current) return;
    const z = fitZoom();
    setZoom(z);
    centerView(z);
    // Intentionally depends only on resetKey + contentWidth; fitZoom/centerView
    // read latest content dims via refs, so they're stable and omitted on purpose.
  }, [resetKey, contentWidth]);

  // Pan via Pointer Events so mouse, touch and pen all work and the drag is
  // captured to the viewport (no window-level listeners / mouseleave needed).
  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      // Primary button / primary touch only.
      if (event.button !== 0) return;
      const target = event.target as HTMLElement;
      if (target.closest('button, a, input, select')) return;
      // Any descendant marked with [data-no-pan] (e.g. draggable cards) opts
      // out of canvas panning so its own drag handler can take over.
      if (target.closest('[data-no-pan]')) return;
      // Pressing empty canvas clears any lingering text selection (e.g. text
      // the user drag-selected from a node card) and deselects the active node,
      // so clicking empty space resets selection state.
      window.getSelection()?.removeAllRanges();
      onBackgroundClick?.();
      event.currentTarget.setPointerCapture(event.pointerId);
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        panX: panRef.current.x,
        panY: panRef.current.y,
      };
      setIsPanning(true);
    },
    [onBackgroundClick]
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const state = dragRef.current;
      if (!state || state.pointerId !== event.pointerId) return;
      userInteractedRef.current = true;
      setPan(
        clampPan(
          {
            x: state.panX + (event.clientX - state.startX),
            y: state.panY + (event.clientY - state.startY),
          },
          zoomRef.current
        )
      );
    },
    [clampPan]
  );

  const handlePointerEnd = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setIsPanning(false);
  }, []);

  // Keyboard equivalents for pan/zoom (WCAG 2.1.1): arrows pan, +/- zoom around
  // the viewport centre, 0 fits to view. Handled only when the viewport (not a
  // control inside it) has focus.
  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget) return;
      const action = resolveKeyAction(event.key, event.shiftKey);
      if (!action) return;
      event.preventDefault();
      switch (action.type) {
        case 'pan':
          userInteractedRef.current = true;
          return setPan((current) =>
            clampPan({ x: current.x + action.dx, y: current.y + action.dy }, zoomRef.current)
          );
        case 'zoom':
          // adjustZoom sets the interaction flag and zooms around the viewport centre.
          return adjustZoom(action.delta, viewportCenter());
        case 'reset':
          return resetView();
      }
    },
    [clampPan, adjustZoom, viewportCenter, resetView]
  );

  useEffect(() => {
    const target = viewportRef.current;
    if (!target) return;
    const handleWheel = (event: WheelEvent) => {
      const rect = target.getBoundingClientRect();
      // Normalise line/page-mode wheels to pixels so a line-mode mouse doesn't
      // pan or zoom by a hair (see {@link wheelDeltaToPixels}).
      const dx = wheelDeltaToPixels(event.deltaX, event.deltaMode, rect.width);
      const dy = wheelDeltaToPixels(event.deltaY, event.deltaMode, rect.height);
      const isPinch = event.ctrlKey;
      const isModifierZoom = event.metaKey || event.altKey;
      if (isPinch || isModifierZoom) {
        event.preventDefault();
        const focal = { x: event.clientX - rect.left, y: event.clientY - rect.top };
        const sensitivity = isPinch ? 0.01 : 0.0025;
        adjustZoom(-dy * sensitivity, focal);
        return;
      }
      // An unmodified wheel / trackpad scroll pans the canvas (documented on the
      // component; this matches the flow canvas's prior behaviour). preventDefault
      // stops the page scrolling behind the viewport.
      event.preventDefault();
      userInteractedRef.current = true;
      setPan((current) => clampPan({ x: current.x - dx, y: current.y - dy }, zoomRef.current));
    };
    target.addEventListener('wheel', handleWheel, { passive: false });
    return () => target.removeEventListener('wheel', handleWheel);
  }, [adjustZoom, clampPan]);

  // Zooming (buttons, keyboard or focal wheel/pinch) changes how much content
  // covers the viewport, so a pan that was in-bounds can fall outside after a
  // zoom-out. Re-clamp against the new zoom. useLayoutEffect so there's no
  // painted frame at the unclamped pan; and when the pan is still valid we
  // return the SAME object so this doesn't force an extra render on every zoom.
  useLayoutEffect(() => {
    setPan((current) => {
      const next = clampPan(current, zoom);
      return next.x === current.x && next.y === current.y ? current : next;
    });
  }, [zoom, clampPan]);

  return (
    <div style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
      {/*
       * The focus ring (which inline styles can't express — :focus-visible) is
       * injected once per document by ensureFocusStyle, not rendered per instance.
       */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: V.canvasBg,
          backgroundImage: `radial-gradient(circle, ${V.dotsColor} 1px, transparent 1.5px)`,
          backgroundSize: '22px 22px',
          pointerEvents: 'none',
        }}
      />
      <div
        ref={viewportRef}
        className="mv-canvas-viewport"
        // role="group" (not "application") keeps screen readers in their normal
        // reading mode: the diagram's full text alternative lives in the DOM
        // (outside this box) and must stay reachable in browse mode. The region
        // carries a short name plus aria-describedby key hints (WCAG 2.5.3); it's
        // still focusable so keyboard users can pan/zoom.
        role="group"
        aria-label={ariaLabel}
        aria-describedby={hintsId}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
        style={{
          position: 'relative',
          height: '100%',
          width: '100%',
          overflow: 'hidden',
          overscrollBehavior: 'contain',
          touchAction: 'none',
          cursor: isPanning ? 'grabbing' : 'grab',
          userSelect: isPanning ? 'none' : 'auto',
        }}
      >
        {children({ zoom, pan })}
      </div>
      {/*
       * Visible key hint for sighted keyboard users, shown only while the
       * viewport has keyboard focus (:focus-visible, via the injected CSS). It
       * follows the viewport in the DOM so the `~` sibling selector can reveal
       * it, and is aria-hidden because the same text reaches assistive tech
       * through aria-describedby below.
       */}
      <div className="mv-canvas-viewport__keyhint" aria-hidden="true">
        Arrow keys pan · + / − zoom · 0 fits
      </div>
      {/* Pan/zoom key hints for the viewport region (via aria-describedby). */}
      <span id={hintsId} style={VISUALLY_HIDDEN}>
        Drag to pan. Arrow keys pan, plus and minus zoom, and 0 fits the diagram to view.
      </span>
      {/* Announces the zoom level to screen readers, but only after a
          user-initiated zoom/fit (empty until then — see zoomAnnouncement). */}
      <span role="status" aria-live="polite" style={VISUALLY_HIDDEN}>
        {zoomAnnouncement}
      </span>
      {overlayTopRight ? (
        // zIndex 25 keeps this chrome (the vibe-edit Select/Selecting toggle)
        // ABOVE the marquee overlay below (.mv-marquee-overlay is position:absolute
        // inset:0 z-index:15 and covers the whole viewport). Without it the overlay's
        // stacking context paints over this auto-z-index sibling regardless of DOM
        // order, intercepting the toggle click so select-mode can't be turned off.
        <div style={{ position: 'absolute', top: 12, right: 12, zIndex: 25 }}>
          {overlayTopRight}
        </div>
      ) : null}
      {overlay}
      {legend && legendOpen ? legend : null}
      {zoomControlsVariant === 'pill' ? (
        <ZoomPill
          zoom={zoom}
          onZoomIn={() => adjustZoom(0.1, viewportCenter())}
          onZoomOut={() => adjustZoom(-0.1, viewportCenter())}
          onReset={resetView}
          onListClick={legend ? () => setLegendOpen((v) => !v) : undefined}
          listActive={legendOpen}
        />
      ) : (
        <ZoomControls
          zoom={zoom}
          onZoomIn={() => adjustZoom(0.1, viewportCenter())}
          onZoomOut={() => adjustZoom(-0.1, viewportCenter())}
          onReset={resetView}
        />
      )}
    </div>
  );
}

/**
 * Horizontal zoom bar pinned bottom-right: [list] | [−] [zoom%] [+].
 * The percentage doubles as a "reset zoom / fit" button. Matches the Flow
 * designer control style.
 */
function ZoomPill({
  zoom,
  onZoomIn,
  onZoomOut,
  onReset,
  onListClick,
  listActive,
}: {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  onListClick?: () => void;
  listActive?: boolean;
}) {
  const iconButton: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: 34,
    width: 38,
    border: 'none',
    backgroundColor: 'transparent',
    color: V.textSecondary,
    cursor: 'pointer',
    fontFamily: V.fontFamily,
  };
  return (
    <div
      className="mv-zoom-bar"
      style={{
        position: 'absolute',
        bottom: 16,
        right: 16,
        display: 'flex',
        alignItems: 'center',
        height: 40,
        padding: '0 4px',
        borderRadius: V.radiusLg,
        border: `1px solid ${V.borderDefault}`,
        backgroundColor: V.panelBg,
        boxShadow: V.panelShadow,
      }}
    >
      {onListClick ? (
        <>
          <button
            type="button"
            onClick={onListClick}
            style={{
              ...iconButton,
              color: listActive ? V.interactivePrimary : V.textSecondary,
            }}
            title="Legend"
            aria-label="Toggle legend"
            aria-pressed={listActive}
          >
            <IconList size={17} />
          </button>
          <span style={{ width: 1, height: 20, backgroundColor: V.borderDefault }} />
        </>
      ) : null}
      <button
        type="button"
        onClick={onZoomOut}
        style={iconButton}
        title="Zoom out"
        aria-label="Zoom out"
      >
        <IconZoomOut size={17} />
      </button>
      <button
        type="button"
        onClick={onReset}
        style={{
          ...iconButton,
          width: 'auto',
          minWidth: 52,
          padding: '0 8px',
          color: V.textPrimary,
          fontSize: 13,
          fontWeight: 600,
          fontVariantNumeric: 'tabular-nums',
        }}
        title="Reset zoom"
        // The visible label is the percentage, so the accessible name must start
        // with it (WCAG 2.5.3 Label in Name) before the "reset" affordance.
        aria-label={`${Math.round(zoom * 100)}%, reset zoom to fit view`}
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        onClick={onZoomIn}
        style={iconButton}
        title="Zoom in"
        aria-label="Zoom in"
      >
        <IconZoomIn size={17} />
      </button>
    </div>
  );
}

function ZoomControls({
  zoom,
  onZoomIn,
  onZoomOut,
  onReset,
}: {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
}) {
  const buttonStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: 28,
    width: 28,
    border: 'none',
    backgroundColor: 'transparent',
    color: V.textPrimary,
    cursor: 'pointer',
    fontFamily: V.fontFamily,
  };
  return (
    <div
      className="mv-zoom-bar"
      style={{
        position: 'absolute',
        bottom: 12,
        left: 12,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        borderRadius: V.radiusMd,
        border: `1px solid ${V.borderDefault}`,
        backgroundColor: V.panelBg,
        boxShadow: V.panelShadow,
      }}
    >
      <button
        type="button"
        onClick={onZoomIn}
        style={{ ...buttonStyle, borderBottom: `1px solid ${V.borderDefault}` }}
        title={`Zoom in (${Math.round(zoom * 100)}%)`}
        aria-label="Zoom in"
      >
        <IconPlus size={14} />
      </button>
      <button
        type="button"
        onClick={onZoomOut}
        style={{ ...buttonStyle, borderBottom: `1px solid ${V.borderDefault}` }}
        title="Zoom out"
        aria-label="Zoom out"
      >
        <IconMinus size={14} />
      </button>
      <button
        type="button"
        onClick={onReset}
        style={buttonStyle}
        title={`Reset zoom (${Math.round(zoom * 100)}%)`}
        aria-label={`${Math.round(zoom * 100)}%, reset zoom to fit view`}
      >
        <IconMaximize size={14} />
      </button>
    </div>
  );
}
