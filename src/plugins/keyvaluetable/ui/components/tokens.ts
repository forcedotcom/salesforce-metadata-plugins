/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Key/Value Table visualizer design tokens (same set as the permission set panel).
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
  bgPrimary: 'var(--mv-bg-primary, #1e1e1e)',
  bgSurface: 'var(--mv-bg-surface, #1e1e1e)',
  bgSurfaceHover: 'var(--mv-bg-surface-hover, #2a2d2e)',
  bgElevated: 'var(--mv-bg-elevated, #252526)',
  bgInput: 'var(--mv-bg-input, #3c3c3c)',

  // ─── Borders / dividers ──────────────────────────────────────────────
  // `--mv-border-strong` / `--mv-separator` are not design-system tokens; point
  // at the real `--mv-border-default` so chip borders and section dividers stay
  // visible-but-subtle on every theme instead of pinning to a dark-only literal.
  borderDefault: 'var(--mv-border-default, #454545)',
  focusBorder: 'var(--mv-border-focus, #007fd4)',
  borderStrong: 'var(--mv-border-default, #5b5b5b)',
  separator: 'var(--mv-border-default, rgba(229, 229, 238, 0.18))',

  // ─── Text ────────────────────────────────────────────────────────────
  textPrimary: 'var(--mv-text-primary, #cccccc)',
  textSecondary: 'var(--mv-text-secondary, #999999)',
  // Maps to the secondary text token: `--mv-text-muted` / #656565 is ~3:1 on the dark surface, below WCAG AA (4.5:1).
  textMuted: 'var(--mv-text-secondary, #999999)',
  textBright: 'var(--mv-text-primary, #f3f3f3)',

  // ─── Status ──────────────────────────────────────────────────────────
  statusPositive: 'var(--mv-status-positive, var(--vscode-charts-green, #34d399))',
  statusInfo: 'var(--mv-status-info, #3794ff)',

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
  fontSize2xl: 18,

  // ─── Spacing (theme-invariant) ───────────────────────────────────────
  spacingXs: 4,
  spacingSm: 8,
  spacingMd: 12,
  spacingLg: 16,

  // ─── Radii (theme-invariant, must stay numeric) ──────────────────────
  radiusMd: 4,
  radiusLg: 8,
  radiusFull: 9999,
};
