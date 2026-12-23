/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { VIEWPORT_TOKENS as V, clampZoom } from './viewportTheme.js';
import { resolveKeyAction } from './viewportKeys.js';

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
   * centering the full content box — so a flow reads centered on its spine even
   * when branches / a fault lane extend the box asymmetrically to one side.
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
   * Accessible name for the focusable canvas. Screen readers announce this when
   * the viewport receives focus, so give it the diagram's identity (e.g. the
   * flow name). The keyboard interaction hint is appended automatically.
   */
  ariaLabel?: string;
  /**
   * Re-run the fit-to-view when the content's measured size changes *after* the
   * initial fit, but only until the user first pans or zooms. Off by default so
   * the flow canvas keeps its "expand/collapse never snaps the view" behavior.
   * flowintent opts in: its card heights are measured asynchronously and settle
   * a frame (or several) later when the webview font finishes loading, so the
   * one-time fit would otherwise be computed against fallback-font heights and
   * leave the diagram slightly clipped or off-center. Re-fitting only while the
   * user has not taken manual control keeps a later text edit from snapping a
   * pan/zoom the user has already set.
   */
  refitOnContentResize?: boolean;
}

// Distance (in screen px) a single arrow-key press pans the canvas. Shift
// multiplies it for coarse movement across large diagrams.
const KEYBOARD_PAN_STEP = 64;
const KEYBOARD_PAN_SHIFT_MULTIPLIER = 3;
// Referenced by the viewport's `aria-describedby` so a screen-reader user hears
// how to drive the canvas from the keyboard the moment it gains focus. Kept out
// of `aria-label` (the name) so the name stays the plugin's own label.
const KEYBOARD_HINT =
  'Use the arrow keys to pan, the plus and minus keys to zoom, and 0 to fit the diagram to the view.';

