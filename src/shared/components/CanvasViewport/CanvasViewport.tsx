/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { VIEWPORT_TOKENS as V, clampZoom } from './viewportTheme.js';

/**
 * Shared interactive canvas viewport: pans on drag (bounded so the content can
 * never be dragged fully off-screen), zooms on modifier-wheel / pinch, fits
 * content to view on load, and renders zoom-control chrome. The
 * content is supplied via a render prop and positioned/scaled by the host with
 * `transform: translate(pan) scale(zoom); transformOrigin: 0 0`. Plugin-agnostic
 * — used by the flow and flow-intent canvases.
 *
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
}: CanvasViewportProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  // Legend is hidden until the user clicks the pill's list button.
  const [legendOpen, setLegendOpen] = useState(false);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const panStateRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(
    null
  );

  const adjustZoom = useCallback((delta: number, focal?: { x: number; y: number }) => {
    setZoom((currentZoom) => {
      const nextZoom = clampZoom(currentZoom + delta);
      if (focal && nextZoom !== currentZoom) {
        const scale = nextZoom / currentZoom;
        setPan((currentPan) => ({
          x: focal.x - (focal.x - currentPan.x) * scale,
          y: focal.y - (focal.y - currentPan.y) * scale,
        }));
      }
      return nextZoom;
    });
  }, []);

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

  /**
   * Keep the (scaled) content from being panned fully out of view. Per axis the
   * pan is clamped so each content edge can travel until it meets the opposite
   * viewport edge, plus a small overscroll margin for comfort — so the diagram
   * can never be lost off-screen. When content is smaller than the viewport it
   * stays within the viewport (± the margin). A no-op until we know the viewport
   * and content size (returns the pan unchanged), so initial centering is free.
   */
  const clampPan = useCallback(
    (p: { x: number; y: number }, z: number): { x: number; y: number } => {
      const viewport = viewportRef.current;
      const cw = contentWidthRef.current;
      const ch = contentHeightRef.current;
      if (!viewport || !cw || !ch) return p;
      const rect = viewport.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return p;
      const clampAxis = (val: number, vp: number, content: number): number => {
        const scaled = content * z;
        // Overscroll slack past the flush edges. Capped at half the on-screen
        // content size so the margin can never exceed what's visible: when the
        // flow is zoomed far down (scaled < ~240), a flat 120 px margin would be
        // larger than the content itself and could carry it fully off-screen.
        // Tying the cap to `scaled` keeps at least half the flow visible at any
        // zoom; for larger content the 120 / 40%-viewport caps still dominate, so
        // normal zoomed-in panning is unchanged.
        const margin = Math.min(120, vp * 0.4, scaled * 0.5);
        // The two pan values that sit the content flush against each viewport
        // edge; min/max makes this correct whether content is larger or smaller
        // than the viewport. The margin loosens both ends by the same overscroll.
        const lo = Math.min(0, vp - scaled);
        const hi = Math.max(0, vp - scaled);
        return Math.max(lo - margin, Math.min(hi + margin, val));
      };
      return {
        x: clampAxis(p.x, rect.width, cw),
        y: clampAxis(p.y, rect.height, ch),
      };
    },
    []
  );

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
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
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
    const z = fitZoom();
    setZoom(z);
    centerView(z);
    hasCenteredRef.current = true;
    // Intentionally depends only on resetKey + contentWidth; fitZoom/centerView
    // read latest content dims via refs, so they're stable and omitted on purpose.
  }, [resetKey, contentWidth]);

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
      panStateRef.current = {
        startX: event.clientX,
        startY: event.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      setIsPanning(true);
    },
    [pan.x, pan.y, onBackgroundClick]
  );

  useEffect(() => {
    if (!isPanning) return;
    const handleMove = (event: MouseEvent) => {
      const state = panStateRef.current;
      if (!state) return;
      setPan(
        clampPan(
          {
            x: state.panX + (event.clientX - state.startX),
            y: state.panY + (event.clientY - state.startY),
          },
          zoomRef.current
        )
      );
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
  }, [isPanning, clampPan]);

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
      setPan((current) =>
        clampPan({ x: current.x - event.deltaX, y: current.y - event.deltaY }, zoomRef.current)
      );
    };
    target.addEventListener('wheel', handleWheel, { passive: false });
    return () => target.removeEventListener('wheel', handleWheel);
  }, [adjustZoom, clampPan]);

  // Zooming (buttons or focal wheel/pinch) changes how much content covers the
  // viewport, so a pan that was in-bounds can fall outside after a zoom-out.
  // Re-clamp against the new zoom; a still-valid pan is left untouched.
  useEffect(() => {
    setPan((current) => clampPan(current, zoom));
  }, [zoom, clampPan]);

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
        onMouseDown={handlePanStart}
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
