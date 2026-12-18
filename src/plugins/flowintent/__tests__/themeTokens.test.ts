/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import * as fs from 'fs';
import * as path from 'path';

/**
 * VS Code theme-token contract for the diagram chrome (PR#45 [6546156]). Manual
 * Light+/Dark+/high-contrast legibility is the real verification; this guards
 * the mechanical half — that the theme-adaptive chrome reads `--vscode-*` tokens
 * (with a fallback so tests / non-VS-Code hosts still render), while the
 * SEMANTIC node-type accents stay hardcoded on purpose (they carry meaning
 * independent of the theme). Reads the shipped `styles.css` with `fs`.
 */
const STYLES_PATH = path.join(__dirname, '..', 'ui', 'styles.css');
const NODE_CARD_PATH = path.join(__dirname, '..', 'ui', 'components', 'NodeCard.tsx');
const FLOW_ICONS_PATH = path.join(
  __dirname,
  '..',
  '..',
  '..',
  'shared',
  'components',
  'FlowIcons.tsx'
);

function ruleBody(css: string, selector: string): string | null {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`${esc}(?![\\w-])\\s*\\{([^}]*)\\}`));
  return match ? match[1] : null;
}

function relativeLuminance(color: string): number {
  const channels = color
    .slice(1)
    .match(/../g)!
    .map((channel) => Number.parseInt(channel, 16) / 255)
    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(foreground: string, background: string): number {
  const foregroundLuminance = relativeLuminance(foreground);
  const backgroundLuminance = relativeLuminance(background);
  return (
    (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) /
    (Math.min(foregroundLuminance, backgroundLuminance) + 0.05)
  );
}

describe('theme tokens ([6546156] VS Code theme compatibility)', () => {
  const css = fs.readFileSync(STYLES_PATH, 'utf-8');

  it.each([
    '.intent-icon',
    '.flow-type-badge',
    '.edge-path',
    '.edge-endpoint',
    '.edge-arrow-halo',
    '.edge-arrow',
    '.edge-path--fault',
    '.edge-arrow--fault',
    '.edge-endpoint--fault',
  ])('%s reads at least one --vscode-* token', (selector) => {
    const body = ruleBody(css, selector);
    expect(body).not.toBeNull();
    expect(body as string).toMatch(/var\(--vscode-/);
  });

  it('the title-icon glyph color is themed (no bare #fff)', () => {
    const body = ruleBody(css, '.intent-icon') as string;
    expect(body).not.toBeNull();
    // `color: #fff;` alone would not adapt to a light theme.
    expect(body).not.toMatch(/color:\s*#fff\s*;/i);
  });

  it('uses the primary editor foreground for the primary empty-state message', () => {
    const body = ruleBody(css, '.flow-intent-empty-state') as string;
    expect(body).toMatch(/color:\s*var\(--vscode-editor-foreground,\s*#e0e0e0\)/i);
    expect(body).not.toContain('--vscode-descriptionForeground');
  });

  it.each([
    ['--mv-canvas-bg', '--vscode-editor-background', '#1e1e1e'],
    ['--mv-panel-bg', '--vscode-editorWidget-background', '#252526'],
    ['--mv-border-default', '--vscode-editorWidget-border', '#454545'],
    ['--mv-text-primary', '--vscode-foreground', '#cccccc'],
    ['--mv-text-secondary', '--vscode-descriptionForeground', '#999999'],
    ['--mv-interactive-primary', '--vscode-focusBorder', '#3794ff'],
  ])(
    'bridges the shared viewport token %s onto %s so the chrome adopts the editor theme',
    (mvToken, vscodeToken, darkFallback) => {
      // The shared CanvasViewport reads `--mv-*` tokens with hard-coded Dark+
      // fallbacks; flowintent themes from `--vscode-*`. Without this bridge the
      // pan/zoom chrome would ignore a Light+/high-contrast theme. The `--vscode-*`
      // lookup keeps the viewport's own dark fallback for non-VS-Code hosts.
      const body = ruleBody(css, '.flow-intent-app') as string;
      expect(body).not.toBeNull();
      expect(body).toMatch(
        new RegExp(
          `${mvToken}:\\s*var\\(${vscodeToken},\\s*${darkFallback.replace('#', '#')}\\)`,
          'i'
        )
      );
    }
  );

  it('the edge stroke and endpoint fill share the same token (dots track lines)', () => {
    const edgePath = ruleBody(css, '.edge-path') as string;
    const endpoint = ruleBody(css, '.edge-endpoint') as string;
    const tokenOf = (body: string, prop: 'stroke' | 'fill'): string | null => {
      const m = body.match(new RegExp(`${prop}:\\s*var\\((--vscode-[\\w-]+)`));
      return m ? m[1] : null;
    };
    const strokeToken = tokenOf(edgePath, 'stroke');
    const fillToken = tokenOf(endpoint, 'fill');
    expect(strokeToken).not.toBeNull();
    expect(fillToken).toBe(strokeToken);
  });

  it('uses one VS Code error token and the Flow Builder fallback for every fault primitive', () => {
    const faultPath = ruleBody(css, '.edge-path--fault') as string;
    const faultArrow = ruleBody(css, '.edge-arrow--fault') as string;
    const faultEndpoint = ruleBody(css, '.edge-endpoint--fault') as string;
    for (const body of [faultPath, faultArrow, faultEndpoint]) {
      expect(body).toMatch(/var\(--vscode-errorForeground,\s*#ea001e\)/i);
    }
  });

  it('reuses the approved Flow full-tile icons without duplicate type backgrounds', () => {
    const nodeCard = fs.readFileSync(NODE_CARD_PATH, 'utf8');
    expect(nodeCard).toContain('FlowIcon');
    expect(css).not.toContain('.node-card__icon--');
  });

  it('uses the Flow decision tile color with at least 3:1 white-glyph contrast', () => {
    const icons = fs.readFileSync(FLOW_ICONS_PATH, 'utf8');
    expect(icons).toContain("logic: '#DD7A01'");
    const channel = (hex: number) => {
      const value = hex / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    const luminance = 0.2126 * channel(0xdd) + 0.7152 * channel(0x7a) + 0.0722 * channel(0x01);
    expect(1.05 / (luminance + 0.05)).toBeGreaterThanOrEqual(3);
  });

  it.each([
    ['Light+', '#FFFFFF', '#717171', '#237893'],
    ['Dark+', '#1E1E1E', '#989898', '#858585'],
    ['High Contrast Dark', '#000000', '#B3B3B3', '#FFFFFF'],
    ['High Contrast Light', '#FFFFFF', '#696969', '#292929'],
  ])(
    '%s default palette keeps edge labels at 4.5:1 and connectors at 3:1',
    (_theme, background, descriptionForeground, editorLineNumberForeground) => {
      expect(contrastRatio(descriptionForeground, background)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(editorLineNumberForeground, background)).toBeGreaterThanOrEqual(3);
    }
  );

  it.each([
    ['Light+', '#FFFFFF', '#A1260D'],
    ['Dark+', '#1E1E1E', '#F48771'],
    ['High Contrast Dark', '#000000', '#F48771'],
    ['High Contrast Light', '#FFFFFF', '#B5200D'],
  ])('%s error foreground keeps fault connectors at 3:1', (_theme, background, faultColor) => {
    expect(contrastRatio(faultColor, background)).toBeGreaterThanOrEqual(3);
  });

  it.each([
    ['light', '#FFFFFF'],
    ['dark', '#1E1E1E'],
    ['high contrast dark', '#000000'],
  ])('Flow Builder fault fallback passes 3:1 on %s', (_theme, background) => {
    expect(contrastRatio('#EA001E', background)).toBeGreaterThanOrEqual(3);
  });
});