// Keyboard access (WCAG 2.1.1) is provided by the shared component, so a
// focus-visible ring must show for keyboard users without appearing on a mouse
// click-drag. Inline styles can't target :focus-visible, so inject one scoped
// rule once per document. It reads the same --mv-interactive-primary token the
// chrome uses (Dark+ fallback), so it follows the host theme.
const VIEWPORT_STYLE_ID = 'mv-canvas-viewport-style';
function ensureViewportFocusStyle(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(VIEWPORT_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = VIEWPORT_STYLE_ID;
  style.textContent =
    '.mv-canvas-viewport:focus{outline:none;}' +
    '.mv-canvas-viewport:focus-visible{outline:2px solid var(--mv-interactive-primary,#3794ff);outline-offset:-2px;}';
  document.head.appendChild(style);
}

/**
 * Shared interactive canvas viewport: pans on drag, zooms on modifier-wheel /
 * pinch, fits content to view on load, and renders zoom-control chrome. The
 * content is supplied via a render prop and positioned/scaled by the host with
 * `transform: translate(pan) scale(zoom); transformOrigin: 0 0`. Plugin-agnostic
 * — used by the flow and flow-intent canvases.
 */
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
  ariaLabel,
  refitOnContentResize = false,
}: CanvasViewportProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  // Legend is hidden until the user clicks the pill's list button.
  const [legendOpen, setLegendOpen] = useState(false);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  // Stable id tying the keyboard-hint text to the viewport via aria-describedby.
  const hintId = useId();
  const panStateRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(
    null
  );
  // Set the first time the user pans or zooms by hand. Gates the
  // `refitOnContentResize` re-fit so an automatic re-fit never overrides a
  // view the user has deliberately adjusted. A fit-to-view (reset button / `0`)
  // is NOT a manual adjustment and leaves this clear, so a later content-size
  // settle can still re-fit.
  const userInteractedRef = useRef(false);
  const markInteracted = useCallback(() => {
    userInteractedRef.current = true;
  }, []);

  // Latest committed zoom, read synchronously by adjustZoom so it can compute
  // the next zoom (and the focal-pan scale) WITHOUT nesting a setState inside
  // another's updater. Kept current on every render below.
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  const adjustZoom = useCallback(
    (delta: number, focal?: { x: number; y: number }) => {
      markInteracted();
      const currentZoom = zoomRef.current;
      const nextZoom = clampZoom(currentZoom + delta);
      if (nextZoom === currentZoom) return;
      setZoom(nextZoom);
      // Keep the focal point fixed on screen while zooming. Issued as a separate
      // top-level update with a PURE updater (it only reads currentPan + the
      // already-computed scale), so StrictMode's double-invoke is idempotent —
      // unlike calling setPan inside the setZoom updater, which applied twice.
      if (focal) {
        const scale = nextZoom / currentZoom;
        setPan((currentPan) => ({
          x: focal.x - (focal.x - currentPan.x) * scale,
          y: focal.y - (focal.y - currentPan.y) * scale,
        }));
      }
    },
    [markInteracted]
  );

  // Latest contentWidth / center axis, read inside centerView without making
  // them dependencies — so a layout change (e.g. expand/collapse) doesn't
  // recreate centerView and retrigger the centering effect, which would snap
  // the view.
  const contentWidthRef = useRef(contentWidth);
  contentWidthRef.current = contentWidth;
  const contentHeightRef = useRef(contentHeight);
  contentHeightRef.current = contentHeight;
  const contentCenterXRef = useRef(contentCenterX);
  contentCenterXRef.current = contentCenterX;

  const centerView = useCallback((atZoom = 1) => {
    const viewport = viewportRef.current;
    const width = contentWidthRef.current;
    if (!viewport || !width) {
      setPan({ x: 0, y: 0 });
      return;
    }
    const rect = viewport.getBoundingClientRect();
    // Prefer aligning the spine axis; fall back to centering the content box.
    // Content is rendered scaled by `atZoom`, so the axis lands at
    // pan.x + axis*zoom — solve for pan.x that puts it at the viewport midpoint.
    const axis = contentCenterXRef.current;
    const x =
      axis !== undefined
        ? rect.width / 2 - axis * atZoom
        : Math.max(0, (rect.width - width * atZoom) / 2);
    setPan({ x, y: 24 });
  }, []);

  /**
   * Pick the zoom that fits the whole content box inside the viewport, capped
   * at 1× so small flows aren't magnified. Returns 1 when we don't yet know
   * the viewport size (avoids an initial jitter). ~48 px of padding leaves
   * room for the toolbar/zoom pill.
   */
  const fitZoom = useCallback((): number => {
    const viewport = viewportRef.current;
    const width = contentWidthRef.current;
    const height = contentHeightRef.current;
    if (!viewport || !width || !height) return 1;
    const rect = viewport.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return 1;
    const pad = 48;
    const zx = (rect.width - pad) / width;
    const zy = (rect.height - pad) / height;
    return clampZoom(Math.min(1, zx, zy));
  }, []);

  const resetView = useCallback(() => {
    const z = fitZoom();
    setZoom(z);
    centerView(z);
  }, [centerView, fitZoom]);

  // Re-center only when resetKey changes (a new file is opened) OR when
  // contentWidth transitions from undefined → defined (first layout for the
  // current file has just completed). Expand/collapse keeps the user's pan and
  // zoom so the canvas doesn't snap.
  const hasCenteredRef = useRef(false);
  useEffect(() => {
    hasCenteredRef.current = false;
    // A new file (or a structural change) re-arms both the one-time fit and the
    // content-resize re-fit: the view belongs to the new graph, not to whatever
    // the user had panned/zoomed on the old one.
    userInteractedRef.current = false;
  }, [resetKey]);
  // useLayoutEffect (not useEffect) so the fit-to-view runs BEFORE the browser
  // paints the first frame with the new layout. With plain useEffect, large
  // flows briefly flash at zoom=1/pan=(0,0) before snapping to the fitted view
  // one frame later.
  useLayoutEffect(() => {
    if (!contentWidth) return;
    // After the one-time fit, only re-fit when the host opts in AND the user
    // has not yet taken manual control — this catches an asynchronous
    // content-size settle (e.g. web-font load changing measured card heights)
    // without snapping a view the user has panned or zoomed. `contentHeight` is
    // in the dep list so a height-only change (same width) still re-fits.
    const alreadyFitted = hasCenteredRef.current;
    const autoRefit = refitOnContentResize && !userInteractedRef.current;
    if (alreadyFitted && !autoRefit) return;
    const z = fitZoom();
    setZoom(z);
    centerView(z);
    hasCenteredRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, contentWidth, contentHeight, refitOnContentResize]);

  const handlePanStart = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      const target = event.target as HTMLElement;
      if (target.closest('button, a, input, select')) return;
      // Any descendant marked with [data-no-pan] (e.g. draggable cards) opts
      // out of canvas panning so its own drag handler can take over.
      if (target.closest('[data-no-pan]')) return;
      // Clicking empty canvas clears any lingering text selection (e.g. text
      // the user drag-selected from a node card) and deselects the active node,
      // so clicking empty space resets selection state.
      window.getSelection()?.removeAllRanges();
      onBackgroundClick?.();
      markInteracted();
      panStateRef.current = {
        startX: event.clientX,
        startY: event.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      setIsPanning(true);
    },
    [pan.x, pan.y, onBackgroundClick, markInteracted]
  );

  useEffect(() => {
    if (!isPanning) return;
    const handleMove = (event: MouseEvent) => {
      const state = panStateRef.current;
      if (!state) return;
      setPan({
        x: state.panX + (event.clientX - state.startX),
        y: state.panY + (event.clientY - state.startY),
      });
    };
    const handleEnd = () => {
      panStateRef.current = null;
      setIsPanning(false);
    };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('mouseleave', handleEnd);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('mouseleave', handleEnd);
    };
  }, [isPanning]);

  useEffect(() => {
    const target = viewportRef.current;
    if (!target) return;
    const handleWheel = (event: WheelEvent) => {
      const isPinch = event.ctrlKey;
      const isModifierZoom = event.metaKey || event.altKey;
      if (isPinch || isModifierZoom) {
        event.preventDefault();
        const rect = target.getBoundingClientRect();
        const focal = { x: event.clientX - rect.left, y: event.clientY - rect.top };
        const sensitivity = isPinch ? 0.01 : 0.0025;
        adjustZoom(-event.deltaY * sensitivity, focal);
        return;
      }
      event.preventDefault();
      markInteracted();
      setPan((current) => ({ x: current.x - event.deltaX, y: current.y - event.deltaY }));
    };
    target.addEventListener('wheel', handleWheel, { passive: false });
    return () => target.removeEventListener('wheel', handleWheel);
  }, [adjustZoom, markInteracted]);

  // Inject the keyboard focus-ring rule once (see ensureViewportFocusStyle).
  useEffect(ensureViewportFocusStyle, []);

  // Keyboard operation (WCAG 2.1.1): with the canvas focused, arrow keys pan and
  // +/-/0 zoom and fit — the only way to reach off-screen content without a
  // mouse or wheel. Zoom keys focus on the viewport center so the view doesn't
  // drift. The key policy (incl. leaving Ctrl/Cmd/Alt combos to the host, so
  // the webview's own zoom is not hijacked) lives in the pure resolveKeyAction;
  // when it returns null we return early WITHOUT preventDefault.
  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const action = resolveKeyAction(event.key, event);
      if (!action) return;
      switch (action.type) {
        case 'pan': {
          const step = KEYBOARD_PAN_STEP * (action.coarse ? KEYBOARD_PAN_SHIFT_MULTIPLIER : 1);
          const delta = action.direction * step;
          markInteracted();
          setPan((p) =>
            action.axis === 'y' ? { ...p, y: p.y + delta } : { ...p, x: p.x + delta }
          );
          break;
        }
        case 'zoom': {
          const viewport = viewportRef.current;
          const center = viewport
            ? (() => {
                const rect = viewport.getBoundingClientRect();
                return { x: rect.width / 2, y: rect.height / 2 };
              })()
            : undefined;
          // adjustZoom marks the interaction internally.
          adjustZoom(action.direction * 0.1, center);
          break;
        }
        case 'fit':
          resetView();
          break;
      }
      event.preventDefault();
    },
    [adjustZoom, resetView, markInteracted]
  );

  return (
    <div style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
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
        onMouseDown={handlePanStart}
        onKeyDown={handleKeyDown}
        tabIndex={0}
        // `role="group"` (not "application") keeps the screen reader in its
        // normal browse mode, so the interactive controls inside the canvas
        // (collapse chevrons, group-expand buttons, GoTo chips) stay reachable
        // and named. `aria-roledescription` tells the user this group is a
        // pannable/zoomable canvas; the keyboard hint rides on
        // `aria-describedby` instead of the name.
        role="group"
        aria-roledescription="Pan and zoom canvas"
        aria-label={ariaLabel || undefined}
        aria-describedby={hintId}
        style={{
          position: 'relative',
          height: '100%',
          width: '100%',
          overflow: 'hidden',
          overscrollBehavior: 'contain',
          cursor: isPanning ? 'grabbing' : 'grab',
          userSelect: isPanning ? 'none' : 'auto',
        }}
      >
        <span
          id={hintId}
          style={{
            position: 'absolute',
            width: 1,
            height: 1,
            padding: 0,
            margin: -1,
            overflow: 'hidden',
            clip: 'rect(0, 0, 0, 0)',
            whiteSpace: 'nowrap',
            border: 0,
          }}
        >
          {KEYBOARD_HINT}
        </span>
        {children({ zoom, pan })}
      </div>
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
          onZoomIn={() => adjustZoom(0.1)}
          onZoomOut={() => adjustZoom(-0.1)}
          onReset={resetView}
          onListClick={legend ? () => setLegendOpen((v) => !v) : undefined}
          listActive={legendOpen}
        />
      ) : (
        <ZoomControls
          zoom={zoom}
          onZoomIn={() => adjustZoom(0.1)}
          onZoomOut={() => adjustZoom(-0.1)}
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
      <button type="button" onClick={onZoomOut} style={iconButton} title="Zoom out">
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
      >
        {Math.round(zoom * 100)}%
      </button>
      <button type="button" onClick={onZoomIn} style={iconButton} title="Zoom in">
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
      >
        <IconPlus size={14} />
      </button>
      <button
        type="button"
        onClick={onZoomOut}
        style={{ ...buttonStyle, borderBottom: `1px solid ${V.borderDefault}` }}
        title="Zoom out"
      >
        <IconMinus size={14} />
      </button>
      <button
        type="button"
        onClick={onReset}
        style={buttonStyle}
        title={`Reset zoom (${Math.round(zoom * 100)}%)`}
      >
        <IconMaximize size={14} />
      </button>
    </div>
  );
}
