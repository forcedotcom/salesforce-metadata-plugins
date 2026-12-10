/*
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { resolveColorMode } from '../colorMode';

// Jest runs in the node environment (no DOM); stub the two globals the
// resolver reads.
function stubDom(colorScheme: string, bodyClasses: string[] = []): void {
  (globalThis as any).document = {
    documentElement: {},
    body: { classList: { contains: (c: string) => bodyClasses.includes(c) } },
  };
  (globalThis as any).getComputedStyle = () => ({ getPropertyValue: () => colorScheme });
}

describe('resolveColorMode', () => {
  afterEach(() => {
    delete (globalThis as any).document;
    delete (globalThis as any).getComputedStyle;
  });

  it('follows computed color-scheme: dark', () => {
    stubDom('dark');
    expect(resolveColorMode()).toBe('dark');
  });

  it('follows computed color-scheme: light', () => {
    stubDom('light');
    expect(resolveColorMode()).toBe('light');
  });

  it('color-scheme wins over the VS Code body class', () => {
    stubDom('dark', ['vscode-light']);
    expect(resolveColorMode()).toBe('dark');
  });

  it('uses the VS Code light body classes when color-scheme is unset', () => {
    stubDom('normal', ['vscode-light']);
    expect(resolveColorMode()).toBe('light');
    stubDom('', ['vscode-high-contrast-light']);
    expect(resolveColorMode()).toBe('light');
  });

  it('treats "light dark" as unset', () => {
    stubDom('light dark');
    expect(resolveColorMode()).toBe('dark');
    stubDom('light dark', ['vscode-light']);
    expect(resolveColorMode()).toBe('light');
  });

  it("defaults to 'dark' when nothing is set", () => {
    stubDom('normal');
    expect(resolveColorMode()).toBe('dark');
  });

  it("defaults to 'dark' without a DOM", () => {
    expect(resolveColorMode()).toBe('dark');
  });
});
