/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Permission Set visualizer design tokens.
 *
 * Each color value is a CSS variable reference against this repo's `--mv-*`
 * design-system tokens, with the VS Code Dark+ value as the fallback after the
 * comma so unthemed consumers still render correctly. Because the host writes
 * `--mv-*` on the document root per active VS Code theme, the panel repaints
 * automatically on light / high-contrast themes — no React context or hook
 * plumbing required.
 *
 * The `--mv-*` names here are the ones the design system actually defines. A few
 * plausible-looking names are NOT real tokens (`--mv-border-strong`,
 * `--mv-separator`, `--mv-text-bright`, `--mv-interactive-primary-fg`,
 * `--mv-focus-border`, `--mv-edge-accent`, …); pointing at them would drop
 * through to the dark-only literal on every theme. So they resolve to the
 * nearest real token instead — mirroring the vetted mapping in the sibling flow
 * plugin's `theme.ts`.
 *
 * Numeric and composite values (radii, spacing, font sizes, shadows, font
 * family) stay literal because they don't vary by theme and React expects
 * primitive numbers for properties like `borderRadius`.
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
  // Lower-alpha shadow so it reads as a subtle lift on light canvases too (heavy
  // gray drop-shadow on Light+ at 0.36). Mirrors flow's canvas shadow.
  panelShadow: 'var(--mv-panel-shadow, 0 4px 16px rgba(0, 0, 0, 0.16))',

  // ─── Borders / dividers ──────────────────────────────────────────────
  // `--mv-border-strong` / `--mv-separator` are not design-system tokens; point
  // at the real `--mv-border-default` so chip borders and section dividers stay
  // visible-but-subtle on every theme instead of pinning to a dark-only literal.
  borderDefault: 'var(--mv-border-default, #454545)',
  borderStrong: 'var(--mv-border-default, #5b5b5b)',
  separator: 'var(--mv-border-default, rgba(229, 229, 238, 0.18))',
  separatorStrong: 'var(--mv-border-default, rgba(229, 229, 238, 0.32))',

  // ─── Text ────────────────────────────────────────────────────────────
  textPrimary: 'var(--mv-text-primary, #cccccc)',
  textSecondary: 'var(--mv-text-secondary, #999999)',
  textMuted: 'var(--mv-text-muted, #656565)',
  // `textInverse` paints glyphs on brand-locked fills that stay constant across
  // themes, so the label must stay white; `--mv-text-inverse` bridges to a token
  // that is BLACK on High Contrast Light → unreadable. Pin white literally.
  textInverse: '#ffffff',
  // `--mv-text-bright` is not a design-system token; use the real primary text
  // token so bright/title text inverts on light themes instead of staying near-white.
  textBright: 'var(--mv-text-primary, #f3f3f3)',

  // ─── Interactive ─────────────────────────────────────────────────────
  interactivePrimary: 'var(--mv-interactive-primary, #3794ff)',
  interactivePrimaryFg: 'var(--mv-button-primary-fg, #ffffff)',
  focusBorder: 'var(--mv-border-focus, #007fd4)',

  // ─── Four functional accents (the "pillars") ─────────────────────────
  accentData: 'var(--mv-accent-data, #b180d7)', // purple — custom data, subagents, transitions
  accentLogic: 'var(--mv-accent-logic, #3794ff)', // blue — standard, topics, conditionals
  accentSystem: 'var(--mv-accent-system, #d18616)', // orange — system, external ID (Permission Sets)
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

  // ─── Status ──────────────────────────────────────────────────────────
  statusPositive: 'var(--mv-status-positive, var(--vscode-charts-green, #34d399))',
  statusNegative: 'var(--mv-status-negative, #f14c4c)',
  statusWarning: 'var(--mv-status-warning, #d18616)',
  statusInfo: 'var(--mv-status-info, #3794ff)',
  statusNeutral: 'var(--mv-status-neutral, #656565)',

  // ─── Edges (graph) ───────────────────────────────────────────────────
  // `--mv-edge-neutral-dark` / `--mv-edge-accent` are not design-system tokens;
  // resolve to defined ones so connectors track the theme.
  edgeNeutral: 'var(--mv-edge-neutral, #9999a0)',
  edgeNeutralDark: 'var(--mv-edge-active, #5a5a60)',
  edgeAccent: 'var(--mv-accent-data, #b180d7)',

  // ─── Grid background dots (theme-invariant) ──────────────────────────
  // `--mv-canvas-grid` bridges to a token most themes don't set → bright
  // near-white dots. Pin a subtle rgba so the dots stay faint on every canvas.
  dotsColor: 'rgba(120, 120, 130, 0.4)',

  // ─── Typography (theme-invariant) ────────────────────────────────────
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  fontFamilyMono:
    'SF Mono, Monaco, "Cascadia Code", "Roboto Mono", Consolas, "Courier New", monospace',

  // ─── Font sizes (theme-invariant) ────────────────────────────────────
  fontSizeXs: 11,
  fontSizeSm: 12,
  fontSizeBase: 13,
  fontSizeMd: 14,
  fontSizeLg: 15,
  fontSizeXl: 16,
  fontSize2xl: 18,

  // ─── Spacing (theme-invariant) ───────────────────────────────────────
  spacingXs: 4,
  spacingSm: 8,
  spacingMd: 12,
  spacingLg: 16,
  spacingXl: 20,
  spacing2xl: 24,

  // ─── Radii (theme-invariant, must stay numeric) ──────────────────────
  radiusSm: 2,
  radiusMd: 4,
  radiusLg: 8,
  radiusFull: 9999,

  // ─── Shadows (theme-invariant) ───────────────────────────────────────
  // Keep alpha low so shadows read as a subtle lift on both dark AND light
  // canvases (heavy gray drop-shadows on Light+ at higher alpha).
  shadowSm: '0 1px 2px 0 rgba(0, 0, 0, 0.12)',
  shadowMd: '0 4px 6px -1px rgba(0, 0, 0, 0.15), 0 2px 4px -1px rgba(0, 0, 0, 0.1)',
  shadowXl: '0 20px 25px -5px rgba(0, 0, 0, 0.18), 0 10px 10px -5px rgba(0, 0, 0, 0.1)',
};

export type VsCodeTokens = typeof VSCODE_TOKENS;

// NOTE (skill bundle): the original file also re-exported a `./themes` module
// (THEMES, applyThemeVars, ThemeId, …) so consumers could import tokens and
// theming from one surface. The panel does NOT use any of those symbols — it
// only reads VSCODE_TOKENS — so the re-export is dropped here to keep this file
// self-contained. Runtime theming is handled by the host, which writes the
// `--mv-*` CSS variables referenced above onto the document root per VS Code theme.
