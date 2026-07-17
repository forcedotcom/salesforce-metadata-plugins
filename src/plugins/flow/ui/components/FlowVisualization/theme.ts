/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow visualizer design tokens.
 *
 * Each color/typography value is a CSS variable reference against this repo's
 * `--mv-*` design-system tokens, with the VS Code Dark+ value as the fallback
 * after the comma so unthemed consumers still render correctly. Numeric and
 * composite values (radii, shadows, font family) stay literal — they don't vary
 * by theme and React expects primitive numbers for things like `borderRadius`.
 *
 * `COLORS` / `SCHEMA_TOKENS` are aliases of `VSCODE_TOKENS` kept so the ported
 * renderer components can import whichever name they originally used.
 */
export const VSCODE_TOKENS = {
  // ─── Surfaces ────────────────────────────────────────────────────────
  canvasBg: 'var(--mv-canvas-bg, #1e1e1e)',
  bgPrimary: 'var(--mv-bg-primary, #1e1e1e)',
  bgSurface: 'var(--mv-bg-surface, #1e1e1e)',
  bgSurfaceHover: 'var(--mv-bg-surface-hover, #2a2d2e)',
  bgElevated: 'var(--mv-bg-elevated, #252526)',
  bgInput: 'var(--mv-bg-input, #3c3c3c)',
  panelBg: 'var(--mv-panel-bg, #252526)',
  panelBorder: 'var(--mv-panel-border, #454545)',
  panelShadow: 'var(--mv-panel-shadow, 0 4px 16px rgba(0, 0, 0, 0.16))',

  // ─── Borders / dividers ──────────────────────────────────────────────
  // `--mv-border-hover` and `--mv-separator` both resolve to VS Code tokens that
  // aren't reliable stroke colors (border-hover is a background tint;
  // `--vscode-editorRuler-foreground` is unset on most themes → renders bright
  // white). Point at the real border tokens so chip borders and section dividers
  // stay visible-but-subtle on every theme.
  borderDefault: 'var(--mv-border-default, #454545)',
  borderStrong: 'var(--mv-border-default, #5b5b5b)',
  separator: 'var(--mv-border-default, rgba(229, 229, 238, 0.18))',
  separatorStrong: 'var(--mv-border-default, rgba(229, 229, 238, 0.32))',

  // ─── Text ────────────────────────────────────────────────────────────
  // `--mv-text-bright` is NOT a design-system token; titles must use the real
  // `--mv-text-primary` so they invert on light themes. (Pointing at the missing
  // token dropped through to the near-white literal → invisible node labels on
  // Light+/Light Modern.)
  textPrimary: 'var(--mv-text-primary, #cccccc)',
  textSecondary: 'var(--mv-text-secondary, #999999)',
  textMuted: 'var(--mv-text-muted, #656565)',
  // `textInverse` is used exclusively for text/glyphs painted on top of the
  // brand-locked flow tile colors (interaction/logic/data/action/orchestration/
  // start). Those fills stay the same across themes, so the label must stay
  // white too. `--mv-text-inverse` bridges to `--vscode-list-activeSelectionForeground`,
  // which is BLACK on High Contrast Light → unreadable black-on-indigo. Pin
  // white literally to mirror what the Flow Builder canvas does.
  textInverse: '#ffffff',
  textBright: 'var(--mv-text-primary, #f3f3f3)',

  // ─── Interactive ─────────────────────────────────────────────────────
  interactivePrimary: 'var(--mv-interactive-primary, #3794ff)',
  interactivePrimaryFg: 'var(--mv-button-primary-fg, #ffffff)',
  focusBorder: 'var(--mv-border-focus, #007fd4)',

  // ─── Four functional accents (the "pillars") ─────────────────────────
  accentData: 'var(--mv-accent-data, #b180d7)', // purple — custom data, subagents, transitions
  accentLogic: 'var(--mv-accent-logic, #3794ff)', // blue — standard, topics, conditionals
  accentSystem: 'var(--mv-accent-system, #d18616)', // orange — system, external ID
  accentYellow: 'var(--mv-accent-yellow, #ffb454)', // yellow — variables, warnings
  accentCyan: 'var(--mv-accent-cyan, #11b7ee)', // cyan — accent highlight
  accentMagenta: 'var(--mv-accent-magenta, #d670d6)',

  // ─── Flow element categories (Salesforce Flow Builder grouping) ──────
  // Tiles carry a white glyph in Dark+/Light+ and a black glyph in High
  // Contrast (driven by textInverse), so each stays legible per theme.
  flowInteraction: 'var(--mv-flow-interaction, #1b96ff)', // Screen
  flowLogic: 'var(--mv-flow-logic, #e8912d)', // Decision, Loop, Assignment, Collection, Wait, Transform
  flowData: 'var(--mv-flow-data, #e1487e)', // Get/Create/Update/Delete Records
  flowAction: 'var(--mv-flow-action, #5867e8)', // Action / Apex
  flowOrchestration: 'var(--mv-flow-orchestration, #9050e9)', // Subflow
  flowStart: 'var(--mv-flow-start, #3a7d78)', // Start — Flow Builder's dark teal terminal

  // ─── Status ──────────────────────────────────────────────────────────
  statusPositive: 'var(--mv-status-positive, #23d18b)',
  statusNegative: 'var(--mv-status-negative, #f14c4c)',
  statusWarning: 'var(--mv-status-warning, #d18616)',
  statusInfo: 'var(--mv-status-info, #3794ff)',
  statusNeutral: 'var(--mv-status-neutral, #656565)',

  // ─── Edges (graph) ───────────────────────────────────────────────────
  // `--mv-edge-neutral-dark` / `--mv-edge-accent` are not design-system tokens;
  // resolve to defined ones (edge-active / accent-data) so connectors track the
  // theme instead of pinning to a dark-only literal.
  edgeNeutral: 'var(--mv-edge-neutral, #9999a0)',
  edgeNeutralDark: 'var(--mv-edge-active, #5a5a60)',
  edgeAccent: 'var(--mv-accent-data, #b180d7)',

  // ─── Grid background dots ────────────────────────────────────────────
  // `--mv-canvas-grid` bridges to `--vscode-editorRuler-foreground`, which most
  // themes don't set → it falls through to a bright near-white and the dots
  // become a distracting grid. Pin to a subtle theme-invariant rgba instead so
  // the dots stay faint on every canvas.
  dotsColor: 'rgba(120, 120, 130, 0.4)',

  // ─── Typography (theme-invariant) ────────────────────────────────────
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  fontFamilyMono:
    'SF Mono, Monaco, "Cascadia Code", "Roboto Mono", Consolas, "Courier New", monospace',

  // ─── Radii (theme-invariant, must stay numeric) ──────────────────────
  radiusSm: 2,
  radiusMd: 4,
  radiusLg: 8,
  radiusFull: 9999,

  // ─── Shadows (theme-invariant) ───────────────────────────────────────
  // Keep alpha low so shadows read as a subtle lift on both dark AND light
  // canvases. At 0.4 alpha they turned into heavy gray drop-shadows on Light+;
  // 0.15/0.12 tracks the Flow Builder web canvas.
  shadowSm: '0 1px 2px 0 rgba(0, 0, 0, 0.12)',
  shadowMd: '0 4px 6px -1px rgba(0, 0, 0, 0.15), 0 2px 4px -1px rgba(0, 0, 0, 0.1)',
  shadowXl: '0 20px 25px -5px rgba(0, 0, 0, 0.18), 0 10px 10px -5px rgba(0, 0, 0, 0.1)',
};

export type VsCodeTokens = typeof VSCODE_TOKENS;

/** Aliases so ported components can import their original token name. */
export const COLORS = VSCODE_TOKENS;
export const SCHEMA_TOKENS = VSCODE_TOKENS;

/** Clamp a zoom factor to the canvas's supported range. Floor is very low so
 *  wide/tall flows (deeply-nested decisions, hundreds of elements) can shrink
 *  enough to fit an entire canvas on screen at initial load. */
export function clampZoom(z: number): number {
  return Math.min(2.5, Math.max(0.05, z));
}
