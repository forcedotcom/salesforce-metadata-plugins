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
  'flow',
  'ui',
  'components',
  'FlowVisualization',
  'FlowIcons.tsx'
);

function ruleBody(css: string, selector: string): string | null {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`${esc}(?![\\w-])\\s*\\{([^}]*)\\}`));
  return match ? match[1] : null;
}

describe('theme tokens ([6546156] VS Code theme compatibility)', () => {
  const css = fs.readFileSync(STYLES_PATH, 'utf-8');

  it.each(['.intent-icon', '.flow-type-badge', '.edge-path', '.edge-endpoint'])(
    '%s reads at least one --vscode-* token',
    (selector) => {
      const body = ruleBody(css, selector);
      expect(body).not.toBeNull();
      expect(body as string).toMatch(/var\(--vscode-/);
    }
  );

  it('the title-icon glyph color is themed (no bare #fff)', () => {
    const body = ruleBody(css, '.intent-icon') as string;
    expect(body).not.toBeNull();
    // `color: #fff;` alone would not adapt to a light theme.
    expect(body).not.toMatch(/color:\s*#fff\s*;/i);
  });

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
});
